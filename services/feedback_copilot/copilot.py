from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Dict, List


@dataclass(frozen=True)
class FrontlineFeedbackItem:
    """1-click frontline feedback item captured without free-text typing friction."""

    feedback_id: str
    role_code: str
    workflow_area: str
    reason_tag: str
    alert_fatigue_score: int = 1
    submitted_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class FeedbackClusterEngine:
    """Clusters 1-click frontline feedback into actionable themes for pharmacy leadership."""

    def __init__(self, min_cluster_size: int = 2) -> None:
        self.min_cluster_size = min_cluster_size

    def cluster_feedback(self, items: List[FrontlineFeedbackItem]) -> Dict[str, List[FrontlineFeedbackItem]]:
        """Group feedback items by (workflow_area, reason_tag) density cluster."""
        grouped: Dict[str, List[FrontlineFeedbackItem]] = defaultdict(list)
        for item in items:
            cluster_key = f"{item.workflow_area}::{item.reason_tag}"
            grouped[cluster_key].append(item)

        clusters: Dict[str, List[FrontlineFeedbackItem]] = {}
        noise: List[FrontlineFeedbackItem] = []

        for key, bucket in grouped.items():
            if len(bucket) >= self.min_cluster_size:
                clusters[key] = bucket
            else:
                noise.extend(bucket)

        if noise:
            clusters["emerging_singletons"] = noise

        return clusters


def reconcile_multi_dose_pen(
    item_label: str,
    total_dispensed_units: float,
    administered_units_sum: float,
    min_remaining_to_block_redispense_units: float = 200.0,
) -> Dict[str, object]:
    """Check dispensed vs. administered units to block premature multi-dose redispense."""
    remaining_units = round(max(0.0, total_dispensed_units - administered_units_sum), 2)
    block_redispense = remaining_units >= min_remaining_to_block_redispense_units
    return {
        "item_label": item_label,
        "dispensed_units": total_dispensed_units,
        "administered_units": administered_units_sum,
        "remaining_units": remaining_units,
        "block_redispense": block_redispense,
        "action": (
            "BLOCK_REDISPRENSE_LOCATE_ACTIVE_PEN"
            if block_redispense
            else "ALLOW_NEW_DISPENSE"
        ),
    }


def evaluate_chart_readiness(
    weight_kg: float | None,
    height_cm: float | None,
    allergies_documented: bool,
    baseline_labs_present: bool,
) -> Dict[str, object]:
    """Flag missing chart prerequisites before pharmacist verification begins."""
    missing: List[str] = []
    if weight_kg is None or weight_kg <= 0:
        missing.append("weight_kg")
    if height_cm is None or height_cm <= 0:
        missing.append("height_cm")
    if not allergies_documented:
        missing.append("allergies")
    if not baseline_labs_present:
        missing.append("baseline_labs")
    return {
        "ready_for_verification": len(missing) == 0,
        "missing_prerequisites": missing,
    }


class TdmLabWatchlist:
    """1-click pharmacist subscription to specific TDM labs (e.g., vancomycin trough/peak/random)."""

    def __init__(self) -> None:
        self._subscriptions: Dict[str, List[str]] = defaultdict(list)

    def subscribe(self, pharmacist_id: str, order_id: str, lab_name: str) -> None:
        key = f"{pharmacist_id}:{order_id}"
        normalized = lab_name.strip().lower()
        if normalized not in self._subscriptions[key]:
            self._subscriptions[key].append(normalized)

    def evaluate_result(
        self,
        pharmacist_id: str,
        order_id: str,
        lab_name: str,
        value: float,
        unit: str,
        interpretation: str,
    ) -> Dict[str, object] | None:
        key = f"{pharmacist_id}:{order_id}"
        normalized = lab_name.strip().lower()
        if normalized not in self._subscriptions.get(key, []):
            return None
        return {
            "pharmacist_id": pharmacist_id,
            "order_id": order_id,
            "lab_name": lab_name,
            "value": value,
            "unit": unit,
            "interpretation": interpretation,
            "alert_mode": "OPT_IN_TDM_RESULT_READY",
        }


def clone_oncology_regimen(
    regimen_name: str,
    cycle_days: List[int],
    day_of_labs_passed: bool,
) -> List[Dict[str, object]]:
    """Propagate a profiled multi-day regimen across cycle days with a lab release gate."""
    release_status = (
        "ELIGIBLE_FOR_COMPOUNDING_RELEASE"
        if day_of_labs_passed
        else "HOLD_PENDING_DAY_OF_CBC_CMP_UA"
    )
    return [
        {
            "regimen_name": regimen_name,
            "cycle_day": day,
            "labs_gate_passed": day_of_labs_passed,
            "compounding_status": release_status,
        }
        for day in cycle_days
    ]


if __name__ == "__main__":
    cluster_engine = FeedbackClusterEngine(min_cluster_size=2)
    sample_feedback = [
        FrontlineFeedbackItem("FB-1", "RPH", "vial_rounding", "pnp_concentration_mismatch"),
        FrontlineFeedbackItem("FB-2", "TECH", "vial_rounding", "pnp_concentration_mismatch"),
        FrontlineFeedbackItem("FB-3", "RPH", "tdm_watchlist", "opt_in_vancomycin_level"),
    ]
    print("Feedback Clusters:", cluster_engine.cluster_feedback(sample_feedback))

    print(
        "Pen Reconciliation (300u FlexPen, 13u given):",
        reconcile_multi_dose_pen("Insulin Aspart FlexPen 300u", 300.0, 13.0),
    )

    print(
        "Chart Readiness:",
        evaluate_chart_readiness(
            weight_kg=68.0,
            height_cm=165.0,
            allergies_documented=True,
            baseline_labs_present=False,
        ),
    )

    watchlist = TdmLabWatchlist()
    watchlist.subscribe("RPH-12", "ORD-501", "Vancomycin Trough")
    print(
        "TDM Watchlist Match:",
        watchlist.evaluate_result("RPH-12", "ORD-501", "Vancomycin Trough", 14.2, "mcg/mL", "in_range"),
    )

    print(
        "Oncology Regimen Clone:",
        clone_oncology_regimen("Carboplatin + Pemetrexed C1", [1, 8, 15], day_of_labs_passed=True),
    )