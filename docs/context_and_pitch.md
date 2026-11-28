# Master Project Context & Interview Handoff: LeanRx & Bioinformatics (Dec 7, 2026 Hiring Event)

## 1. Profile, Coaching Rules & Workflow Constraints
- **Candidate:** Graduating BAT in Software Development + Associate Degree in Cloud Computing + 10+ years Inpatient, Outpatient & Oncology Pharmacy Technician experience.
- **Target Date:** December 7, 2026 Hiring Event (10 days remaining — showcase working MVP + defend technical & business architecture).
- **Coaching Protocol:**
  - Keep **App 1 (LeanRx)** and **App 2 (Bioinformatics)** strictly separated in all discussions.
  - Guide **one command / one file / one step at a time** using **What, Where, How** clues and a short **"Why"** behind every decision.
  - **Privacy & Environment Safety:** Never commit real patient/staff/hospital names to GitHub; never use work computers/networks for personal accounts; build with `$0` AWS / free-tier tools.

---

## 2. [APP 1 — ACTIVE BUILD] LeanRx: Clinical Pharmacy Waste & Cost Optimization System
- **Problem & Value Proposition:** Vendor-agnostic SMART on FHIR microservice sitting beside legacy EHRs (Epic) and IV workflow systems (**MedKeeper, Baxter DoseEdge, BD Cato, Omnicell IVX, Epic IV Prep**) to eliminate preventable medication waste and verification bottlenecks without causing alert fatigue.
- **360-Degree Clinical Discovery (4 Frontline & Management Interviews):**
  1. **Clinical Pharmacy Manager:** Validated that Epic's vial/syringe sizing is *"not perfect"* and noted managers sit away from daily bench operations—justifying LeanRx's **1-click frontline feedback loop**.
  2. **Inpatient & Central Pharmacists:**
     - **Stock-Out & NICU/Peds Vial Optimizer:** Automates **10–15 min/order** manual concentration/vial math (e.g., peds ceftriaxone/ampicillin or stock-outs) using **Bounded Knapsack Dynamic Programming** + **Strategy Pattern** lab rules (`SCr/CrCl`, `ANC`, `QTc`, `CBC`, glucose trends).
     - **IV Compounding & Carousel Auto-Purge Bridge:** Real-time push stop-alert & automated queue purge to **MedKeeper / compounding software / dispensing carousels** when a patient transfers or order cancels *after* label printing (**Observer pattern** + **idempotency keys** + **Adapter pattern**).
     - **Multi-Dose Vial/Pen Reconciliation:** Tracks `Dispensed_Volume - Sum(MAR_Administered)` (e.g., blocking redispense when only 13 of 300 insulin FlexPen units were given).
     - **Pre-Verification Chart Readiness Gate & Duplicate Detection:** Flags missing chart weight/height/allergies/labs upfront, catches **25–30%** duplicate physician orders (`O(1)` RxNorm **Hash Map** + **Interval Tree**), handles failed Surescripts lookups gracefully, and uses **progressive-disclosure safety badges** to avoid alert fatigue.
     - **Opt-In TDM Lab Watchlists:** Pharmacist 1-click subscriptions for specific lab results (e.g., vancomycin trough/peak/random—even when normal or high).
  3. **Oncology Clinical Specialist (~40 patients/day, ~200/week without Epic Beacon):**
     - **Multi-Day Regimen Encounter Cloner:** *"Profile once, propagate across all scheduled cycle encounters"* with a **Day-Of Lab Release Gate** (`CBC`, `CMP`, `UA`) before releasing compounding to **MedKeeper**.
     - **Configurable 10% Institutional Dose-Rounding Engine:** Applies `<= 10%` downward rounding to nearest stock vial across infusion meds to capture drug acquisition savings.
- **Tech Stack, Security & Observability:**
  - **Stack:** Python (`FastAPI` microservices) + `cryptography` + `React/TypeScript` side-panel + `Prometheus` (`/metrics` latency & security counters, zero PHI) & `Grafana`.
  - **Production Cloud (AWS HIPAA BAA):** **AWS Nitro Enclaves / ECS Fargate** (volatile RAM only), **AWS KMS** per-session crypto-shredding, **AWS QLDB / S3 Object Lock (WORM)** immutable audit logs, **AWS Bedrock** inside private VPC.
  - **Zero-Residue Ephemeral PHI & Dual Isolated Agents:** Mutable `bytearray` + `Fernet` + `ctypes.memset` wipe on exit; SHA-256 hash-chained zero-PHI audit trail (*Who, What, When*); isolated UX Copilot + 1-click frontline feedback (`HDBSCAN` clustering) vs. Stealth Honeypot Security Watchdog (**Trie/Bloom Filter** + **Deception Proxy**).

---

## 3. [APP 2 — QUEUED AFTER APP 1] Multi-Domain Bioinformatics, In-Silico Simulation & Precision Discovery
- **Problem & 5 Target Verticals:** Workflow integration & predictive modeling platform solving:
  1. **Pharma R&D:** 90% clinical trial failure ("Valley of Death"), target ID & off-target toxicity, R&D data silos, slow genetic trial recruitment.
  2. **Precision Medicine:** Multi-omics integration (`DNA`, `RNA`, `Proteins`, `EHR`), Variants of Uncertain Significance (`VUS`), lack of non-European genomic diversity.
  3. **Oncology:** Tumor heterogeneity (resistant 5% sub-clones), dynamic drug resistance, predicting CAR-T / checkpoint inhibitor response.
  4. **Infectious Diseases:** Antimicrobial resistance (`AMR`), antibiotic R&D economics, slow cultures vs. rapid point-of-care diagnostics.
  5. **AgTech:** Polygenic crop traits, CRISPR genotype-to-phenotype gap in outdoor environments, GMO/gene-edit off-target compliance.
- **3 Core Modules & Stack:** Data Harmonization (**Pipes & Filters**), *In-Silico* Molecular/CRISPR Off-Target Simulation (**Strategy**), Literature & Clinical Trial Matching (`pgvector` RAG). Stack: Python (`FastAPI`, `Celery/Ray`, `BioPython`, `RDKit`, `PyTorch`) + `Rust` (`PyO3`) + `PostgreSQL/pgvector` + `Neo4j` + `WebGL` (`Mol*`/`IGV.js`). DSA: **FM-Index/BWT**, **Graph Traversal**, **MinHash**, **GMM/HDBSCAN**.

---

#### 4. Current Build Status & Next Action (Updated Handoff)
* **Completed & Pushed to `main` (`Amakoeama/leanrx-fhir-optimizer`):**
  1. **Repo & Docs:** Folder structure (`services/{gateway,vial_optimizer,kill_switch_listener,ephemeral_vault,feedback_copilot}`, `synthetic_data/`, `docs/`, `frontend/`, `monitoring/`), `.gitignore`, `requirements.txt` (installed in `.venv`), and `docs/context_and_pitch.md`.
  2. **`services/ephemeral_vault/vault.py`:** `_wipe_buffer` (`bytearray` + `ctypes.memset` RAM zeroing), `EphemeralPhiVault` (per-session `Fernet` crypto-shredding + SHA-256 hash-chained zero-PHI audit trail), synthetic test verified & pushed.
  3. **`services/vial_optimizer/optimizer.py` (commit `7156b51`):** `VialStock`, `RoundingPolicyStrategy` (`StrictExactDoseStrategy` & `InstitutionalTenPercentDownStrategy`), `VialOptimizationResult`, and `VialOptimizer` (Bounded Knapsack DP solver with clinical context), synthetic test verified & pushed.
  4. **`services/kill_switch_listener/purge_bridge.py` (commit `ac8fa2d`):** `KillSwitchTrigger`, `OrderStopEvent`, `PurgeDispatchResult`, `BaseCompoundingAdapter`, `CompoundingSystemAdapter` (MedKeeper/DoseEdge/BD Cato/Omnicell IVX), and `KillSwitchDispatcher` (Observer + `idempotency_key` deduplication), synthetic test verified & pushed.
  5. **`services/gateway/app.py` (commit `98ddd25`):** FastAPI gateway exposing `/metrics` (zero-PHI Prometheus counters/histograms), `/internal-debug/vault-keys` (stealth honeypot), `/v1/optimize-vials`, `/v1/kill-switch/stop`, `/v1/vault/session`, and `/v1/vault/session/{session_id}/shred`, smoke-tested & pushed.
* **Exact Stopping Point:**
  * **`services/feedback_copilot/copilot.py` — Piece 1 saved locally (uncommitted):** Saved `FrontlineFeedbackItem` and `FeedbackClusterEngine` (lines 1–38), stopping right after `return clusters` at the end of `FeedbackClusterEngine.cluster_feedback`.
* **Very Next Step:**
  * Append **Piece 2** to `services/feedback_copilot/copilot.py` (clinical workflow helpers for multi-dose pen reconciliation, pre-verification chart readiness & duplicate detection, TDM lab watchlists, and oncology regimen encounter cloning), followed by **Piece 3** (synthetic test + commit/push `services/feedback_copilot/copilot.py`), then build the React demo UI (`frontend/`) and wire `monitoring/` + `README.md` / `docs/architecture.md`[cite: 1].
---

## 5. Detailed Clinical Requirements & Edge Cases (Verbatim Engineering Specs)
- **FR-1 (Stock-Out & NICU/Peds Vial Rounding Optimizer):**
  - Epic auto-selects formulary vials for routine orders (e.g., Fosphenytoin `150 mg PE` -> `3 mL` from `2 mL` vials; `1,150 mg PE` -> `23 mL` from `10 mL` vials), but fails during **stock-outs** or **NICU/Peds non-batched concentrations** (e.g., peds ceftriaxone, IM ampicillin), costing **10–15 min/order** of manual recalculation.
  - Must display patient **Age, Weight, Height, and Renal Function (`SCr`/`CrCl`)** right next to the rounding recommendation so pharmacists trust it immediately.
- **FR-2 (IV Compounding & Dispensing Carousel Auto-Purge Bridge):**
  - Once an IV label is printed, Epic does **not** alert the IV room on patient transfer or order discontinuation until bag scan. Similarly, discontinued orders fail to auto-purge from **automated dispensing carousels** and **MedKeeper / DoseEdge / BD Cato / Omnicell IVX** queues.
  - LeanRx pushes an instant stop-alert and sends an auto-purge command via a vendor-agnostic `BaseCompoundingAdapter`.
- **FR-3 (Multi-Dose Vial/Pen Mass Reconciliation):**
  - Multi-dose items (e.g., `insulin aspart NovoLOG FlexPen 100 unit/mL`, 300 units total) are frequently lost on med-surg floors and re-requested after only `13 units` (`7 + 3 + 3`) were administered. LeanRx blocks premature redispense when `Dispensed_Units - MAR_Administered_Units > Threshold`.
- **FR-4 (Pre-Verification Chart Readiness Gate, Duplicate Detection & External Fallback):**
  - Flags missing chart prerequisites (**Weight, Height, Allergies, Baseline Labs**) before verification begins; aggregates **H&P, Admissions Med List, IV line access, Vitals (`BP/HR`)** onto one screen.
  - Catches **25–30%** duplicate physician orders (`O(1)` RxNorm Hash Map + Interval Tree) and caches historical med lists when **Surescripts** fails (`NPI Not Found`).
- **FR-5 (Zero-Fatigue Progressive Safety Flags & Opt-In TDM Lab Watchlists):**
  - Compact visual risk badge with click-to-expand monograph/labs (`CBC`, `CMP`, `UA`, `QTc`, `ANC`, glucose trends) to prevent alert fatigue.
  - **1-Click TDM Lab Subscriptions:** Alerts pharmacists the moment a specific ordered lab results—such as **Vancomycin trough, peak, or random levels**—even when normal or high (not just critically low).
- **FR-6 (Oncology Multi-Day Encounter Cloner & 10% Policy Rounding):**
  - For outpatient oncology clinics (~40 patients/day, ~200/week) without Epic Beacon: **Profile a multi-day chemo regimen once** and propagate across all daily encounters (`Day 1..N`), holding **MedKeeper** compounding release until morning-of `CBC`/`CMP`/`UA` pass.
  - Applies configurable **<= 10% institutional downward dose-rounding** to nearest stock vial across infusion meds.
