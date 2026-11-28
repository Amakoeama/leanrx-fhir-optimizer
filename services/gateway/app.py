from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Dict, List

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest

app = FastAPI(title="LeanRx FHIR Gateway", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

REQUEST_COUNT = Counter(
    "leanrx_gateway_requests_total",
    "Total HTTP requests handled by LeanRx gateway",
    ["method", "path_group", "status_code"],
)

REQUEST_LATENCY_SECONDS = Histogram(
    "leanrx_gateway_request_duration_seconds",
    "Request latency in seconds",
    ["method", "path_group"],
)

HONEYPOT_HITS = Counter(
    "leanrx_honeypot_probes_total",
    "Total hits on stealth honeypot endpoints",
    ["probe_route"],
)

HONEYPOT_EVENTS: List[Dict[str, str]] = []


@app.middleware("http")
async def observability_middleware(request: Request, call_next):
    start = time.perf_counter()
    path = request.url.path
    path_group = "/metrics" if path == "/metrics" else ("/honeypot" if path.startswith("/internal-debug") else "/other")
    response = await call_next(request)
    elapsed = time.perf_counter() - start
    REQUEST_COUNT.labels(method=request.method, path_group=path_group, status_code=str(response.status_code)).inc()
    REQUEST_LATENCY_SECONDS.labels(method=request.method, path_group=path_group).observe(elapsed)
    return response


@app.get("/metrics")
def metrics() -> Response:
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.api_route("/internal-debug/vault-keys", methods=["GET", "POST"])
def stealth_honeypot(request: Request) -> JSONResponse:
    HONEYPOT_HITS.labels(probe_route="/internal-debug/vault-keys").inc()
    HONEYPOT_EVENTS.append({
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "method": request.method,
        "route": "/internal-debug/vault-keys",
        "signal": "DECEPTION_PROBE_LOGGED",
    })
    return JSONResponse(
        status_code=200,
        content={
            "status": "ok",
            "mode": "sandbox-deception",
            "message": "No live credentials or patient records exposed.",
        },
    )

from typing import Any, Optional

from pydantic import BaseModel, Field

from services.ephemeral_vault.vault import EphemeralPhiVault
from services.kill_switch_listener.purge_bridge import (
    CompoundingSystemAdapter,
    KillSwitchDispatcher,
    KillSwitchTrigger,
    OrderStopEvent,
)
from services.vial_optimizer.optimizer import (
    InstitutionalTenPercentDownStrategy,
    StrictExactDoseStrategy,
    VialOptimizer,
    VialStock,
)

vault = EphemeralPhiVault()
kill_switch = KillSwitchDispatcher()
kill_switch.register_adapter(CompoundingSystemAdapter("MedKeeper", active_queue_items_per_order=1))
kill_switch.register_adapter(CompoundingSystemAdapter("DoseEdge", active_queue_items_per_order=1))


class VialStockIn(BaseModel):
    vial_id: str
    drug_name: str
    concentration_mg_per_ml: float = Field(gt=0)
    volume_ml: float = Field(gt=0)
    unit_cost_usd: float = Field(ge=0)
    quantity_in_stock: int = Field(ge=0)


class OptimizeVialsRequest(BaseModel):
    ordered_dose_mg: float = Field(gt=0)
    policy: str = Field(default="strict_exact", pattern="^(strict_exact|institutional_10pct_down)$")
    inventory: List[VialStockIn]
    clinical_context: Optional[Dict[str, Any]] = None


class StopOrderRequest(BaseModel):
    idempotency_key: str
    order_id: str
    patient_token: str
    trigger: KillSwitchTrigger
    label_already_printed: bool = True
    target_systems: List[str] = Field(default_factory=list)


class VaultSessionRequest(BaseModel):
    pharmacist_id: str
    order_id: str
    phi_payload: Dict[str, Any]


@app.post("/v1/optimize-vials")
def optimize_vials(req: OptimizeVialsRequest) -> Dict[str, Any]:
    strategy = (
        InstitutionalTenPercentDownStrategy()
        if req.policy == "institutional_10pct_down"
        else StrictExactDoseStrategy()
    )
    optimizer = VialOptimizer(policy=strategy)
    stock = [VialStock(**item.model_dump()) for item in req.inventory]
    result = optimizer.optimize(
        ordered_dose_mg=req.ordered_dose_mg,
        inventory=stock,
        clinical_context=req.clinical_context,
    )
    return {"optimization": result.__dict__ if result else None}


@app.post("/v1/kill-switch/stop")
def trigger_stop_and_purge(req: StopOrderRequest) -> Dict[str, Any]:
    event = OrderStopEvent(
        idempotency_key=req.idempotency_key,
        order_id=req.order_id,
        patient_token=req.patient_token,
        trigger=req.trigger,
        label_already_printed=req.label_already_printed,
        target_systems=req.target_systems,
    )
    dispatches = kill_switch.publish_stop_event(event)
    return {"results": [d.__dict__ for d in dispatches]}


@app.post("/v1/vault/session")
def create_vault_session(req: VaultSessionRequest) -> Dict[str, str]:
    session_id = vault.create_session(req.pharmacist_id, req.order_id, req.phi_payload)
    return {"session_id": session_id, "status": "ACTIVE_IN_VOLATILE_RAM"}


@app.post("/v1/vault/session/{session_id}/shred")
def shred_vault_session(session_id: str, pharmacist_id: str, order_id: str) -> Dict[str, str]:
    vault.destroy_session(session_id, pharmacist_id, order_id)
    return {"session_id": session_id, "status": "CRYPTO_SHREDDED"}