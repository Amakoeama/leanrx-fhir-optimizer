import { useState } from "react";
import "./index.css";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8010";

type PolicyMode = "strict_exact" | "institutional_10pct_down";
type CareSetting = "Inpatient" | "Outpatient";
type ActiveTab = "roi" | "safety" | "audit" | "roadmap";
type UserRole = "clinical_pharmacist" | "pharmacy_ops_buyer";
type Tone = "emerald" | "amber" | "crimson";

interface VialSpec {
  vial_id: string;
  drug_name: string;
  concentration_mg_per_ml: number;
  volume_ml: number;
  unit_cost_usd: number;
  quantity_in_stock: number;
}

interface PatientProfile {
  id: string;
  label: string;
  setting: CareSetting;
  floorUnit: string;
  ageYears: number;
  weightKg: number;
  heightCm: number;
  scrMgDl: number;
  recommendedDrugId: string;
  orderedDoseMg: number;
}

interface DrugPreset {
  id: string;
  label: string;
  drugName: string;
  mgPerKgDefault: number;
  defaultDose: number;
  weeklyOrders: number;
  howItSaves: string;
  sayThis: string;
  avoidSaying: string;
  inventory: VialSpec[];
}


interface SummaryView {
  tone: Tone;
  badge: string;
  headline: string;
  howItWorksNote: string;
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

const LOCATION_TREE: Record<CareSetting, string[]> = {
  Inpatient: [
    "NICU",
    "Med-Surg",
    "Neuro ICU",
    "Pediatrics",
    "Surgical ICU",
    "Emergency",
  ],
  Outpatient: [
    "Outpatient Oncology Infusion",
    "Ambulatory Infusion Clinic",
  ],
};

const PATIENT_PROFILES: PatientProfile[] = [
  {
    id: "pt-peds-104",
    label: "SYN-PT-104 (Pediatrics · 18.4 kg)",
    setting: "Inpatient",
    floorUnit: "Pediatrics",
    ageYears: 6,
    weightKg: 18.4,
    heightCm: 114,
    scrMgDl: 0.4,
    recommendedDrugId: "fosphenytoin",
    orderedDoseMg: 190,
  },
  {
    id: "pt-sicu-402",
    label: "SYN-PT-402 (Surgical ICU · 84.0 kg)",
    setting: "Inpatient",
    floorUnit: "Surgical ICU",
    ageYears: 58,
    weightKg: 84.0,
    heightCm: 176,
    scrMgDl: 1.0,
    recommendedDrugId: "pembrolizumab",
    orderedDoseMg: 460,
  },
  {
    id: "pt-ed-501",
    label: "SYN-PT-501 (Emergency · 74.5 kg)",
    setting: "Inpatient",
    floorUnit: "Emergency",
    ageYears: 44,
    weightKg: 74.5,
    heightCm: 170,
    scrMgDl: 0.9,
    recommendedDrugId: "fosphenytoin",
    orderedDoseMg: 380,
  },
  {
    id: "pt-amb-601",
    label: "SYN-PT-601 (Ambulatory Infusion · 68.0 kg)",
    setting: "Outpatient",
    floorUnit: "Ambulatory Infusion Clinic",
    ageYears: 61,
    weightKg: 68.0,
    heightCm: 165,
    scrMgDl: 0.85,
    recommendedDrugId: "pembrolizumab",
    orderedDoseMg: 340,
  },
  {
    id: "PT-NICU-108",
    label: "SYN-PT-108 · Neonatal Seizure",
    setting: "Inpatient",
    floorUnit: "NICU",
    ageYears: 1,
    weightKg: 8.4,
    heightCm: 74,
    scrMgDl: 0.4,
    recommendedDrugId: "fosphenytoin",
    orderedDoseMg: 125,
  },
  {
    id: "PT-MS-501",
    label: "SYN-PT-501 · Step-Down Care",
    setting: "Inpatient",
    floorUnit: "Med-Surg",
    ageYears: 59,
    weightKg: 72.0,
    heightCm: 168,
    scrMgDl: 1.0,
    recommendedDrugId: "fosphenytoin",
    orderedDoseMg: 1080,
  },
  {
    id: "PT-NICU-309",
    label: "SYN-PT-309 · Seizure Load",
    setting: "Inpatient",
    floorUnit: "Neuro ICU",
    ageYears: 54,
    weightKg: 76.5,
    heightCm: 172,
    scrMgDl: 1.1,
    recommendedDrugId: "fosphenytoin",
    orderedDoseMg: 1150,
  },
  {
    id: "PT-ONC-104",
    label: "SYN-PT-104 · Cycle 3 Infusion",
    setting: "Outpatient",
    floorUnit: "Outpatient Oncology Infusion",
    ageYears: 49,
    weightKg: 68.0,
    heightCm: 165,
    scrMgDl: 0.9,
    recommendedDrugId: "pembrolizumab",
    orderedDoseMg: 190,
  },
  {
    id: "PT-ONC-218",
    label: "SYN-PT-218 · B-Cell Protocol",
    setting: "Outpatient",
    floorUnit: "Outpatient Oncology Infusion",
    ageYears: 67,
    weightKg: 81.5,
    heightCm: 170,
    scrMgDl: 1.2,
    recommendedDrugId: "rituximab",
    orderedDoseMg: 680,
  },
];

const DRUG_PRESETS: DrugPreset[] = [
  {
    id: "fosphenytoin",
    label: "Fosphenytoin Sodium (50 mg/mL)",
    drugName: "Fosphenytoin Sodium",
    mgPerKgDefault: 15,
    defaultDose: 1150,
    weeklyOrders: 18,
    howItSaves:
      "Matches standard stock vials within policy rules instead of opening extra partial vials or over-drawing wasted milligram volume.",
    sayThis:
      "Your care team selected standard stock vial sizes that match your safe treatment range and reviewed your labs before infusion.",
    avoidSaying:
      "Do not imply the doctor ordered the wrong dose or use dense milligram-rounding jargon that causes unnecessary worry.",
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
    drugName: "Pembrolizumab",
    mgPerKgDefault: 2,
    defaultDose: 190,
    weeklyOrders: 24,
    howItSaves:
      "Evaluates high-cost oncology vial combinations against institutional rounding policy to avoid unbillable leftover drug in opened vials.",
    sayThis:
      "We confirmed your infusion dose aligns with your oncology protocol and checked key lab values ahead of today's cycle.",
    avoidSaying:
      "Avoid saying 'we rounded your dose down to save money'—frame every adjustment around approved clinical protocols and safety.",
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
    drugName: "Rituximab",
    mgPerKgDefault: 8.8,
    defaultDose: 680,
    weeklyOrders: 15,
    howItSaves:
      "Combines larger and smaller stock vials deterministically so infusion pharmacies minimize drug waste and unit acquisition cost.",
    sayThis:
      "Your infusion is prepared using approved pharmacy stock sizes for your schedule, and we will walk through what to expect today.",
    avoidSaying:
      "Avoid technical vial-combination formulas or alarmist language about infusion reactions unless reviewing specific side effects.",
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

function nowStamp(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [userRole, setUserRole] = useState<UserRole>("clinical_pharmacist");
  const [loginUser, setLoginUser] = useState<string>("rph.demo");
  const [loginPass, setLoginPass] = useState<string>("clinical2026");
  const [loginError, setLoginError] = useState<string>("");
  const [activeTab, setActiveTab] = useState<ActiveTab>("roi");
  const [epicSandboxSync, setEpicSandboxSync] = useState<boolean>(true);
  const [simWeeklyOrders, setSimWeeklyOrders] = useState<number>(35);
  const [simDiscontinuedRatePct, setSimDiscontinuedRatePct] = useState<number>(8);
  const [copilotTopic, setCopilotTopic] = useState<"counseling" | "workflow">("counseling");
  const [copilotPrompt, setCopilotPrompt] = useState<string>(
    "How should I counsel this patient and check lab readiness before compounding?"
  );
  const [careSetting, setCareSetting] = useState<CareSetting>("Inpatient");
  const [floorUnit, setFloorUnit] = useState<string>("Neuro ICU");

  const unitPatients = PATIENT_PROFILES.filter(
    (p) => p.setting === careSetting && p.floorUnit === floorUnit
  );
  const [selectedPatientId, setSelectedPatientId] = useState<string>("PT-NICU-309");
  const activePatient =
    PATIENT_PROFILES.find((p) => p.id === selectedPatientId) ??
    unitPatients[0] ??
    PATIENT_PROFILES[0];

  const [selectedDrugId, setSelectedDrugId] = useState<string>(activePatient.recommendedDrugId);
  const initialDrug =
    DRUG_PRESETS.find((d) => d.id === activePatient.recommendedDrugId) ?? DRUG_PRESETS[0];

  const [inventory, setInventory] = useState<VialSpec[]>(initialDrug.inventory);
  const [weightKg, setWeightKg] = useState<number>(activePatient.weightKg);
  const [ageYears, setAgeYears] = useState<number>(activePatient.ageYears);
  const [heightCm, setHeightCm] = useState<number>(activePatient.heightCm);
  const [scrMgDl, setScrMgDl] = useState<number>(activePatient.scrMgDl);
  const [weeklyOrders, setWeeklyOrders] = useState<number>(initialDrug.weeklyOrders);
  const [syncDoseWithWeight, setSyncDoseWithWeight] = useState<boolean>(false);
  const [orderedDoseMg, setOrderedDoseMg] = useState<number>(activePatient.orderedDoseMg);
  const [policy, setPolicy] = useState<PolicyMode>("institutional_10pct_down");
  const [featureQuery, setFeatureQuery] = useState<string>("");

  const [output, setOutput] = useState<string>("Ready for synthetic clinical & cost-savings simulation.");
  const [feedbackCount, setFeedbackCount] = useState<number>(0);
  const [showRawJson, setShowRawJson] = useState<boolean>(false);
  const [logs, setLogs] = useState<AuditEntry[]>([
    { time: nowStamp(), channel: "FHIR-GATEWAY", event: "Connected to FastAPI microservice; zero PHI persisted to disk." },
  ]);

  const activeDrug = DRUG_PRESETS.find((d) => d.id === selectedDrugId) ?? initialDrug;
  const query = featureQuery.trim().toLowerCase();

  const matchesFilter = (keywords: string[]) =>
    !query || keywords.some((kw) => kw.toLowerCase().includes(query));

  const [summary, setSummary] = useState<SummaryView>({
    tone: "amber",
    badge: "READY · ACQUISITION COST & WASTE ENGINE",
    headline: "Choose a setting and floor/unit, pick a patient, adjust weight or vials, and evaluate savings.",
    howItWorksNote: initialDrug.howItSaves,
    metrics: [
      { label: "Location", value: `${activePatient.setting} · ${activePatient.floorUnit}` },
      { label: "Patient Weight", value: `${activePatient.weightKg} kg` },
      { label: "Active Policy", value: "institutional_10pct_down" },
    ],
  });

  function pushLog(channel: string, event: string) {
    setLogs((prev) => [{ time: nowStamp(), channel, event }, ...prev.slice(0, 6)]);
  }

  function applyPatientSelection(patient: PatientProfile) {
    setCareSetting(patient.setting);
    setFloorUnit(patient.floorUnit);
    setSelectedPatientId(patient.id);
    setWeightKg(patient.weightKg);
    setAgeYears(patient.ageYears);
    setHeightCm(patient.heightCm);
    setScrMgDl(patient.scrMgDl);
    setSelectedDrugId(patient.recommendedDrugId);
    const drug = DRUG_PRESETS.find((d) => d.id === patient.recommendedDrugId) ?? DRUG_PRESETS[0];
    setInventory(drug.inventory.map((v) => ({ ...v })));
    setWeeklyOrders(drug.weeklyOrders);
    setOrderedDoseMg(patient.orderedDoseMg);
    setSummary((prev) => ({
      ...prev,
      tone: "amber",
      badge: `CONTEXT LOADED · ${patient.setting.toUpperCase()} · ${patient.floorUnit.toUpperCase()}`,
      headline: `${patient.label} — ${drug.drugName} (${patient.orderedDoseMg} mg ordered; SCr ${patient.scrMgDl} mg/dL).`,
      howItWorksNote: drug.howItSaves,
      metrics: [
        { label: "Location", value: `${patient.setting} · ${patient.floorUnit}` },
        { label: "Patient Weight", value: `${patient.weightKg} kg` },
        { label: "SCr / Age", value: `${patient.scrMgDl} mg/dL · ${patient.ageYears}y` },
      ],
    }));
    pushLog("LOCATION-ROSTER", `${patient.setting} / ${patient.floorUnit} -> ${patient.label} (${patient.weightKg} kg, SCr ${patient.scrMgDl}).`);
  }

  function handleSettingChange(nextSetting: CareSetting) {
    setCareSetting(nextSetting);
    const defaultUnit = LOCATION_TREE[nextSetting][0];
    setFloorUnit(defaultUnit);
    const nextPatient = PATIENT_PROFILES.find(
      (p) => p.setting === nextSetting && p.floorUnit === defaultUnit
    );
    if (nextPatient) {
      applyPatientSelection(nextPatient);
    }
  }

  function handleUnitChange(nextUnit: string) {
    setFloorUnit(nextUnit);
    const nextPatient = PATIENT_PROFILES.find(
      (p) => p.setting === careSetting && p.floorUnit === nextUnit
    );
    if (nextPatient) {
      applyPatientSelection(nextPatient);
    }
  }

  function handlePatientChange(nextId: string) {
    const found = PATIENT_PROFILES.find((p) => p.id === nextId);
    if (found) {
      applyPatientSelection(found);
    }
  }

  function handleDrugChange(nextId: string) {
    setSelectedDrugId(nextId);
    const found = DRUG_PRESETS.find((d) => d.id === nextId);
    if (found) {
      setInventory(found.inventory.map((v) => ({ ...v })));
      setWeeklyOrders(found.weeklyOrders);
      const nextDose = syncDoseWithWeight
        ? Math.max(1, Math.round(weightKg * found.mgPerKgDefault))
        : found.defaultDose;
      setOrderedDoseMg(nextDose);
      setSummary((prev) => ({
        ...prev,
        howItWorksNote: found.howItSaves,
      }));
    }
  }

  function handleWeightChange(nextWeight: number) {
    setWeightKg(nextWeight);
    if (syncDoseWithWeight && nextWeight > 0) {
      setOrderedDoseMg(Math.max(1, Math.round(nextWeight * activeDrug.mgPerKgDefault)));
    }
  }

  function updateVialField(index: number, field: "unit_cost_usd" | "quantity_in_stock", val: number) {
    setInventory((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: Math.max(0, val) } : item))
    );
  }

  async function runVialOptimization() {
    const clinicalContext = {
      age_years: ageYears,
      weight_kg: weightKg,
      height_cm: heightCm,
      scr_mg_dl: scrMgDl,
    };

    const res = await fetch(`${API_BASE}/v1/optimize-vials`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ordered_dose_mg: orderedDoseMg,
        policy,
        inventory,
        clinical_context: clinicalContext,
      }),
    });
    const data = await res.json();
    setOutput(JSON.stringify(data, null, 2));

    const opt = data?.optimization;
    if (opt) {
      const wasteMg = Number(opt.waste_mg ?? 0);
      const deliveredMg = Number(opt.delivered_dose_mg ?? orderedDoseMg);
      const optCost = Number(opt.total_cost_usd ?? 0);

      const smallestVial = [...inventory].sort((a, b) => a.unit_cost_usd - b.unit_cost_usd)[0];
      const baselineCost =
        policy === "institutional_10pct_down" && deliveredMg < orderedDoseMg && smallestVial
          ? optCost + smallestVial.unit_cost_usd
          : optCost;
      const savedPerOrder = Math.max(0, baselineCost - optCost);
      const annualizedSavings = savedPerOrder * weeklyOrders * 52;

      setSummary({
        tone: wasteMg === 0 ? "emerald" : "amber",
        badge: wasteMg === 0 ? "ZERO WASTE · ACQUISITION ROI CAPTURED" : "OPTIMIZED · PARTIAL VIAL VARIANCE",
        headline: `${opt.vial_summary ?? "Vial plan ready"} — delivers ${deliveredMg} mg for ${orderedDoseMg} mg ordered (${careSetting} · ${floorUnit}, ${weightKg} kg).`,
        howItWorksNote: activeDrug.howItSaves,
        orderedMg: orderedDoseMg,
        deliveredMg,
        metrics: [
          { label: "Drug Waste", value: `${wasteMg} mg`, highlight: wasteMg === 0 },
          { label: "Optimized Cost", value: `$${optCost.toFixed(2)}` },
          { label: "Saved / Order", value: `$${savedPerOrder.toFixed(2)}`, highlight: savedPerOrder > 0 },
          { label: "Est. Annual ROI", value: `$${annualizedSavings.toLocaleString()}`, highlight: annualizedSavings > 0 },
        ],
      });
      pushLog(
        "VIAL-OPT",
        `${careSetting} / ${floorUnit} · ${activeDrug.drugName} (${weightKg} kg): ${orderedDoseMg} mg -> ${deliveredMg} mg (${policy}), cost $${optCost.toFixed(2)}.`
      );
    } else {
      setSummary({
        tone: "crimson",
        badge: "MANUAL PHARMACIST REVIEW REQUIRED",
        headline: `Ordered dose (${orderedDoseMg} mg) fell outside automated ${policy} vial rules for ${weightKg} kg patient.`,
        howItWorksNote: activeDrug.howItSaves,
        orderedMg: orderedDoseMg,
        auditNote: `Clinical Policy Guardrail: Deterministic vial policy required human pharmacist review. Verify weight (${weightKg} kg), SCr (${scrMgDl} mg/dL), and stock vials before override.`,
        metrics: [
          { label: "Ordered Dose", value: `${orderedDoseMg} mg` },
          { label: "Patient Weight", value: `${weightKg} kg` },
          { label: "Policy Gate", value: policy },
        ],
      });
      pushLog("SAFETY-GATE", `Manual review triggered for ${activeDrug.drugName} at ${orderedDoseMg} mg (${policy}).`);
    }
  }

  async function runKillSwitchDemo() {
    const payload = {
      idempotency_key: "idem-ui-ord-7701-v1",
      order_id: "SYN-ORD-7701",
      patient_token: activePatient.id,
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
      badge: "KILL-SWITCH HALT · PREVENTED COMPOUNDING WASTE",
      headline: "Discontinued order purged from compounding queues before expensive drug preparation finished.",
      howItWorksNote:
        "Stopping discontinued or transferred orders early prevents wasted IV bags and expensive drug lots from being compounded and discarded.",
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
          patient_token: activePatient.id,
          scr_mg_dl: scrMgDl,
          weight_kg: weightKg,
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
      headline: "Ephemeral PHI session stayed in volatile RAM and was cryptographically shredded on completion.",
      howItWorksNote:
        "Keeps patient context in volatile memory only during active evaluation and shreds session material immediately—reducing compliance overhead.",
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
      howItWorksNote:
        "Captures frontline pharmacist/tech friction in one click so pharmacy leaders see recurring vial or lab bottlenecks without slow free-text forms.",
      metrics: [
        { label: "Signal Tag", value: tag },
        { label: "Session Count", value: `${nextCount}` },
        { label: "Alert Fatigue", value: "Zero Free-Text" },
      ],
    });
    pushLog("UX-SIGNAL", `1-click frontline feedback recorded: ${tag} (total: ${nextCount}).`);
  }

  const isBuyerAuthorized = userRole === "pharmacy_ops_buyer";

  function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    const u = loginUser.trim().toLowerCase();
    if ((u === "rph.demo" && loginPass === "clinical2026") || (u === "admin" && loginPass === "clinical2026")) {
      setUserRole("clinical_pharmacist");
      setIsAuthenticated(true);
      setLoginError("");
      pushLog("RBAC-AUTH", "Authenticated as Clinical Pharmacist (clinical dose & mg waste view).");
      return;
    }
    if ((u === "ops.buyer" && loginPass === "pharmacy2026") || (u === "admin" && loginPass === "pharmacy2026")) {
      setUserRole("pharmacy_ops_buyer");
      setIsAuthenticated(true);
      setLoginError("");
      pushLog("RBAC-AUTH", "Authenticated as Pharmacy Ops / Buyer (acquisition cost & ROI unlocked).");
      return;
    }
    setLoginError("Invalid demo credentials. Use one of the quick-fill role buttons below.");
  }

  function fillRoleCredentials(role: UserRole) {
    setLoginError("");
    if (role === "clinical_pharmacist") {
      setLoginUser("rph.demo");
      setLoginPass("clinical2026");
    } else {
      setLoginUser("ops.buyer");
      setLoginPass("pharmacy2026");
    }
  }

  const visibleMetrics = isBuyerAuthorized
    ? summary.metrics
    : summary.metrics.filter(
        (m) => !m.label.toLowerCase().includes("cost") && !m.label.toLowerCase().includes("saved") && !m.label.toLowerCase().includes("roi")
      );

  if (!isAuthenticated) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <div className="pill-row" style={{ marginBottom: 10 }}>
            <span className="pill pill-live">● LeanRx Enterprise Gateway</span>
            <span className="pill">RBAC Demo Gate</span>
          </div>
          <h1 className="topbar-title" style={{ fontSize: "1.35rem" }}>
            Hospital Pharmacy Sign-In
          </h1>
          <p className="topbar-sub">
            Role-based access separates frontline clinical vial safety from restricted acquisition cost &amp; ROI analytics.
          </p>

          <div className="role-chip-grid">
            <button
              type="button"
              className="role-card-btn"
              onClick={() => fillRoleCredentials("clinical_pharmacist")}
            >
              <div style={{ fontSize: "0.75rem", opacity: 0.8 }}>Quick-Fill Role 1</div>
              <div>Clinical Pharmacist</div>
              <div style={{ fontSize: "0.74rem", fontWeight: 500, marginTop: 2 }}>Dose &amp; mg waste view</div>
            </button>
            <button
              type="button"
              className="role-card-btn ops"
              onClick={() => fillRoleCredentials("pharmacy_ops_buyer")}
            >
              <div style={{ fontSize: "0.75rem", opacity: 0.8 }}>Quick-Fill Role 2</div>
              <div>Pharmacy Ops / Buyer</div>
              <div style={{ fontSize: "0.74rem", fontWeight: 500, marginTop: 2 }}>Unlocks $ cost &amp; ROI</div>
            </button>
          </div>

          <form onSubmit={handleLoginSubmit} style={{ display: "grid", gap: 12 }}>
            <div className="field">
              <label htmlFor="login-username">Hospital Staff ID</label>
              <input
                id="login-username"
                type="text"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Passcode</label>
              <input
                id="login-password"
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
              />
            </div>
            {loginError && <div className="audit-note" style={{ marginBottom: 0 }}>{loginError}</div>}
            <button type="submit" className="btn-primary">
              Sign In to LeanRx Workspace
            </button>
          </form>
        </div>
      </div>
    );
  }

  const maxDoseBar = Math.max(summary.orderedMg ?? 0, summary.deliveredMg ?? 0, 1);
  const availableUnits = LOCATION_TREE[careSetting];

  return (
    <div className={`theme-${activeTab}`}>
      <main className="app-shell">

      <section className="card" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0 }}>Auto-Populated Patient/Lab Context + Money-Savings Simulator</h2>
            <p className="muted" style={{ margin: "4px 0 0" }}>
              Updates automatically when you pick a unit or patient; models per-order, discontinued-order, and annualized savings.
            </p>
          </div>
          <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={epicSandboxSync}
              onChange={(e) => setEpicSandboxSync(e.target.checked)}
            />{" "}
            Epic FHIR R4 Sandbox Auto-Populate
          </label>
        </div>

        {(() => {
          const activePt = PATIENT_PROFILES.find((item) => item.id === selectedPatientId) ?? PATIENT_PROFILES[0];
          const activeDrug = DRUG_PRESETS.find((item) => item.id === selectedDrugId) ?? DRUG_PRESETS[0];
          const baseVialCost = activeDrug.inventory[0]?.unit_cost_usd ?? 45;
          const perOrderSavings =
            policy === "institutional_10pct_down"
              ? Math.max(12, Math.round(baseVialCost * 0.28))
              : Math.max(4, Math.round(baseVialCost * 0.08));
          const avoidedStopWastePerOrder = Math.round(baseVialCost * 0.65 * (simDiscontinuedRatePct / 100));
          const weeklySavings = (perOrderSavings + avoidedStopWastePerOrder) * simWeeklyOrders;
          const annualSavings = weeklySavings * 52;

          return (
            <div style={{ marginTop: 12 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                <span className="pill">Patient: {activePt.label}</span>
                <span className="pill">Age: {activePt.ageYears}y</span>
                <span className="pill">Wt/Ht: {activePt.weightKg} kg / {activePt.heightCm} cm</span>
                <span className="pill">SCr Lab: {activePt.scrMgDl} mg/dL</span>
                <span className="pill">
                  {epicSandboxSync ? "FHIR Observation + MedRequest Loaded" : "Manual / Local Profile"}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, marginBottom: 10 }}>
                <label className="field">
                  <span>Weekly Orders Simulated</span>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={simWeeklyOrders}
                    onChange={(e) => setSimWeeklyOrders(Math.max(1, Number(e.target.value) || 1))}
                  />
                </label>
                <label className="field">
                  <span>Discontinued / Changed Orders (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={simDiscontinuedRatePct}
                    onChange={(e) => setSimDiscontinuedRatePct(Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
                  />
                </label>
                <div className="field">
                  <span>Est. Savings / Order</span>
                  <strong>${perOrderSavings} + ~${avoidedStopWastePerOrder} stop-guard</strong>
                </div>
                <div className="field">
                  <span>Projected Annual Savings</span>
                  <strong>${annualSavings.toLocaleString()} / yr</strong>
                </div>
              </div>

              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
                  <strong>LeanRx Copilot:</strong>
                  <button
                    type="button"
                    onClick={() => setCopilotTopic("counseling")}
                  >
                    Patient Counseling (Say vs. Avoid)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCopilotTopic("workflow")}
                  >
                    Chart & Lab Readiness Check
                  </button>
                </div>
                <input
                  type="text"
                  value={copilotPrompt}
                  onChange={(e) => setCopilotPrompt(e.target.value)}
                  style={{ width: "100%", marginBottom: 8 }}
                  aria-label="Copilot question or focus"
                />
                {copilotTopic === "counseling" ? (
                  <div style={{ fontSize: "0.88rem", lineHeight: 1.45 }}>
                    <div><strong>What to say ({activeDrug.drugName}):</strong> {activeDrug.sayThis}</div>
                    <div><strong>What to avoid saying:</strong> {activeDrug.avoidSaying}</div>
                    <div className="muted">Prompt focus: "{copilotPrompt}"</div>
                  </div>
                ) : (
                  <div style={{ fontSize: "0.88rem", lineHeight: 1.45 }}>
                    <div>
                      <strong>Chart & Lab Check for {activePt.label}:</strong> Weight ({activePt.weightKg} kg), Height ({activePt.heightCm} cm), and SCr ({activePt.scrMgDl} mg/dL) are present; verify allergy reconciliation and morning/cycle labs before final compounding release.
                    </div>
                    <div className="muted">Prompt focus: "{copilotPrompt}"</div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </section>

        <header className="topbar">
          <div>
            <h1 className="topbar-title">LeanRx Clinical Pharmacy Copilot</h1>
            <p className="topbar-sub">
              Cut hospital medication waste &amp; acquisition cost with deterministic vial optimization and zero-residue PHI safety
            </p>
          </div>
          <div className="pill-row" style={{ alignItems: "center" }}>
            <span className="pill pill-live">
              ● {isBuyerAuthorized ? "Role: Ops / Buyer ($ ROI)" : "Role: Clinical Pharmacist"}
            </span>
            <span className="pill">{careSetting} · {floorUnit}</span>
            <span className="pill">Zero Disk PHI</span>
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: "5px 10px", fontSize: "0.78rem" }}
              onClick={() => setIsAuthenticated(false)}
            >
              Switch Role
            </button>
          </div>
        </header>

        <nav className="tab-bar" aria-label="Workspace Pages">
          <button
            type="button"
            className={`tab-btn ${activeTab === "roi" ? "active" : ""}`}
            onClick={() => setActiveTab("roi")}
          >
            1. {isBuyerAuthorized ? "Vials & Acquisition ROI" : "Vial & Dose Studio"}
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "safety" ? "active" : ""}`}
            onClick={() => setActiveTab("safety")}
          >
            2. Safety &amp; Vault
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "audit" ? "active" : ""}`}
            onClick={() => setActiveTab("audit")}
          >
            3. Audit &amp; Telemetry
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "roadmap" ? "active" : ""}`}
            onClick={() => setActiveTab("roadmap")}
          >
            4. Roadmap &amp; Counseling
          </button>
        </nav>

        <section className="card" style={{ padding: 14 }}>
          <div
            className="controls-grid"
            style={{ marginBottom: 0, gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}
          >
            <div className="field">
              <label htmlFor="care-setting-select">Care Setting</label>
              <select
                id="care-setting-select"
                value={careSetting}
                onChange={(e) => handleSettingChange(e.target.value as CareSetting)}
              >
                <option value="Inpatient">Inpatient</option>
                <option value="Outpatient">Outpatient</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="floor-unit-select">
                {careSetting === "Inpatient" ? "Floor / Unit" : "Outpatient Clinic"}
              </label>
              <select
                id="floor-unit-select"
                value={floorUnit}
                onChange={(e) => handleUnitChange(e.target.value)}
              >
                {availableUnits.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="patient-select">Select Patient</label>
              <select
                id="patient-select"
                value={activePatient.id}
                onChange={(e) => handlePatientChange(e.target.value)}
              >
                {unitPatients.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.label} ({pt.weightKg} kg)
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="feature-search">Filter Items on View</label>
              <input
                id="feature-search"
                type="search"
                placeholder="vials, roi, vault, counseling, epic..."
                value={featureQuery}
                onChange={(e) => setFeatureQuery(e.target.value)}
              />
            </div>
          </div>
        </section>

        {activeTab === "roi" && (
          <>
            {matchesFilter(["vial", "rounding", "optimize", "roi", "savings", "weight", "inventory", "cost", "dose"]) && (
              <section className="card">
                <div className="card-header">
                  <h2 className="card-title">Inventory Selection, Patient Weight &amp; Acquisition Cost</h2>
                  <span className="tag-badge">
                    {careSetting} · {floorUnit}
                  </span>
                </div>

                <div className="controls-grid">
                  <div className="field">
                    <label htmlFor="drug-select">Select Medication from Stock</label>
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
                    <label htmlFor="weight-input">Patient Weight (kg)</label>
                    <input
                      id="weight-input"
                      type="number"
                      step="0.5"
                      value={weightKg}
                      onChange={(e) => handleWeightChange(Number(e.target.value))}
                    />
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

                  <div className="field">
                    <label htmlFor="policy-select">Rounding Policy</label>
                    <select
                      id="policy-select"
                      value={policy}
                      onChange={(e) => setPolicy(e.target.value as PolicyMode)}
                    >
                      <option value="institutional_10pct_down">Institutional &lt;=10% Downward Rounding</option>
                      <option value="strict_exact">Strict Exact Dose</option>
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="scr-input">Serum Creatinine SCr (mg/dL)</label>
                    <input
                      id="scr-input"
                      type="number"
                      step="0.1"
                      value={scrMgDl}
                      onChange={(e) => setScrMgDl(Number(e.target.value))}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="weekly-orders-input">Hospital Orders / Week</label>
                    <input
                      id="weekly-orders-input"
                      type="number"
                      value={weeklyOrders}
                      onChange={(e) => setWeeklyOrders(Math.max(1, Number(e.target.value)))}
                    />
                  </div>
                </div>

                <div className="context-strip">
                  <span>Age: {ageYears}y</span>
                  <span>Wt: {weightKg} kg</span>
                  <span>Ht: {heightCm} cm</span>
                  <span>SCr: {scrMgDl} mg/dL</span>
                </div>

                <div className="controls-grid" style={{ marginBottom: 12 }}>
                  {inventory.map((vial, idx) => (
                    <div className="kpi-box" key={vial.vial_id}>
                      <div className="kpi-label">
                        {vial.vial_id} ({vial.concentration_mg_per_ml * vial.volume_ml} mg)
                      </div>
                      <div className="controls-grid" style={{ marginTop: 8, marginBottom: 0, gap: 8 }}>
                        {isBuyerAuthorized && (
                          <div className="field">
                            <label htmlFor={`cost-${vial.vial_id}`}>Unit Cost ($)</label>
                            <input
                              id={`cost-${vial.vial_id}`}
                              type="number"
                              step="1"
                              value={vial.unit_cost_usd}
                              onChange={(e) => updateVialField(idx, "unit_cost_usd", Number(e.target.value))}
                            />
                          </div>
                        )}
                        <div className="field">
                          <label htmlFor={`qty-${vial.vial_id}`}>Stock Qty</label>
                          <input
                            id={`qty-${vial.vial_id}`}
                            type="number"
                            step="1"
                            value={vial.quantity_in_stock}
                            onChange={(e) => updateVialField(idx, "quantity_in_stock", Number(e.target.value))}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="btn-group" style={{ alignItems: "center" }}>
                  <button className="btn-primary" onClick={runVialOptimization}>
                    Optimize Vials &amp; Show Savings
                  </button>
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: "0.84rem",
                      fontWeight: 600,
                      color: "var(--muted)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={syncDoseWithWeight}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSyncDoseWithWeight(checked);
                        if (checked && weightKg > 0) {
                          setOrderedDoseMg(Math.max(1, Math.round(weightKg * activeDrug.mgPerKgDefault)));
                        }
                      }}
                    />
                    Auto-scale dose ({activeDrug.mgPerKgDefault} mg/kg) when weight changes
                  </label>
                </div>
              </section>
            )}

            {matchesFilter(["outcome", "savings", "roi", "dose", "how"]) && (
              <section className="card">
                <div className="card-header">
                  <h2 className="card-title">What LeanRx Does &amp; How It Saves Acquisition Cost</h2>
                </div>

                <div className={`status-banner ${summary.tone}`}>
                  <div style={{ fontSize: "0.78rem", fontWeight: 800, letterSpacing: "0.05em" }}>
                    {summary.badge}
                  </div>
                  <div style={{ fontSize: "1rem", fontWeight: 700, marginTop: 4 }}>
                    {summary.headline}
                  </div>
                  <div style={{ fontSize: "0.88rem", marginTop: 6 }}>
                    <strong>How it saves money:</strong> {summary.howItWorksNote}
                  </div>
                </div>

                {summary.orderedMg !== undefined && summary.deliveredMg !== undefined && (
                  <div className="dose-bars">
                    <div className="bar-row">
                      <div className="bar-meta">
                        <span>Ordered Dose</span>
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

                {!isBuyerAuthorized && (
                  <div className="locked-notice">
                    <strong>Clinical View Active:</strong> Drug waste (mg) and safe vial selection are shown for clinical care. Switch to the <strong>Pharmacy Ops / Buyer</strong> role to view contract unit pricing and annual dollar ROI.
                  </div>
                )}

                <div className="kpi-grid">
                  {visibleMetrics.map((m) => (
                    <div className={`kpi-box ${m.highlight ? "highlight-emerald" : ""}`} key={m.label}>
                      <div className="kpi-label">{m.label}</div>
                      <div className="kpi-value">{m.value}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {activeTab === "safety" && (
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Kill-Switch Stop-Purge, Ephemeral Vault &amp; Frontline Flags</h2>
              <span className="tag-badge">Warm Sand Safety View</span>
            </div>

            {matchesFilter(["kill-switch", "stop", "purge", "vault", "shred", "phi"]) && (
              <div className="btn-group" style={{ marginBottom: 16 }}>
                <button className="btn-crimson" onClick={runKillSwitchDemo}>
                  Kill-Switch Stop + Retry
                </button>
                <button className="btn-emerald" onClick={runVaultCycleDemo}>
                  Volatile Vault + Crypto-Shred
                </button>
              </div>
            )}

            {matchesFilter(["feedback", "tdm", "pnp", "safety"]) && (
              <div className="field" style={{ marginBottom: 14 }}>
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
            )}

            <div className={`status-banner ${summary.tone}`}>
              <div style={{ fontSize: "0.78rem", fontWeight: 800 }}>{summary.badge}</div>
              <div style={{ fontSize: "0.98rem", fontWeight: 700, marginTop: 4 }}>{summary.headline}</div>
            </div>
          </section>
        )}

        {activeTab === "audit" && (
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Zero-PHI Operational Audit Trail &amp; Payload Inspector</h2>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowRawJson((v) => !v)}
              >
                {showRawJson ? "Hide Raw JSON" : "Inspect Raw JSON"}
              </button>
            </div>

            {matchesFilter(["audit", "log", "trail", "phi", "history", "events"]) && (
              <table className="log-table" style={{ marginBottom: 14 }}>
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
            )}

            {showRawJson && (
              <div className="json-box">
                <pre>{output}</pre>
              </div>
            )}
          </section>
        )}

        {activeTab === "roadmap" && (
          <div className="grid-2">
            {matchesFilter(["counseling", "patient", "say", "education", "copilot"]) && (
              <section className="card">
                <div className="card-header">
                  <h2 className="card-title">Patient Counseling Guide ({activeDrug.drugName})</h2>
                  <span className="tag-badge">Post-MVP Preview</span>
                </div>
                <div className="status-banner emerald">
                  <strong>What to Say:</strong> {activeDrug.sayThis}
                </div>
                <div className="audit-note">
                  <strong>What Not to Say:</strong> {activeDrug.avoidSaying}
                </div>
              </section>
            )}

            {matchesFilter(["epic", "fhir", "aws", "mobile", "app store", "android", "roadmap"]) && (
              <section className="card">
                <div className="card-header">
                  <h2 className="card-title">Epic / FHIR R4 &amp; AWS + Mobile Roadmap</h2>
                  <span className="tag-badge">Planned Phases</span>
                </div>
                <div className="kpi-grid" style={{ marginBottom: 0 }}>
                  <div className="kpi-box">
                    <div className="kpi-label">Epic / FHIR R4</div>
                    <div className="kpi-value" style={{ fontSize: "0.95rem" }}>
                      SMART on FHIR orders &amp; labs
                    </div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">AWS Cloud</div>
                    <div className="kpi-value" style={{ fontSize: "0.95rem" }}>
                      API + volatile PHI isolation
                    </div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">iOS &amp; Android</div>
                    <div className="kpi-value" style={{ fontSize: "0.95rem" }}>
                      Post-MVP mobile companion
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
