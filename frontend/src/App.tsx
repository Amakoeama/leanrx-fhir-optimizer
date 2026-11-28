import { useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8010";

type PolicyMode = "strict_exact" | "institutional_10pct_down";

export function App() {
  const [orderedDoseMg, setOrderedDoseMg] = useState<number>(1150);
  const [policy, setPolicy] = useState<PolicyMode>("strict_exact");
  const [output, setOutput] = useState<string>("Ready for synthetic clinical simulation.");
  const [feedbackCount, setFeedbackCount] = useState<number>(0);

  async function runVialOptimization() {
    const res = await fetch(`${API_BASE}/v1/optimize-vials`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ordered_dose_mg: orderedDoseMg,
        policy,
        inventory: [
          {
            vial_id: "SYN-VIAL-10ML",
            drug_name: "Fosphenytoin Sodium",
            concentration_mg_per_ml: 50,
            volume_ml: 10,
            unit_cost_usd: 42.0,
            quantity_in_stock: 6,
          },
          {
            vial_id: "SYN-VIAL-2ML",
            drug_name: "Fosphenytoin Sodium",
            concentration_mg_per_ml: 50,
            volume_ml: 2,
            unit_cost_usd: 14.0,
            quantity_in_stock: 8,
          },
        ],
        clinical_context: {
          age_years: 54,
          weight_kg: 76.5,
          height_cm: 172,
          scr_mg_dl: 1.1,
        },
      }),
    });
    const data = await res.json();
    setOutput(JSON.stringify(data, null, 2));
  }

  async function runKillSwitchDemo() {
    const payload = {
      idempotency_key: "idem-ui-ord-7701-v1",
      order_id: "SYN-ORD-7701",
      patient_token: "SYN-PT-309",
      trigger: "order_discontinued",
      label_already_printed: true,
      target_systems: ["MedKeeper", "DoseEdge"],
    };
    const first = await fetch(`${API_BASE}/v1/kill-switch/stop`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const second = await fetch(`${API_BASE}/v1/kill-switch/stop`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setOutput(
      JSON.stringify(
        {
          first_dispatch: await first.json(),
          duplicate_retry: await second.json(),
        },
        null,
        2
      )
    );
  }

  async function runVaultCycleDemo() {
    const createdRes = await fetch(`${API_BASE}/v1/vault/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pharmacist_id: "SYN-RPH-01",
        order_id: "SYN-ORD-7701",
        phi_payload: {
          patient_token: "SYN-PT-309",
          scr_mg_dl: 1.1,
          note: "Volatile RAM session only",
        },
      }),
    });
    const created = await createdRes.json();
    const sid = created.session_id;
    const shreddedRes = await fetch(
      `${API_BASE}/v1/vault/session/${encodeURIComponent(sid)}/shred?pharmacist_id=SYN-RPH-01&order_id=SYN-ORD-7701`,
      { method: "POST" }
    );
    const shredded = await shreddedRes.json();
    setOutput(JSON.stringify({ created, shredded }, null, 2));
  }

  function sendOneClickFeedback(tag: string) {
    setFeedbackCount((c) => c + 1);
    setOutput(
      JSON.stringify(
        {
          event: "ONE_CLICK_FRONTLINE_FEEDBACK",
          reason_tag: tag,
          total_captured_in_session: feedbackCount + 1,
          note: "Zero free-text typing friction; routed to UX Copilot cluster.",
        },
        null,
        2
      )
    );
  }

  return (
    <main style={{ fontFamily: "sans-serif", maxWidth: 760, margin: "24px auto", padding: 16 }}>
      <h1>LeanRx SMART on FHIR Side-Panel (Synthetic Demo)</h1>
      <p>
        Vendor-agnostic clinical pharmacy workspace beside EHR/IV systems — zero PHI persisted.
      </p>

      <section style={{ border: "1px solid #ccc", padding: 12, marginBottom: 16 }}>
        <h2>1. Vial Rounding & Dose Optimization</h2>
        <label>
          Ordered Dose (mg):{" "}
          <input
            type="number"
            value={orderedDoseMg}
            onChange={(e) => setOrderedDoseMg(Number(e.target.value))}
          />
        </label>{" "}
        <label>
          Policy:{" "}
          <select value={policy} onChange={(e) => setPolicy(e.target.value as PolicyMode)}>
            <option value="strict_exact">Strict Exact Dose</option>
            <option value="institutional_10pct_down">Institutional &lt;=10% Downward Rounding</option>
          </select>
        </label>{" "}
        <button onClick={runVialOptimization}>Optimize Vials</button>
      </section>

      <section style={{ border: "1px solid #ccc", padding: 12, marginBottom: 16 }}>
        <h2>2. IV / Carousel Kill-Switch & Ephemeral Vault</h2>
        <button onClick={runKillSwitchDemo}>Test Stop-Purge + Idempotent Retry</button>{" "}
        <button onClick={runVaultCycleDemo}>Test Ephemeral Session + Crypto-Shred</button>
      </section>

      <section style={{ border: "1px solid #ccc", padding: 12, marginBottom: 16 }}>
        <h2>3. 1-Click Frontline Feedback</h2>
        <button onClick={() => sendOneClickFeedback("pnp_concentration_mismatch")}>
          Flag PnP Vial/Concentration
        </button>{" "}
        <button onClick={() => sendOneClickFeedback("opt_in_tdm_level")}>
          Flag TDM Lab Watchlist
        </button>
      </section>

      <section style={{ background: "#111", color: "#0f0", padding: 12, borderRadius: 6 }}>
        <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{output}</pre>
      </section>
    </main>
  );
}

export default App;
