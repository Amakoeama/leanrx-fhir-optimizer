from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple


@dataclass
class VialStock:
    """Represents a formulary stock vial available in the pharmacy inventory."""
    vial_id: str
    drug_name: str
    concentration_mg_per_ml: float
    volume_ml: float
    unit_cost_usd: float
    quantity_in_stock: int

    @property
    def total_mg(self) -> float:
        return round(self.concentration_mg_per_ml * self.volume_ml, 4)


class RoundingPolicyStrategy(ABC):
    """Strategy Pattern: Allows hospitals to swap clinical rounding rules per drug class."""

    @abstractmethod
    def allowed_dose_range(self, ordered_dose_mg: float) -> Tuple[float, float]:
        """Returns (min_acceptable_mg, max_acceptable_mg)."""
        pass


class StrictExactDoseStrategy(RoundingPolicyStrategy):
    """Used for narrow-therapeutic-index or critical NICU drugs where zero rounding is allowed."""

    def allowed_dose_range(self, ordered_dose_mg: float) -> Tuple[float, float]:
        return (ordered_dose_mg, ordered_dose_mg)


class InstitutionalTenPercentDownStrategy(RoundingPolicyStrategy):
    """Used for oncology/high-cost infusions: allows rounding down up to 10% to save a whole vial."""

    def __init__(self, max_reduction_pct: float = 0.10) -> None:
        self.max_reduction_pct = max_reduction_pct

    def allowed_dose_range(self, ordered_dose_mg: float) -> Tuple[float, float]:
        min_dose = round(ordered_dose_mg * (1.0 - self.max_reduction_pct), 4)
        return (min_dose, ordered_dose_mg)

@dataclass
class VialOptimizationResult:
    """Output of a vial optimization run for a single medication order."""

    drug_name: str
    ordered_dose_mg: float
    min_acceptable_mg: float
    max_acceptable_mg: float
    delivered_mg: float
    wasted_mg: float
    total_cost_usd: float
    vials_selected: Dict[str, int]
    clinical_context: Optional[Dict[str, object]] = None


class VialOptimizer:
    """Bounded knapsack DP solver minimizing wasted mg and cost within policy bounds."""

    def __init__(self, policy: RoundingPolicyStrategy) -> None:
        self.policy = policy

    def optimize(
        self,
        ordered_dose_mg: float,
        inventory: List[VialStock],
        clinical_context: Optional[Dict[str, object]] = None,
    ) -> Optional[VialOptimizationResult]:
        if ordered_dose_mg <= 0:
            raise ValueError("ordered_dose_mg must be positive.")

        min_dose, max_dose = self.policy.allowed_dose_range(ordered_dose_mg)
        eligible = [
            v for v in inventory
            if v.quantity_in_stock > 0 and v.total_mg > 0
        ]
        if not eligible:
            return None

        # Scale mg to integer units (0.0001 mg precision -> 10_000) for exact DP states.
        scale = 10_000
        min_units = int(round(min_dose * scale))
        max_units = int(round(max_dose * scale))
        ordered_units = int(round(ordered_dose_mg * scale))

        # Expand bounded stock up to max_units so each vial unit can be tracked cleanly.
        expanded_vials: List[Tuple[str, int, float]] = []
        for vial in eligible:
            vial_units = int(round(vial.total_mg * scale))
            if vial_units <= 0:
                continue
            max_needed = (max_units // vial_units) + 1
            count = min(vial.quantity_in_stock, max_needed)
            for _ in range(count):
                expanded_vials.append((vial.vial_id, vial_units, vial.unit_cost_usd))

        # dp[u] = (waste_units_over_min, total_cost_cents, selected_counts_by_vial_id)
        dp: Dict[int, Tuple[int, int, Dict[str, int]]] = {0: (0, 0, {})}

        for vial_id, v_units, v_cost_usd in expanded_vials:
            v_cost_cents = int(round(v_cost_usd * 100))
            current_states = list(dp.items())
            for current_units, (_, current_cost_cents, current_counts) in current_states:
                new_units = current_units + v_units
                if new_units > max_units:
                    continue

                new_cost_cents = current_cost_cents + v_cost_cents
                # Primary goal: minimize waste relative to delivered dose vs min acceptable dose.
                # Tie-breaker: minimize total cost, then total vial count.
                candidate_key = (
                    new_units - min_units,
                    new_cost_cents,
                    sum(current_counts.values()) + 1,
                )

                existing = dp.get(new_units)
                if existing is None:
                    new_counts = dict(current_counts)
                    new_counts[vial_id] = new_counts.get(vial_id, 0) + 1
                    dp[new_units] = (new_units - min_units, new_cost_cents, new_counts)
                else:
                    ex_waste, ex_cost, ex_counts = existing
                    existing_key = (ex_waste, ex_cost, sum(ex_counts.values()))
                    if candidate_key < existing_key:
                        new_counts = dict(current_counts)
                        new_counts[vial_id] = new_counts.get(vial_id, 0) + 1
                        dp[new_units] = (new_units - min_units, new_cost_cents, new_counts)

        valid_targets = [u for u in dp.keys() if min_units <= u <= max_units]
        if not valid_targets:
            return None

        # Choose the valid delivered dose that minimizes excess over ordered dose (or closest),
        # then lowest cost.
        best_units = min(
            valid_targets,
            key=lambda u: (
                abs(u - ordered_units),
                dp[u][1],
                sum(dp[u][2].values()),
            ),
        )

        _, best_cost_cents, best_counts = dp[best_units]
        delivered_mg = round(best_units / scale, 4)
        wasted_mg = round(max(0.0, delivered_mg - ordered_dose_mg), 4)
        total_cost_usd = round(best_cost_cents / 100.0, 2)

        return VialOptimizationResult(
            drug_name=eligible[0].drug_name,
            ordered_dose_mg=ordered_dose_mg,
            min_acceptable_mg=min_dose,
            max_acceptable_mg=max_dose,
            delivered_mg=delivered_mg,
            wasted_mg=wasted_mg,
            total_cost_usd=total_cost_usd,
            vials_selected=best_counts,
            clinical_context=clinical_context,
        )


if __name__ == "__main__":
    peds_stock = [
        VialStock(
            vial_id="SYN-CEF-250",
            drug_name="Ceftriaxone (Synthetic)",
            concentration_mg_per_ml=100.0,
            volume_ml=2.5,
            unit_cost_usd=6.40,
            quantity_in_stock=4,
        ),
        VialStock(
            vial_id="SYN-CEF-1000",
            drug_name="Ceftriaxone (Synthetic)",
            concentration_mg_per_ml=100.0,
            volume_ml=10.0,
            unit_cost_usd=14.80,
            quantity_in_stock=2,
        ),
    ]

    strict_opt = VialOptimizer(policy=StrictExactDoseStrategy())
    peds_res = strict_opt.optimize(
        ordered_dose_mg=750.0,
        inventory=peds_stock,
        clinical_context={
            "age_years": 4,
            "weight_kg": 15.0,
            "height_cm": 102.0,
            "scr_mg_dl": 0.35,
            "crcl_ml_min": 92.0,
        },
    )
    print("Strict Exact Result:", peds_res)

    oncology_stock = [
        VialStock(
            vial_id="SYN-ONC-100",
            drug_name="Infusion Agent X (Synthetic)",
            concentration_mg_per_ml=20.0,
            volume_ml=5.0,
            unit_cost_usd=310.00,
            quantity_in_stock=5,
        ),
        VialStock(
            vial_id="SYN-ONC-500",
            drug_name="Infusion Agent X (Synthetic)",
            concentration_mg_per_ml=20.0,
            volume_ml=25.0,
            unit_cost_usd=1350.00,
            quantity_in_stock=2,
        ),
    ]

    ten_pct_opt = VialOptimizer(policy=InstitutionalTenPercentDownStrategy())
    onc_res = ten_pct_opt.optimize(
        ordered_dose_mg=540.0,
        inventory=oncology_stock,
        clinical_context={
            "cycle_day": 1,
            "anc_k_ul": 2.4,
            "renal_status": "Stable",
        },
    )
    print("10% Institutional Down-Rounding Result:", onc_res)