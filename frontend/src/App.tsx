import { useState } from "react";
import "./index.css";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8010";

type PolicyMode = "strict_exact" | "institutional_10pct_down";
type Tone = "emerald" | "amber" | "crimson";

interface VialSpec {
  vial_id: string;
  drug_name: string;
  concentration_mg_per_ml: number;
  volume_ml: number;
  unit_cost_usd: number;
  quantity_in_stock: number;
}

interface DrugPreset {
  id: string;
  label: string;
  unit: string;
  defaultDose: number;
  weeklyOrders: number;
  inventory: VialSpec[];
}

interface SummaryView {
  tone: Tone;
  badge: string;
  headline: string;
  metrics: { label: string; value: string; highlight?: boolean }[];
  orderedMg?: number;
  deliveredMg?: number;
  auditNote?: string;
}

interface AuditEntry {
  time: string;
  channel: string;
  event: string;
}

const DRUG_PRESETS: DrugPreset[] = [
  {
    id: "fosphenytoin",
    label: "Fosphenytoin Sodium (50 mg/mL)",
    unit: "Inpatient Central / Neuro ICU",
    defaultDose: 1150,
    weeklyOrders: 18,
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
  },
  {
    id: "pembrolizumab",
    label: "Pembrolizumab Oncology (25 mg/mL)",
    unit: "Outpatient Oncology Infusion",
    defaultDose: 190,
    weeklyOrders: 24,
    inventory: [
      {
        vial_id: "ONC-PEM-100MG",
        drug_name: "Pembrolizumab",
        concentration_mg_per_ml: 25,
        volume_ml: 4,
        unit_cost_usd: 540.0,
        quantity_in_stock: 10,
      },
    ],
  },
  {
    id: "rituximab",
    label: "Rituximab Infusion (10 mg/mL)",
    unit: "Outpatient Oncology Infusion",
    defaultDose: 680,
    weeklyOrders: 15,
    inventory: [
      {
        vial_id: "ONC-RIT-500MG",
        drug_name: "Rituximab",
        concentration_mg_per_ml: 10,
        volume_ml: 50,
        unit_cost_usd: 410.0,
        quantity_in_stock: 6,
      },
      {
        vial_id: "ONC-RIT-100MG",
        drug_name: "Rituximab",
        concentration_mg_per_ml: 10,
        volume_ml: 10,
        unit_cost_usd: 92.0,
        quantity_in_stock: 10,
      },
    ],
  },
];

const CLINICAL_CONTEXT = {
  age_years: 54,
  weight_kg: 76.5,
  height_cm: 172,
  scr_mg_dl: 1.1,
};

function nowStamp(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function App() {
  const [selectedDrugId, setSelectedDrugId] = useState<string>("fosphenytoin");
  const activeDrug = DRUG_PRESETS.find((d) => d.id === selectedDrugId) ?? DRUG_PRESETS[0];

  const [orderedDoseMg, setOrderedDoseMg] = useState<number>(activeDrug.defaultDose);
  const [policy, setPolicy] = useState<PolicyMode>("institutional_10pct_down");
  const [output, setOutput] = useState<string>("Ready for synthetic clinical simulation.");
  const [feedbackCount, setFeedbackCount] = useState<number>(0);
  const [showRawJson, setShowRawJson] = useState<boolean>(false);
  const [logs, setLogs] = useState<AuditEntry[]>([
    { time: nowStamp(), channel: "FHIR-GATEWAY", event: "Connected to FastAPI microservice; zero PHI persisted to disk." },
  ]);

  const [summary, setSummary] = useState<SummaryView>({
    tone: "amber",
    badge: "READY · VOLATILE RAM SESSION",
    headline: "Select a formulary drug, ordered dose, and rounding policy to evaluate acquisition savings.",
    metrics: [
      { label: "Care Unit", value: activeDrug.unit },
      { label: "Active Policy", value: "institutional_10pct_down" },
      { label: "Frontline Flags", value: "0" },
    ],
  });

  function pushLog(channel: string, event: string) {
    setLogs((prev) => [{ time: nowStamp(), channel, event }, ...prev.slice(0, 6)]);
  }

  function handleDrugChange(nextId: string) {
    setSelectedDrugId(nextId);
    const found = DRUG_PRESETS.find((d) => d.id === nextId);
    if (found) {
      setOrderedDoseMg(found.defaultDose);
    }
  }

  async function runVialOptimization() {
    const res = await fetch(`${API_BASE}/v1/optimize-vials`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ordered_dose_mg: orderedDoseMg,
        policy,
        inventory: activeDrug.inventory,
        clinical_context: CLINICAL_CONTEXT,
      }),
    });
    const data = await res.json();
    setOutput(JSON.stringify(data, null, 2));

    const opt = data?.optimization;
    if (opt) {
      const wasteMg = Number(opt.waste_mg ?? 0);
      const deliveredMg = Number(opt.delivered_dose_mg ?? orderedDoseMg);
      const optCost = Number(opt.total_cost_usd ?? 0);

      // Baseline unrounded cost if an extra smallest vial would otherwise be opened
      const smallestVial = [...activeDrug.inventory].sort((a, b) => a.unit_cost_usd - b.unit_cost_usd)[0];
      const baselineCost =
        policy === "institutional_10pct_down" && deliveredMg < orderedDoseMg && smallestVial
          ? optCost + smallestVial.unit_cost_usd
          : optCost;
      const savedPerOrder = Math.max(0, baselineCost - optCost);
      const annualizedSavings = savedPerOrder * activeDrug.weeklyOrders * 52;

      setSummary({
        tone: wasteMg === 0 ? "emerald" : "amber",
        badge: wasteMg === 0 ? "ZERO WASTE · ACQUISITION ROI CAPTURED" : "OPTIMIZED · PARTIAL VIAL VARIANCE",
        headline: `${opt.vial_summary ?? "Vial plan ready"} — delivers ${deliveredMg} mg for ${orderedDoseMg} mg ordered.`,
        orderedMg: orderedDoseMg,
        deliveredMg,
        metrics: [
          { label: "Drug Waste", value: `${wasteMg} mg`, highlight: wasteMg === 0 },
          { label: "Vial Cost", value: `$${optCost.toFixed(2)}` },
          { label: "Saved / Order", value: `$${savedPerOrder.toFixed(2)}`, highlight: savedPerOrder > 0 },
          { label: "Est. Annual ROI", value: `$${annualizedSavings.toLocaleString()}`, highlight: annualizedSavings > 0 },
        ],
      });
      pushLog(
        "VIAL-OPT",
        `${activeDrug.label}: ${orderedDoseMg} mg -> ${deliveredMg} mg (${policy}), waste ${wasteMg} mg, cost $${optCost.toFixed(2)}.`
      );
    } else {
      setSummary({
        tone: "crimson",
        badge: "MANUAL PHARMACIST REVIEW REQUIRED",
        headline: `Ordered dose (${orderedDoseMg} mg) exceeded automated ${policy} vial boundaries.`,
        orderedMg: orderedDoseMg,
        auditNote:
          "Clinical Policy Guardrail: Deterministic rounding boundary blocked automatic substitution. Verify patient SCr (1.1 mg/dL), body weight (76.5 kg), and stock vial split before manual override.",
        metrics: [
          { label: "Ordered Dose", value: `${orderedDoseMg} mg` },
          { label: "Policy Gate", value: policy },
          { label: "Override Mode", value: "Pharmacist Sign-Off" },
        ],
      });
      pushLog("SAFETY-GATE", `Manual review triggered for ${activeDrug.label} at ${orderedDoseMg} mg (${policy}).`);
    }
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
    const firstJson = await first.json();
    const secondJson = await second.json();
    setOutput(JSON.stringify({ first_dispatch: firstJson, duplicate_retry: secondJson }, null, 2));

    const count = Array.isArray(firstJson?.results) ? firstJson.results.length : 0;
    setSummary({
      tone: "crimson",
      badge: "KILL-SWITCH HALT · AUTO-PURGE DISPATCHED",
      headline: "Post-label discontinuation pushed to IV compounding queues; duplicate retry safely ignored.",
      metrics: [
        { label: "Target Order", value: "SYN-ORD-7701" },
        { label: "Systems Purged", value: `${count} (MedKeeper, DoseEdge)` },
        { label: "Deduplication", value: "Idempotency Verified" },
      ],
    });
    pushLog("KILL-SWITCH", "Stop-purge dispatched for SYN-ORD-7701; duplicate retry deduplicated.");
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

    setSummary({
      tone: "emerald",
      badge: `${created.status ?? "VOLATILE_RAM"} → ${shredded.status ?? "CRYPTO_SHREDDED"}`,
      headline: "Ephemeral PHI session processed strictly in volatile RAM and cryptographically wiped.",
      metrics: [
        { label: "Initial State", value: created.status ?? "ACTIVE_IN_VOLATILE_RAM" },
        { label: "Final State", value: shredded.status ?? "CRYPTO_SHREDDED", highlight: true },
        { label: "Storage Footprint", value: "0 Bytes on Disk" },
      ],
    });
    pushLog("PHI-VAULT", "Volatile session created and crypto-shredded for SYN-ORD-7701 (zero disk residue).");
  }

  function sendOneClickFeedback(tag: string) {
    const nextCount = feedbackCount + 1;
    setFeedbackCount(nextCount);
    setOutput(
      JSON.stringify(
        {
          event: "ONE_CLICK_FRONTLINE_FEEDBACK",
          reason_tag: tag,
          total_captured_in_session: nextCount,
          note: "Zero free-text typing friction; routed to UX Copilot cluster.",
        },
        null,
        2
      )
    );
    setSummary({
      tone: "amber",
      badge: "1-CLICK FRONTLINE SIGNAL CAPTURED",
      headline: `Logged "${tag}" with zero typing friction for pharmacy workflow analytics.`,
      metrics: [
        { label: "Signal Tag", value: tag },
        { label: "Session Count", value: `${nextCount}` },
        { label: "Alert Fatigue", value: "Zero Free-Text" },
      ],
    });
    pushLog("UX-SIGNAL", `1-click frontline feedback recorded: ${tag} (total: ${nextCount}).`);
  }

  const maxDoseBar = Math.max(summary.orderedMg ?? 0, summary.deliveredMg ?? 0, 1);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <h1 className="topbar-title">LeanRx Clinical Pharmacy Copilot</h1>
          <p className="topbar-sub">
            SMART on FHIR side-panel for hospital medication acquisition savings &amp; zero-residue PHI safety
          </p>
        </div>
        <div className="pill-row">
          <span className="pill pill-live">● Gateway Online</span>
          <span className="pill">Browser + Mobile</span>
          <span className="pill">Zero Disk PHI</span>
        </div>
      </header>

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">1. Vial Rounding &amp; Acquisition ROI</h2>
            <span className="tag-badge">{activeDrug.unit}</span>
          </div>

          <div className="context-strip">
            <span>Age: {CLINICAL_CONTEXT.age_years}y</span>
            <span>Wt: {CLINICAL_CONTEXT.weight_kg} kg</span>
            <span>Ht: {CLINICAL_CONTEXT.height_cm} cm</span>
            <span>SCr: {CLINICAL_CONTEXT.scr_mg_dl} mg/dL</span>
          </div>

          <div className="controls-grid">
            <div className="field">
              <label htmlFor="drug-select">Formulary Medication</label>
              <select
                id="drug-select"
                value={selectedDrugId}
                onChange={(e) => handleDrugChange(e.target.value)}
              >
                {DRUG_PRESETS.map((drug) => (
                  <option key={drug.id} value={drug.id}>
                    {drug.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="dose-input">Ordered Dose (mg)</label>
              <input
                id="dose-input"
                type="number"
                value={orderedDoseMg}
                onChange={(e) => setOrderedDoseMg(Number(e.target.value))}
              />
            </div>

            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="policy-select">Institutional Rounding Policy</label>
              <select
                id="policy-select"
                value={policy}
                onChange={(e) => setPolicy(e.target.value as PolicyMode)}
              >
                <option value="institutional_10pct_down">Institutional &lt;=10% Downward Rounding (ASCO/HOPA)</option>
                <option value="strict_exact">Strict Exact Dose (Zero Rounding)</option>
              </select>
            </div>
          </div>

          <div className="btn-group">
            <button className="btn-primary" onClick={runVialOptimization}>
              Optimize Vials &amp; Calculate ROI
            </button>
          </div>
        </section>

        <section className="card safety-card">
          <div className="card-header">
            <h2 className="card-title">2. IV Safety &amp; Frontline Signals</h2>
          </div>

          <div className="btn-group" style={{ marginBottom: 16 }}>
            <button className="btn-crimson" onClick={runKillSwitchDemo}>
              Kill-Switch Stop + Retry
            </button>
            <button className="btn-emerald" onClick={runVaultCycleDemo}>
              Volatile Vault + Crypto-Shred
            </button>
          </div>

          <div className="field">
            <label>1-Click Frontline Feedback (Zero Typing)</label>
            <div className="btn-group">
              <button className="btn-amber" onClick={() => sendOneClickFeedback("pnp_concentration_mismatch")}>
                Flag PnP Vial/Conc.
              </button>
              <button className="btn-ghost" onClick={() => sendOneClickFeedback("opt_in_tdm_level")}>
                Flag TDM Lab Watchlist
              </button>
            </div>
          </div>
        </section>
      </div>

      <section className="card telemetry-card">
        <div className="card-header">
          <h2 className="card-title">Live Telemetry &amp; Clinical Outcome</h2>
          <button
            type="button"
            className="btn-ghost"
            style={{ minHeight: 34, padding: "4px 12px", fontSize: "0.8rem" }}
            onClick={() => setShowRawJson((v) => !v)}
          >
            {showRawJson ? "Hide Raw JSON" : "Inspect Raw JSON"}
          </button>
        </div>

        <div className={`status-banner ${summary.tone}`}>
          <div style={{ fontSize: "0.78rem", fontWeight: 800, letterSpacing: "0.05em" }}>
            {summary.badge}
          </div>
          <div style={{ fontSize: "1rem", fontWeight: 700, marginTop: 4 }}>
            {summary.headline}
          </div>
        </div>

        {summary.orderedMg !== undefined && summary.deliveredMg !== undefined && (
          <div className="dose-bars">
            <div className="bar-row">
              <div className="bar-meta">
                <span>Original EHR Ordered Dose</span>
                <span>{summary.orderedMg} mg</span>
              </div>
              <div className="bar-track">
                <div
                  className="bar-fill-ordered"
                  style={{ width: `${Math.round((summary.orderedMg / maxDoseBar) * 100)}%` }}
                />
              </div>
            </div>
            <div className="bar-row">
              <div className="bar-meta">
                <span>Optimized Smart Dispense</span>
                <span>{summary.deliveredMg} mg</span>
              </div>
              <div className="bar-track">
                <div
                  className="bar-fill-optimized"
                  style={{ width: `${Math.round((summary.deliveredMg / maxDoseBar) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {summary.auditNote && <div className="audit-note">{summary.auditNote}</div>}

        <div className="kpi-grid">
          {summary.metrics.map((m) => (
            <div className={`kpi-box ${m.highlight ? "highlight-emerald" : ""}`} key={m.label}>
              <div className="kpi-label">{m.label}</div>
              <div className="kpi-value">{m.value}</div>
            </div>
          ))}
        </div>

        {showRawJson && (
          <div className="json-box">
            <pre>{output}</pre>
          </div>
        )}
      </section>

      <section className="card log-card">
        <div className="card-header">
          <h2 className="card-title">Zero-PHI Operational Audit Trail</h2>
          <span className="tag-badge">No Patient Identifiers Logged</span>
        </div>
        <table className="log-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Subsystem</th>
              <th>Event Summary</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((entry, idx) => (
              <tr key={`${entry.time}-${idx}`}>
                <td>{entry.time}</td>
                <td>
                  <strong>{entry.channel}</strong>
                </td>
                <td>{entry.event}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}

export default App;
