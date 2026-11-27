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

## 4. Current Build Status & Next Action
- **Completed:** GitHub repo `Amakoeama/leanrx-fhir-optimizer` initialized, pushed, and 360-degree pharmacist discovery requirements locked in.
- **Active Step:** Write and run `services/ephemeral_vault/vault.py` (Piece 1: `_wipe_buffer` -> Piece 2: `EphemeralPhiVault` -> Piece 3: Test & Push).
