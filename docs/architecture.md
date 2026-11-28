# LeanRx Clinical Pharmacy Architecture

## Overview
LeanRx is a vendor-agnostic clinical pharmacy side-panel and FHIR/compounding integration stack using synthetic-only demonstration data.

## Core Services (`services/`)
* `gateway/app.py`: FastAPI gateway exposing `/v1/optimize-vials`, `/v1/kill-switch/stop`, `/v1/vault/session`, `/v1/vault/session/{session_id}/shred`, `/metrics`, and `/internal-debug/vault-keys`.
* `vial_optimizer/optimizer.py`: Evaluates exact vs. institutional downward vial rounding policies against stock and clinical context.
* `kill_switch_listener/purge_bridge.py`: Dispatches idempotent stop/purge events across compounding system adapters (`MedKeeper`, `DoseEdge`).
* `ephemeral_vault/vault.py`: Manages volatile-RAM session state and explicit cryptographic shredding without disk PHI persistence.
* `feedback_copilot/copilot.py`: Supports low-friction frontline pharmacist feedback routing.

## Frontend (`frontend/`)
* React + TypeScript + Vite SMART on FHIR side-panel (`src/App.tsx`, `src/main.tsx`) targeting `http://localhost:8000` during local walkthroughs.
