# CONTEXT — The Last Good Part (v3, Build 2036 · Frontier 04)

> Cursor: read this file before every prompt. It is the single source of truth for product, rules, design, architecture and the models. Prompts in `PROMPTS.md` refer to sections here by number.

---

## 1. Product

When a component fails inspection with customer shipments about to leave, a quality team must decide which batches are exposed, what to hold, and what to check next. **The Last Good Part** is an **autonomous quality-containment system** that looks and feels like a polished real-time strategy game:

- a live **3D isometric factory floor** (the "map") where exposure spreads as glowing paths and pallets change colour (red = hold, amber = undecided, blue = clear);
- a team of **AI agents** ("units") that investigate: run tests, read gauge photos, ask supervisors on WhatsApp in Hindi, draft customer notices;
- a **mission clock** — the truck's departure time;
- **autonomy levels L1→L4** (L1 advise · L2 investigate · L3 predict · L4 supply-chain mesh, the 2036 vision).

One-line pitch: **Contain the defect. Ship the rest.**

## 2. Non-negotiable honesty rules

1. **Never fabricate results.** Every number shown comes from (a) the seeded plant simulator, (b) a model running on simulator data, or (c) JSON produced by the offline notebooks on **real public datasets**. If a value doesn't exist yet, render a visible placeholder such as `[from benchmark run]`.
2. Everything derived from the simulator shows a **"Simulated plant · demo scenario"** badge.
3. Costs, thresholds and reliabilities are **editable assumptions** on `/settings`, labelled as such.
4. Names are invented placeholders (OEM-A…E, SL-2291, T-14). Never real companies or people.
5. A notebook that can't load its real dataset must **stop with an error** — never substitute synthetic data under a real dataset's name.
6. The design files contain demo numbers. **Do not hard-code them**; compute everything.

## 3. Design reference (`/design`)

Eight HTML artboards exported from a design canvas. They use inline styles and a template syntax (`{{ hole }}`, `<sc-for>`, `<sc-if>`, a `class Component extends DCLogic` script) and reference a canvas-only `support.js`, so they don't render standalone. **Treat them as pixel specs**: port layout, spacing, colours, type and copy faithfully into React + Tailwind; port logic from their `<script>` into typed code.

| File | Route |
|---|---|
| `Landing.dc.html` | `/` |
| `Floor.dc.html` | `/mission/[id]` — hero: 3D floor, copilot, next actions, changepoint chart, model panel, replay |
| `Agents.dc.html` | `/mission/[id]/agents` — units, handoff feed, autonomy switch, approval gate |
| `EarlyWarning.dc.html` | `/plant/early-warning` — live machine streams, drift alert, forecast cone, pre-emptive holds |
| `RiskMap.dc.html` | `/mission/[id]/risk` — GNN heatmap over the floor, Bayes vs GNN, disagreement callout, model card |
| `RootCause.dc.html` | `/mission/[id]/root-cause` — causal graph, effects, fixes, 3-move investigation plan |
| `SupplyChain.dc.html` | `/mesh` — 5-company mesh, signed evidence, privacy split, federated learning, OEM vehicle list |
| `PhoneInspect.dc.html` | WhatsApp flow reference (phone-camera inspection message wording) |

Pages without a design file (`/benchmark`, `/validation`, `/settings`) must look like siblings of `Floor.dc.html`: same header, panels, section labels and chips.

**Tokens**
- Fonts: IBM Plex Sans (UI), IBM Plex Mono (IDs, numbers, section labels), Noto Sans Devanagari (Hindi) via `next/font/google`.
- White background `#FFFFFF`; panel `#F7F8F6`; border `#E3E5E0`; ink `#16181D`; muted `#5B616B`; panel radius 14px.
- Accent orange `#E8590C` (text `#B4470A`, tint `#FFF4EC`).
- Hold `#D92D20` / tint `#FDE3E0` / text `#B42318`. Undecided `#D98E04` / `#FFF1D1` / `#8A5A00`. Clear `#1D6FD1` / `#DCEBFB` / `#1D5FA0`. OK green text `#1E6B3E` on `#E7F4EC`.
- Status thresholds (configurable): `p ≥ 0.5` Hold · `0.15 ≤ p < 0.5` Undecided · `p < 0.15` Clear.
- Section labels: 13px, 600, uppercase, letter-spacing .04em, muted. Mono tags: 11px on `#F1F2EE`.
- Accessibility: real `<button>`/`<a>`, ≥44px targets, `aria-label` on icon buttons, colour always paired with a text label, 4.5:1 contrast.

## 4. Tech stack (Vercel)

- Next.js 15 App Router, TypeScript strict, Tailwind, pnpm, Zustand, zod, Vitest, Playwright.
- 3D: `three`, `@react-three/fiber`, `@react-three/drei` (OrthographicCamera, MapControls, Outlines/Edges, Instances), postprocessing optional.
- Models at runtime: **pure TypeScript** in `/lib` (simulator, Bayes, BOCPD, forecast, VOI, planner, FedAvg, signatures) + **onnxruntime-web** for the GNN. No Python at runtime.
- LLM/vision: Google Gemini via `@google/genai`, model from `GEMINI_MODEL`; all JSON validated with zod.
- Messaging: Twilio WhatsApp (sandbox) + webhook route.
- State: Upstash Redis (Vercel Marketplace) with in-memory fallback.
- Crypto: Ed25519 via `@noble/ed25519` for signed evidence.
- Offline: Python 3.11 in `/ml` (PyTorch Geometric, causal-learn/DoWhy, anomalib, pandas, scipy) — exports JSON/ONNX into `/public/models` and `/public/validation`.

## 5. Architecture

```
/app            routes (section 3) + /benchmark /validation /settings + /api/*
/components     floor3d/ charts/ panels/ agents/ ui/
/lib
  sim/          seeded plant + fault injection + records + gauge streams + multi-company mesh
  lineage/      graph types and queries
  infer/        Bayesian attribution (§7)
  changepoint/  BOCPD (§8)
  forecast/     drift forecast + anomaly scores (§8)
  voi/          one-step ranking (§9)
  planner/      3-move expectimax planner (§9)
  agents/       orchestrator + 5 agents + autonomy policy (§10)
  gnn/          onnx loader + feature builder (§11)
  causal/       loader for exported causal graph + effects (§12)
  mesh/         companies, signed packets, FedAvg (§13)
  debt/         counterfactual traceability debt
  bench/        policies, metrics, calibration
  store/        redis + memory adapters
/ml             Python: export → train → evaluate → write artefacts
/public/models  gnn.onnx, causal.json, toolwear.json
/public/validation  *.json from real-data notebooks and benchmark
/design         reference artboards
```

## 6. Domain model

```ts
type ID = string;
interface Company { id: ID; tier: 'T3'|'T2'|'T1'|'OEM'|'FIELD'; name: string; publicKey: string }
interface MaterialLot { id: ID; supplierId: ID; receivedAt: string; hardness?: number }
interface Machine { id: ID; line: 'L1'|'L2'; lastPmAt: string; pos: [number, number] }
interface ToolChange { toolId: ID; machineId: ID; at: string }
interface Run { id: ID; machineId: ID; toolId: ID; lotId: ID; shift: 'A'|'B'|'C'; start: string; end: string }
interface Batch { id: ID; runId: ID; qty: number; producedAt: string }
interface Rework { id: ID; qty: number; parentBatchId: ID|null; parentCandidates?: {batchId: ID; weight: number}[] }
interface Pallet { id: ID; contents: {sourceId: ID; qty: number}[]; packedAt: string; packingListMissing?: boolean; pos: [number, number] }
interface Order { id: ID; customer: string; palletIds: ID[]; qty: number; dispatchAt: string }
interface Vehicle { vin: ID; orderIds: ID[]; builtAt: string }
interface GaugeReading { machineId: ID; t: string; deviationMm: number }
interface Evidence { id: ID; t: string; kind: 'inspection'|'test'|'answer'|'record'|'photo'|'packet'; payload: unknown; sourceAgent: AgentId; signature?: string }
interface Link { from: ID; to: ID; confidence: number; sourceRecordId: ID; status: 'confirmed'|'uncertain'|'missing' }
type AgentId = 'investigator'|'evidence'|'shopfloor'|'customer'|'learning';
```
Lineage DAG: Lot → Run(machine, tool, shift) → Batch → (Rework) → Pallet → Order → Vehicle. Uncertain links are **latent variables**.

## 7. Bayesian attribution (`/lib/infer`)

- Hypotheses `h ∈ {toolWear(T), material(Lot), machine(M), none}`; drift start `τ` for tool/machine (5-min bins); latents `z` for each uncertain link (prior = normalised extraction confidence).
- Priors: tool wear from a Weibull hazard (params from `/public/models/toolwear.json` if present, else Settings); others configurable.
- Unit defect prob: `q_u = θ` if `u ∈ affected(h,τ)` else `ε`.
- Test on unit `u` with sensitivity `s`, specificity `c`: `P(fail|·) = s·q_u + (1−c)(1−q_u)`.
- Human answer about `z` with reliability `r`: `P(k|z) = r` if `k=z` else `(1−r)/(K−1)`.
- Photo reading (vision model) = a test whose `s, c` come from `/public/validation/vision.json` if present, else Settings (labelled assumed).
- Posterior by exact enumeration, log-sum-exp normalisation.
- Order exposure `p_o = Σ P(h,τ,z|E)·[1 − Π_u (1−q_u)^{n_u}]`.
- Explanation trace per order: prior → after each evidence item → now.

## 8. Time series (`/lib/changepoint`, `/lib/forecast`)

- **BOCPD** (Adams & MacKay 2007), Normal-Gamma prior, constant hazard → posterior over drift start, MAP, 90% interval → feeds `P(τ)`.
- **Anomaly score** per stream in [0,1]: run-length posterior mass on short runs + standardized residual; thresholds Watch/Drift configurable.
- **Forecast** after a detected changepoint: Bayesian linear trend (conjugate) on post-change data → predictive mean and 90% band; time-to-USL distribution. Drives the Early-warning alert and pre-emptive holds (pallets packed from the drifting machine after the drift start).

## 9. Deciding what to do next

- Loss: `L(E) = Σ_o min(holdCost_o, p_o · E[defective in o] · C_escape)` (+ truck-miss penalty). Costs from Settings.
- **One-step VOI**: `VOI_a = L(E) − Σ_y P(y|E)·L(E∪y)`; rank by `VOI_a / duration_a`; zero value for orders whose dispatch comes before the action ends.
- **Planner**: depth-3 expectimax over actions × outcomes (prune to top-5 actions per node by one-step VOI), objective = expected loss + time cost; return the policy tree (rendered on Root cause) and the expected time to decide all orders.
- Candidate actions: TEST retained samples that split top hypotheses; FETCH each uncertain/missing record; ASK a person for any latent a human would know; PHOTO (request a gauge photo).

## 10. Agents (`/lib/agents`)

Agents are **deterministic TypeScript state machines**; the LLM only writes the human-readable messages and parses free-text replies. Never let the LLM change probabilities.
- **Investigator**: owns the mission; calls `infer`, `planner`; assigns tasks.
- **Evidence**: executes TEST and PHOTO tasks; reads gauge photos via Gemini vision (structured JSON: reading, unit, confidence, surface notes).
- **Shop-floor**: ASK tasks over WhatsApp; parses replies/voice notes.
- **Customer**: drafts release/hold notices and 8D D3 from the evidence log only, every claim linked.
- **Learning**: on closure, updates plant priors and triggers a FedAvg round (§13).
- Orchestrator emits a typed event stream (`AgentEvent {t, from, to?, kind, text, refs}`) → handoff feed.
- **Autonomy policy**: L1 suggest only; L2 agents execute tasks, humans approve every release; L3 also auto-pre-holds from Early warning and auto-releases orders with `p < autoReleaseThreshold`, logging for review; L4 also sends/receives signed packets across companies.

## 11. GNN risk map (`/ml/gnn`, `/lib/gnn`)

- `pnpm sim:export --n 5000` writes simulator incidents as heterogeneous graphs + ground-truth labels to `/ml/data/sim_graphs/`.
- Train a heterogeneous graph attention network (PyTorch Geometric) predicting per-node defect contamination; evaluate AUROC, Brier, calibration on held-out incidents → `/public/validation/gnn.json`; export to ONNX → `/public/models/gnn.onnx`.
- Browser: onnxruntime-web runs the model on the live mission graph; heat halos on the 3D floor; Bayes-vs-GNN table; if `|p_bayes − p_gnn| > 0.2` raise a **disagreement** event that the Investigator uses to re-prioritise.
- State clearly: trained only on simulator data.

## 12. Causal root cause (`/ml/causal`, `/lib/causal`)

- Simulator generates process variables per run (tool hours, coolant concentration, lot hardness, spindle temperature, handover timing, bore deviation) from a known causal structure.
- Run PC / GES (causal-learn) to recover the graph; estimate effects with DoWhy (backdoor adjustment); compare recovered vs true graph (SHD) → `/public/models/causal.json` + `/public/validation/causal.json`.
- UI renders the graph (edge width = effect size; dashed = ruled out by current evidence) and ranks "what would fix it" by interventional effect.

## 13. Supply-chain mesh (`/lib/mesh`)

- Simulate 5 companies (T3 steel, T2 forging, T1 you, OEM, field vehicles), each with its own Ed25519 keypair and its own private data.
- **Signed exposure packet**: `{lot, finding, exposure, modelVersion, issuedBy, issuedAt}` signed with the issuer's key; receivers verify before acting. Show verify status in UI. These signatures are real.
- Only packets cross company boundaries — never raw process data.
- **Federated priors**: 4 simulated plants each fit Beta priors on local failure counts; FedAvg the parameters; compare held-out log-likelihood vs single-plant priors → `/public/validation/federated.json`.
- OEM maps affected orders → vehicles (VINs masked).

## 14. Real-data validation (`/ml/validation`, notebooks)

| Notebook | Real dataset | Output |
|---|---|---|
| `01_changepoint.ipynb` | Bosch Production Line Performance (Kaggle) and/or SECOM (UCI) | `changepoint_real.json` (lead time, false alarms) |
| `02_toolwear.ipynb` | PHM Society 2010 CNC milling or Univ. Michigan CNC mill tool wear (Kaggle) | `toolwear.json` (Weibull k, λ, CI) |
| `03_extraction.ipynb` | FUNSD (scanned forms) | `extraction.json` (field F1, confidence calibration) |
| `04_surface.ipynb` | MVTec AD (non-commercial licence) via anomalib PatchCore | `surface.json` (AUROC per class) |
| `05_vision_gauge.ipynb` | your own photographed gauge readings (label by hand; state sample size) | `vision.json` (accuracy, s, c) |

`/validation` renders these files or shows "Not yet run".

## 15. Environment

```
GEMINI_API_KEY= GEMINI_MODEL=
UPSTASH_REDIS_REST_URL= UPSTASH_REDIS_REST_TOKEN=
TWILIO_ACCOUNT_SID= TWILIO_AUTH_TOKEN= TWILIO_WHATSAPP_FROM=whatsapp:+14155238886 SUPERVISOR_WHATSAPP_TO=whatsapp:+91XXXXXXXXXX
PUBLIC_BASE_URL=
```
Everything degrades gracefully: no Gemini → copilot/vision disabled with a note; no Twilio → "Simulate reply" buttons; no Redis → memory store; no `gnn.onnx` → risk map shows "Model not trained yet".
