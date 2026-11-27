from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Dict, List, Optional


class KillSwitchTrigger(str, Enum):
    ORDER_DISCONTINUED = "order_discontinued"
    PATIENT_TRANSFERRED = "patient_transferred"
    LABEL_REISSUED = "label_reissued"


@dataclass(frozen=True)
class OrderStopEvent:
    """Event emitted when an order is canceled/changed or a patient transfers after label print."""

    idempotency_key: str
    order_id: str
    patient_token: str
    trigger: KillSwitchTrigger
    label_already_printed: bool
    target_systems: List[str] = field(default_factory=list)
    occurred_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


@dataclass
class PurgeDispatchResult:
    """Outcome of sending a stop-alert / queue auto-purge to a downstream system."""

    adapter_name: str
    order_id: str
    idempotency_key: str
    status: str
    purged_queue_items: int
    detail: Optional[str] = None


class BaseCompoundingAdapter(ABC):
    """Adapter interface for IV compounding rooms and automated dispensing carousels."""

    adapter_name: str = "base_adapter"

    @abstractmethod
    def send_stop_and_purge(self, event: OrderStopEvent) -> PurgeDispatchResult:
        """Push an immediate stop-alert and purge pending compounding/carousel queue items."""


class CompoundingSystemAdapter(BaseCompoundingAdapter):
    """Adapter for IV compounding / carousel systems (MedKeeper, DoseEdge, BD Cato, Omnicell IVX)."""

    def __init__(self, adapter_name: str, active_queue_items_per_order: int = 1) -> None:
        self.adapter_name = adapter_name
        self.active_queue_items_per_order = active_queue_items_per_order
        self.dispatched_events: List[OrderStopEvent] = []

    def send_stop_and_purge(self, event: OrderStopEvent) -> PurgeDispatchResult:
        self.dispatched_events.append(event)
        purged = self.active_queue_items_per_order if event.label_already_printed else 0
        urgency = "IMMEDIATE_STOP_AND_PURGE" if event.label_already_printed else "PRE_LABEL_CANCEL"
        return PurgeDispatchResult(
            adapter_name=self.adapter_name,
            order_id=event.order_id,
            idempotency_key=event.idempotency_key,
            status=urgency,
            purged_queue_items=purged,
            detail=f"Trigger={event.trigger.value} for patient_token={event.patient_token}",
        )


class KillSwitchDispatcher:
    """Observer publisher that deduplicates stop/purge events via idempotency keys."""

    def __init__(self) -> None:
        self._adapters: Dict[str, BaseCompoundingAdapter] = {}
        self._seen_idempotency_keys: Dict[str, List[PurgeDispatchResult]] = {}

    def register_adapter(self, adapter: BaseCompoundingAdapter) -> None:
        self._adapters[adapter.adapter_name] = adapter

    def publish_stop_event(self, event: OrderStopEvent) -> List[PurgeDispatchResult]:
        if event.idempotency_key in self._seen_idempotency_keys:
            return [
                PurgeDispatchResult(
                    adapter_name=res.adapter_name,
                    order_id=res.order_id,
                    idempotency_key=event.idempotency_key,
                    status="DUPLICATE_SUPPRESSED",
                    purged_queue_items=0,
                    detail="Idempotency key already processed; skipped duplicate purge.",
                )
                for res in self._seen_idempotency_keys[event.idempotency_key]
            ]

        results: List[PurgeDispatchResult] = []
        targeted = (
            [self._adapters[name] for name in event.target_systems if name in self._adapters]
            if event.target_systems
            else list(self._adapters.values())
        )

        for adapter in targeted:
            results.append(adapter.send_stop_and_purge(event))

        self._seen_idempotency_keys[event.idempotency_key] = results
        return results


if __name__ == "__main__":
    dispatcher = KillSwitchDispatcher()
    dispatcher.register_adapter(CompoundingSystemAdapter("MedKeeper", active_queue_items_per_order=1))
    dispatcher.register_adapter(CompoundingSystemAdapter("DoseEdge", active_queue_items_per_order=1))

    stop_event = OrderStopEvent(
        idempotency_key="idem-syn-ord-9001-v1",
        order_id="SYN-ORD-9001",
        patient_token="PT-SYN-402",
        trigger=KillSwitchTrigger.PATIENT_TRANSFERRED,
        label_already_printed=True,
        target_systems=["MedKeeper", "DoseEdge"],
    )

    first_dispatch = dispatcher.publish_stop_event(stop_event)
    print("First Stop & Purge Dispatch:", first_dispatch)

    duplicate_dispatch = dispatcher.publish_stop_event(stop_event)
    print("Retry / Duplicate Dispatch:", duplicate_dispatch)