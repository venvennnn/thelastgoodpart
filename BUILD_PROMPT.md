# Build prompt — The Last Good Part (Build 2036 · Frontier 04)

> Paste everything below into Cursor (Agent mode). Put the two design files (`Landing.dc.html`, `Floor.dc.html`) in `/design` first and keep this file in the repo root as `BUILD_PROMPT.md` so the agent can re-read it between phases.

---

## 0. Your role and how to work

You are a senior full-stack engineer and applied ML engineer building a hackathon prototype that must look polished, work end to end, and survive questions from manufacturing-quality judges.

Work in the **phases in section 12, in order**. At the end of each phase: run `pnpm build`, `pnpm test`, fix every error, then stop and summarise what changed and what's next. Don't start the next phase until the current one builds cleanly.

**Non-negotiable honesty rules (apply everywhere):**
1. **Never fabricate results.** Every number in the UI comes from (a) the seeded plant simulator, (b) the inference engine running on simulator data, or (c) a JSON file produced by the offline notebooks on real public datasets. If a value doesn't exist yet, render a visible placeholder like `[from benchmark run]` — never a made-up figure.
2. Anything from the simulator carries a visible **"Simulated plant · demo scenario"** badge.
3. Cost parameters (holding cost, escape cost) are **user-editable assumptions** on a Settings page, labelled "demo assumptions", not presented as industry facts.
4. OEM names, lot IDs, people's names are invented placeholders (OEM-A … OEM-E). Never use real company names.

---

## 1. Product in one paragraph

When a component fails inspection with customer shipments minutes from dispatch, quality teams must decide which batches are exposed, which orders to hold, and what to inspect next. **The Last Good Part** turns fragmented factory records into a live production lineage graph, scores every waiting order's probability of containing a defect with Bayesian fault attribution, detects *when* the process drifted (changepoint detection), and ranks the next best action — **test** a retained sample, **fetch** a missing record, or **ask** a supervisor on WhatsApp — by expected cost saved per minute before the truck leaves. Every result updates every score. At closure it drafts the 8D D3 containment section and reports "traceability debt": which missing records cost the most quarantine time.

---

## 2. Design reference (visual source of truth)

`/design` contains two HTML artboards exported from the design canvas. They use inline styles and a small templating syntax (`{{ hole }}`, `<sc-for>`, `<sc-if>`, a `class Component extends DCLogic` script). **Treat them as visual specs, not code to copy**: reproduce layout, spacing, colours, typography and copy faithfully in React + Tailwind; port the logic in their `<script>` blocks into proper TypeScript.

There are **only two reference designs**, and they set the visual language for the whole app:

| File | Becomes |
|---|---|
| `Landing.dc.html` | `/` front page — port faithfully |
| `Floor.dc.html` | `/incident/[id]` — **hero screen** (isometric floor, copilot, next actions, changepoint chart, model panel, replay) — port faithfully |

**Every other screen (Lineage, Records, Closure, Benchmark, Validation, Settings) has no design file.** Design them yourself in the *same* style as `Floor.dc.html`: white background, `#F7F8F6` panels with `#E3E5E0` borders and 14px radius, small uppercase mono section labels (e.g. `NEXT BEST ACTIONS`), IBM Plex Mono for IDs and numbers, exposure colours for status, and the same header/nav. Reuse the Floor screen's components (panel, section label, status chip, action card, mono tag) rather than inventing new ones. They should look like siblings of the Floor screen, not like a generic admin dashboard.

**Design tokens (from the designs):**
- Fonts: IBM Plex Sans (UI), IBM Plex Mono (IDs, numbers, labels), Noto Sans Devanagari (Hindi). Load with `next/font/google`.
- Background `#FFFFFF`, panel `#F7F8F6`, border `#E3E5E0`, ink `#16181D`, muted `#5B616B`.
- Accent / clock orange `#E8590C` (dark text variant `#B4470A`, tint `#FFF4EC`).
- Exposure — Hold: stroke `#D92D20`, fill `#FDE3E0`, text `#B42318`. Undecided: `#D98E04` / `#FFF1D1` / `#8A5A00`. Clear: `#1D6FD1` / `#DCEBFB` / `#1D5FA0`.
- Status thresholds: `p ≥ 0.5` Hold · `0.15 ≤ p < 0.5` Undecided · `p < 0.15` Clear to ship (make thresholds configurable).
- Touch targets ≥ 44px. Real `<button>`/`<a>`; `aria-label` on icon buttons. Colour never carries meaning alone (always a text label too).

---

## 3. Tech stack (Vercel-friendly)

- **Next.js 15 (App Router) + TypeScript (strict) + Tailwind CSS**, pnpm.
- **3D floor:** `three` + `@react-three/fiber` + `@react-three/drei`, `OrthographicCamera` at an isometric angle. Boxes for machines/pallets, `Line` for lineage paths, animated pulses travelling along paths, emissive glow on exposed pallets, camera fly-to a pallet when the copilot mentions it. Provide a static SVG fallback (port the SVG from `Floor.dc.html`) when WebGL is unavailable.
- **Charts:** hand-rolled SVG components (changepoint chart, reliability diagram, replay bars) — no heavy chart lib needed.
- **Inference, changepoint, ranking, simulator:** **pure TypeScript** in `/lib` — runs in the browser and in route handlers. No Python at runtime (Vercel Python functions have tight size limits; PyMC won't fit).
- **State:** Upstash Redis via the Vercel Marketplace (`@upstash/redis`) for incident state and evidence log, so the WhatsApp webhook can update an incident the browser is viewing. Client polls `/api/incidents/[id]` every 2 s (or SSE if simple). Fall back to in-memory store when env vars are absent (local dev).
- **LLM:** Google Gemini via `@google/genai`; model name from env `GEMINI_MODEL` (use a current Flash model). Used for: copilot answers, document/scan extraction (structured JSON output with a schema), 8D draft, voice-note transcription. Validate all LLM JSON with **zod**.
- **WhatsApp:** Twilio WhatsApp (sandbox for the demo) — outbound via Twilio REST, inbound via webhook route.
- **Voice in browser:** Web Speech API (`SpeechRecognition`, `speechSynthesis`) for hold-to-talk; feature-detect and show a text box fallback.
- **Testing:** Vitest for `/lib`; Playwright smoke test for the demo flow.
- **Offline notebooks (not deployed):** Python 3.11, `/notebooks`, for validating methods on **real** public datasets and exporting JSON to `/public/validation/`.

---

## 4. Repository structure

```
/app
  page.tsx                         # Landing
  incident/[id]/page.tsx           # Floor (hero)
  incident/[id]/lineage/page.tsx
  incident/[id]/records/page.tsx
  incident/[id]/closure/page.tsx
  validation/page.tsx              # real-data validation results (from /public/validation)
  benchmark/page.tsx               # simulator benchmark + calibration
  settings/page.tsx                # cost assumptions, thresholds, sens/spec
  api/
    incidents/route.ts             # POST create from simulator seed
    incidents/[id]/route.ts        # GET state
    incidents/[id]/evidence/route.ts   # POST test result / record / answer
    incidents/[id]/ask/route.ts    # POST send WhatsApp question
    whatsapp/webhook/route.ts      # Twilio inbound (validate signature)
    copilot/route.ts               # POST question -> answer + focus target
    extract/route.ts               # POST file -> extracted links w/ confidence
    closure/[id]/route.ts          # POST -> 8D D3 draft
/components  (floor3d/, charts/, panels/, ui/)
/lib
  sim/        # seeded plant simulator + record generator + gap injector
  lineage/    # graph types, builder, queries
  infer/      # hypotheses, likelihoods, posterior, exposure
  changepoint/# BOCPD
  voi/        # expected-loss + action ranking
  debt/       # counterfactual traceability debt
  bench/      # policies, metrics, calibration
  store/      # redis + memory adapters
/notebooks    # Python validation on real data
/public/validation/*.json
/design       # Landing.dc.html + Floor.dc.html (reference only)
```

---

## 5. Domain model (TypeScript types)

```ts
type ID = string;
interface MaterialLot { id: ID; receivedAt: string; supplier: string }
interface Machine { id: ID; line: 'L1'|'L2'; lastPmAt: string }
interface Tool { id: ID; machineId: ID; changedAt: string }          // tool-change events
interface Run { id: ID; machineId: ID; toolId: ID; lotId: ID; shift: 'A'|'B'|'C'; start: string; end: string }
interface Batch { id: ID; runId: ID; qty: number; producedAt: string }
interface Rework { id: ID; qty: number; parentBatchId: ID | null; parentCandidates?: {batchId: ID; weight: number}[] }
interface Pallet { id: ID; contents: { sourceId: ID; qty: number }[]; packedAt: string; packingListMissing?: boolean }
interface Order { id: ID; customer: string; palletIds: ID[]; qty: number; dispatchAt: string }
interface GaugeReading { runId: ID; t: string; deviationMm: number }
interface InspectionResult { batchId: ID; t: string; pass: boolean; deviationMm?: number }
interface SourceRecord { id: ID; kind: 'erp'|'toolLog'|'inspection'|'reworkSheet'|'packingList'|'operatorNote';
  format: 'csv'|'xlsx'|'pdfScan'|'photo'|'text'; extractedLinks: Link[] }
interface Link { from: ID; to: ID; confidence: number; sourceRecordId: ID; status: 'confirmed'|'uncertain'|'missing' }
```

Lineage is a DAG: Lot → Run(machine, tool, shift) → Batch → (Rework) → Pallet → Order. Uncertain/missing links are **latent variables**, not dropped edges.

---

## 6. Plant simulator (`/lib/sim`) — seeded, deterministic

- `createPlant(seed, config)` builds lots, 2 lines × 3 machines, tools with Weibull wear (shape `k`, scale `λ` configurable), 3 shifts, runs, batches, rework, pallets, 5 orders with dispatch times.
- `injectFault(plant, {type: 'toolWear'|'material'|'machine', target, startTime})` sets ground truth: which units are defective (Bernoulli with rate `θ` inside the affected set, `ε` outside).
- `generateGauge(plant)` produces per-run measurements: Gaussian noise around nominal, plus a linear drift after the fault start for affected runs.
- `generateRecords(plant, gapRates)` emits the source records with configurable gap rates (rework parent not logged, packing list missing, tool change only in a free-text note) and extraction confidences.
- **Default demo seed** must reproduce the scenario in the designs: failed part OS-22 bore oversize at 14:05 on L1 CMM; tool T-14 changed 11:40; steel lot SL-2291 used on L1 and L2; rework R-17 with unknown parent; pallet P-9 packing list missing; orders OEM-A…E. Its probabilities will come out of the engine — **do not hard-code the design's numbers**; it's fine if they differ.
- Ground truth is stored separately and is **never** read by inference or ranking — only by the benchmark.

---

## 7. Inference engine (`/lib/infer`)

Exact enumeration over a small discrete joint space — fast enough in the browser.

**Hypotheses** `h ∈ {toolWear(T), material(Lot), machine(M), none}`. Each defines an affected set of runs and (for tool/machine) a start time `τ`.

**Latents** `z`: one categorical variable per uncertain link (e.g. R-17 parent ∈ {B-113, B-120}; P-9 contents), prior = normalised extraction confidences.

**Priors** `P(h)`:
- toolWear: from the Weibull hazard given hours since last tool change (`/lib/infer/priors.ts`), parameters loaded from `/public/validation/toolwear.json` if present, else the Settings defaults (labelled "assumed").
- material, machine: configurable base rates (Settings).
- `τ` for drift hypotheses: from the BOCPD posterior (section 8), discretised to 5-min bins.

**Likelihoods**
- A unit's defect probability: `q_u(h, τ) = θ` if unit ∈ affected(h, τ) else `ε`.
- Observed failed part: `P(obs | h,τ) = q_failedUnit`.
- Retained-sample test on unit `u` with sensitivity `s`, specificity `c`: `P(fail | h,τ) = s·q_u + (1−c)·(1−q_u)`; `P(pass) = 1 − that`.
- Supervisor answer about latent `z` with reliability `r` (Settings): `P(answer = k | z) = r if k=z else (1−r)/(K−1)`.
- Retrieved record: collapses the corresponding latent to the observed value.

**Posterior** `P(h, τ, z | E) ∝ P(h) P(τ|h) P(z) Π_e P(e | h, τ, z)` — normalise with log-sum-exp.

**Order exposure** `p_o = Σ P(h,τ,z|E) · [1 − Π_{u∈o} (1 − q_u(h,τ))^{n_u}]`, where `n_u` is units from source `u` in order `o` (via pallets and the resolved `z`).

Also expose per-hypothesis marginals (for the hypotheses panel) and an **explanation trace** for any order: prior → after each evidence item → current value (feeds the Model panel "Why is OEM-A at 0.82?").

Unit tests: posterior sums to 1; an order with no shared lineage → `p ≈ ε`-level; a pass on a material-only sample lowers `P(material)`; a supervisor answer with `r=1` collapses `z`; deterministic for a fixed seed.

---

## 8. Changepoint detection (`/lib/changepoint`)

Implement **Bayesian Online Changepoint Detection** (Adams & MacKay, 2007) with a Gaussian likelihood, unknown mean (Normal-Gamma conjugate prior) and constant hazard `1/λ`. Input: gauge deviations for the suspect machine since shift start. Output: posterior over changepoint time, MAP, and 90% interval. Feed it to the inference engine as `P(τ)`.

UI ("When did it start?" panel): scatter of readings, USL line, dashed line at tool-change events, shaded suspect window, orange posterior curve under the axis, and the headline "Drift most likely began HH:MM–HH:MM (90% interval)". Port the look from `Floor.dc.html`.

---

## 9. Next-best-action ranking (`/lib/voi`)

Decision per order: **ship** or **hold**. Costs from Settings (demo assumptions): holding cost per unit-hour `C_h`, escape cost per defective unit shipped `C_e`, plus truck-miss penalty per order.

- Expected loss now: `L(E) = Σ_o min( holdCost_o , p_o · E[defective units in o] · C_e )`.
- For each candidate action `a` (test sample u, fetch record r, ask question q) with outcomes `y`:
  `EL_a = Σ_y P(y | E) · L(E ∪ {y})` — computed by re-running inference per outcome.
- **Value** `VOI_a = L(E) − EL_a`; **rank by** `VOI_a / duration_a`. Durations are configurable per action type.
- Actions whose duration exceeds the time left to an order's dispatch get their value for that order zeroed and a "won't finish before truck" tag.
- Each action card shows: type tag (TEST / FETCH / ASK), duration, which orders it can decide, and a pre-computed **"If pass → … / If fail → …"** preview from the two outcome branches.

Candidate generation: retained samples from runs that discriminate between top hypotheses; every `uncertain`/`missing` link → a FETCH action and, where a person would know, an ASK action.

---

## 10. Features by screen

**Landing `/`** — port `Landing.dc.html` faithfully. Hero uses the live 3D floor in "attract mode" (slow rotation, pulses). The "Same incident, two rules" squares must be computed from the demo seed's benchmark (baseline vs ours), not hard-coded. CTA → `/incident/demo`.

**Floor `/incident/[id]` (hero)** — port `Floor.dc.html`:
- Header strip: incident ID, title, live dispatch countdown (real timer to the truck time), Held/undecided and Clear counters.
- 3D isometric floor: steel store, L1/L2 machines, CMM with blinking beacon, rework station, dispatch bay pallets, truck. Pallet colour = order status; red lineage path with moving pulses for documented exposure, amber for partial, dashed for uncertain links. Click a pallet → side sheet with the evidence behind its score.
- Copilot panel: hold-to-talk (Web Speech) + text input. `/api/copilot` gets the question plus a compact JSON of the current state (orders, marginals, evidence, ranked actions) and must answer **only from that JSON**; it returns `{answer, focus: {type:'pallet'|'machine'|'record', id}}` → camera flies to the focus target and highlights it; answer is spoken with `speechSynthesis`.
- Next best actions panel (section 9) with buttons: Record PASS / Record FAIL for tests, "Send on WhatsApp" for ASK, "Mark record found" + upload for FETCH.
- "When did it start?" changepoint panel and Model panel (explanation trace, method tags, calibration mini-diagram that reads `/public/validation/calibration.json` or the latest benchmark run — placeholder text if absent).
- Replay strip: event markers on a time axis; scrubbing replays the evidence log and re-renders the floor at that point; bar comparing shafts held under hold-all vs ours.
- "Reset scenario" button.

**Lineage** (no design file — Floor style) — column DAG Lot → Machine·tool·shift → Batch/Rework → Pallet → Order. Edges: solid red = documented exposure, solid amber = partial (shared lot), dashed amber = missing record / inferred from scan, grey = no shared lineage. Nodes are rounded cards tinted by status; clicking one opens a detail panel listing its source records and confidence. Highlight the path from the failed part to each order on hover.

**Records** (no design file — Floor style) — a sources table (record, format, links extracted, extraction status chip) and a "Needs review" side panel that shows the original snippet (mono) next to what was extracted. Upload (PDF/image/CSV/XLSX) → `/api/extract` → Gemini structured extraction into `Link[]` with confidence; low-confidence links go to a "Needs review" queue (Confirm / Correct / Keep uncertain). Kept-uncertain links become latents.

**Closure** (no design file — Floor style): decision timeline from the evidence log, replay comparison vs hold-all baseline, traceability debt (section 11), 8D D3 draft from `/api/closure/[id]` (LLM writes only from the evidence log; every claim links to its record), "Approve & sign", export audit trail as JSON + printable HTML.

**Benchmark `/benchmark`** — runs N simulated incidents in a Web Worker across fault types and gap rates; policies: hold-all-by-lot-or-shift, random sampling (same action budget), ours. Metrics: good units held (unit-hours), actions to isolate cause, escaped defective units, orders shipped on time. Plus **reliability diagram + Brier score** of order exposures vs ground truth. Save results to `/public/validation/benchmark.json` via a "download JSON" button so the Landing and Model panel can read them.

**Validation `/validation`** — renders JSON produced by the notebooks (section 13). If a file is missing, show "Not yet run — see /notebooks/README.md". Never placeholder numbers.

**Settings** — costs, thresholds, sens/spec, supervisor reliability, θ/ε, Weibull defaults, action durations. All labelled "demo assumptions".

---

## 11. Traceability debt (`/lib/debt`)

For each missing/uncertain record, re-run the whole incident timeline **counterfactually** with that record present (latent fixed to ground truth from the simulator), and report the difference in held unit-hours and actions needed. Rank gaps by cost. This is the "Biggest fix" card on Closure.

---

## 12. WhatsApp flow

- `POST /api/incidents/[id]/ask` → Twilio `messages.create` from the sandbox number to `SUPERVISOR_WHATSAPP_TO`, body in Hindi + English, generated from the latent being asked about. For the demo's rework question use:
  ```
  INC-0417 · जल्दी जवाब चाहिए
  नमस्ते, रीवर्क बैच R-17 (40 शाफ्ट, OS-22) — क्या ये शिफ्ट B के टूल T-14 वाले रन से आया था?
  Rework batch R-17 (40 shafts) — did it come from Shift B's run on tool T-14?
  जवाब दें / Reply: 1 = हाँ, शिफ्ट B · 2 = नहीं, शिफ्ट A · 3 = पता नहीं — रजिस्टर देखता हूँ
  (Voice note भी भेज सकते हैं / You can also send a voice note)
  ```
  After a clear answer, reply: `धन्यवाद! OEM-C का ऑर्डर अब भेजा जा सकता है। / Thanks! OEM-C can now ship.` (generated from the actual decision).
- `POST /api/whatsapp/webhook` → validate `X-Twilio-Signature`; parse text reply ("1/2/3" or free text) or a voice note (`MediaUrl0`, fetch with Twilio basic auth, transcribe with Gemini audio) → map to the latent's options (LLM classification with zod schema; if confidence is low, mark as "unclear" and don't update) → append evidence → save to Redis → reply "धन्यवाद! …" with the resulting decision.
- The browser polls and animates the pallet change when the evidence lands.
- Demo note in README: sandbox numbers must join the sandbox first, and free-form messages only work inside the 24-hour session window.

---

## 13. Offline validation on real data (`/notebooks`, Python)

Purpose: show each **method** works on real measurements. The end-to-end containment scenario stays simulated (no public dataset links lots to customer orders — say so on `/validation`).

1. `01_changepoint_bosch_secom.ipynb` — BOCPD on real process signals: Bosch Production Line Performance (Kaggle) station measurement features and/or SECOM (UCI). Report detected changepoints vs label-rate shifts. Export `changepoint_real.json` (series sample, posterior, intervals).
2. `02_toolwear_weibull.ipynb` — fit Weibull time-to-wear on a public CNC milling tool-wear dataset (PHM Society 2010 or the University of Michigan CNC mill tool-wear set on Kaggle). Export `toolwear.json` (k, λ, CI, data source).
3. `03_extraction_funsd.ipynb` — evaluate the extraction prompt on FUNSD (real noisy scanned forms): field-level F1 and calibration of the model's confidences; export `extraction.json`.
4. `README.md` — download steps (Kaggle needs login; user downloads manually into `/notebooks/data`, which is git-ignored), licences, and exactly which JSON each notebook writes.

If a dataset can't be downloaded, the notebook must stop with a clear message — never substitute synthetic data under a real dataset's name.

---

## 14. Environment variables (`.env.example`)

```
GEMINI_API_KEY=
GEMINI_MODEL=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
SUPERVISOR_WHATSAPP_TO=whatsapp:+91XXXXXXXXXX
PUBLIC_BASE_URL=https://<your-app>.vercel.app
```
Everything must degrade gracefully when a key is missing: no Gemini → copilot shows "LLM not configured" and extraction is disabled; no Twilio → ASK shows "Simulate reply" buttons; no Redis → in-memory store.

---

## 15. Build phases (do in order)

1. **Scaffold** — Next.js + Tailwind + fonts + tokens, routes, layout, nav, Settings store (zustand + localStorage), Vitest.
2. **Simulator + lineage** — `/lib/sim`, `/lib/lineage`, default demo seed, unit tests; Lineage and Records pages render from simulator data.
3. **Inference + changepoint** — `/lib/infer`, `/lib/changepoint` with tests; orders table, hypotheses, changepoint panel, Model explanation trace.
4. **Ranking + interaction** — `/lib/voi`; next-best-action panel with real pass/fail branches; evidence log; replay strip.
5. **Floor UI** — port `Floor.dc.html` with the 3D isometric floor (R3F), pulses, glow, click-to-inspect, camera focus; SVG fallback.
6. **Landing** — port `Landing.dc.html` with live floor hero.
7. **Benchmark + calibration** — Web Worker, policies, metrics, reliability diagram; export JSON; wire into Landing "two rules" and Model panel.
8. **LLM features** — copilot (state-grounded), extraction + review queue, 8D draft.
9. **WhatsApp + Redis** — ask/send, webhook, voice-note transcription, live update.
10. **Closure + traceability debt** — counterfactual debt, audit export.
11. **Notebooks + /validation page.**
12. **Polish + deploy** — Lighthouse ≥ 90 accessibility, responsive down to 390 px (floor becomes the SVG view on phones), loading/empty/error states, README with demo script, Vercel deploy.

---

## 16. Deploy to Vercel

1. Push to GitHub (public repo — required by the hackathon form).
2. Import into Vercel; framework preset Next.js; add the env vars; add Upstash Redis from the Vercel Marketplace (auto-injects its env vars).
3. In the Twilio console, set the sandbox "When a message comes in" URL to `https://<app>.vercel.app/api/whatsapp/webhook` (POST).
4. Route handlers using Twilio/Gemini: `export const runtime = 'nodejs'`; set `maxDuration` where LLM calls may be slow.
5. Smoke test on the deployed URL: create demo incident → record PASS → send ASK → reply from phone → OEM-C clears on screen → closure draft generates.

---

## 17. Acceptance criteria (the 3-minute demo must work flawlessly)

- `/` loads in < 2.5 s on Vercel; floor hero animates.
- `/incident/demo`: countdown ticks; exposures, hypotheses and changepoint come from the engine; Record PASS changes OEM-B to Clear and the floor recolours with animation; the ranked list re-orders.
- ASK sends a real WhatsApp message; replying "2" from the phone clears OEM-C within ~3 s on screen.
- Copilot answers "Why is OEM-C held?" from state, speaks it, and flies the camera to pallet P6.
- Closure shows timeline, debt ranking and an 8D D3 draft whose every claim links to evidence.
- `/benchmark` produces baseline-vs-ours metrics and a reliability diagram from simulated ground truth.
- `/validation` shows real-dataset results or an honest "not yet run".
- No number on any screen is hard-coded from the designs.
