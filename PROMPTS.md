# PROMPTS — paste one at a time into Cursor (Agent mode)

**Setup:** unzip, open the folder in Cursor. Keep `CONTEXT.md` and `/design` in the repo root. Before each prompt, make sure the previous one builds and its tests pass, then **commit**.

Every prompt starts with the same line so Cursor re-reads the rules:
> Read CONTEXT.md first. Follow its honesty rules (§2) and design tokens (§3).

---

## STEP 0 — Concept image (ChatGPT or Gemini, then attach it to Prompt 1)

> Concept image of a 3D factory quality-control app that looks like a polished real-time strategy game. Isometric camera, bright low-poly automotive parts plant on a white background: steel coil store, two CNC machining lines, an inspection station with a red alert beacon, a rework station, a dispatch bay with colour-coded pallets (red = hold, amber = undecided, blue = clear) and a truck at the loading dock with a countdown above it. A glowing red path runs from one machine to the red pallets. Clean light UI: top bar with KPI cards and a mission timer, right side panel showing the selected pallet's risk score and evidence, a small agent-activity feed. Orange accents, IBM Plex type, 16:9, like a game screenshot.

---

## PROMPT 1 — Scaffold and design system
> Read CONTEXT.md first. The attached image and `/design/Floor.dc.html` show the target look. Scaffold the Next.js app (§4, §5): Tailwind theme from the tokens in §3, fonts, the shared header/nav from `Floor.dc.html` (links to every route in §3), reusable components (Panel, SectionLabel, StatusChip, MonoTag, ActionCard, SimBadge, Placeholder for `[from … run]`). Create empty pages for every route with the right title. Add Vitest and a `/settings` store (Zustand + localStorage) for all assumptions in CONTEXT. No business logic yet. Run build and tests.

## PROMPT 2 — Data model and plant simulator
> Read CONTEXT.md first. Implement §6 types and `/lib/sim`: a seeded, deterministic plant (lots, 2 lines × 3 machines with positions, tool changes with Weibull wear, shifts, runs, batches, rework, pallets with positions, 5 orders, vehicles), fault injection with ground truth kept in a separate object that inference must never import, gauge streams with drift, source records with configurable gap rates, and per-run process variables for §12. Provide a `demo` seed matching the story in the designs (OS-22 bore oversize at 14:05 on L1 CMM, T-14 changed 11:40, SL-2291 on L1 and L2, rework R-17 parent unknown, P-9 packing list missing, OEM-A…E). Add `pnpm sim:export --n <N>` (§11). Unit tests for determinism. Then explain the model in five lines. No UI.

## PROMPT 3 — Bayesian attribution
> Read CONTEXT.md first. Implement `/lib/infer` exactly as §7: hypotheses, τ bins, latents, priors, likelihoods for inspection / test / answer / record / photo, exact posterior, order exposures, hypothesis marginals, explanation trace. Tests: posterior sums to 1; unrelated order stays near ε; a pass on a material-only sample lowers P(material); r=1 answer collapses z; deterministic. Do not touch UI.

## PROMPT 4 — Changepoint, anomaly and forecast
> Read CONTEXT.md first. Implement §8: BOCPD, per-stream anomaly score, post-change Bayesian trend forecast with 90% band and time-to-USL. Wire BOCPD into `infer` as P(τ). Tests on synthetic series with a known change (unit tests only — label them as such). No UI.

## PROMPT 5 — Next-best action and planner
> Read CONTEXT.md first. Implement §9: candidate generation, one-step VOI per minute with the dispatch-deadline rule, and the depth-3 expectimax planner returning a policy tree and expected time-to-decide. Make it run under 300 ms for the demo seed (memoise inference per evidence set). Tests for ranking order on simple cases.

## PROMPT 6 — 3D floor scene
> Read CONTEXT.md first. Using the attached concept image and the SVG in `Floor.dc.html` as layout reference, build `/components/floor3d` with React Three Fiber + drei: low-poly steel store, machines, CMM with blinking beacon, rework station, pallets, truck; positions from the simulator. Strategy-game camera: orthographic isometric angle, drag to pan, wheel to zoom, limits so the user can't leave the map. Soft shadows, light grid floor, white background. Lineage paths as lines (red/amber/dashed per CONTEXT colours) with animated pulses; emissive glow on exposed pallets. Use instancing for pallets. Static SVG fallback when WebGL is unavailable. Do not change `/lib`.

## PROMPT 7 — Mission store, click to inspect, live updates
> Read CONTEXT.md first. Create a Zustand mission store holding the evidence log and derived state (exposures, marginals, ranked actions, plan). Make every 3D object clickable: outline on select and a side sheet with name, state, exposure, evidence behind the score, last update. Recording evidence recomputes state and animates colour changes without remounting the scene. Keep scene components free of business logic.

## PROMPT 8 — Mission page (hero)
> Read CONTEXT.md first. Build `/mission/[id]` faithfully from `Floor.dc.html`: incident header, live dispatch countdown, KPI tiles, the 3D floor, copilot panel (UI shell only), next-best-action cards with PASS/FAIL and branch previews, "When did it start?" changepoint chart, Model panel with the explanation trace, replay strip (scrubbing replays the evidence log), hold-all vs ours bar, Reset. Every number from the store.

## PROMPT 9 — Landing page
> Read CONTEXT.md first. Build `/` faithfully from `Landing.dc.html`. Hero uses the 3D floor in attract mode (slow auto-pan, pulses). "Same incident, two rules" squares are computed from the demo seed under the hold-all baseline vs our policy. CTAs → `/mission/demo`.

## PROMPT 10 — Agents and autonomy
> Read CONTEXT.md first. Implement `/lib/agents` (§10): five deterministic agents, orchestrator, typed event stream, autonomy policy L1–L4, approval gate. Build `/mission/[id]/agents` from `Agents.dc.html`: units with live status, handoff feed, autonomy switch, approval card. In demo mode without keys, agents run with simulated replies and say so in the feed.

## PROMPT 11 — Gemini: copilot, vision, extraction, 8D
> Read CONTEXT.md first. Add `/api/copilot` (answers only from a compact state JSON; returns `{answer, focus}` → camera flies to the focus object; Web Speech hold-to-talk and spoken reply), `/api/vision/gauge` (photo → `{readingMm, confidence, surfaceNotes}` zod-validated; becomes PHOTO evidence), `/api/extract` (scans → links with confidence → review queue), `/api/closure/[id]` (8D D3 draft from the evidence log, every claim linked). Graceful fallback without `GEMINI_API_KEY`.

## PROMPT 12 — WhatsApp, Redis and the phone flow
> Read CONTEXT.md first. Add Upstash Redis store with memory fallback. `/api/mission/[id]/ask` sends Hindi + English questions with numbered replies (wording style from `PhoneInspect.dc.html`; example: "रीवर्क बैच R-17 — क्या ये शिफ्ट B के टूल T-14 वाले रन से आया था? Reply 1 = हाँ, शिफ्ट B · 2 = नहीं, शिफ्ट A · 3 = पता नहीं"); `/api/whatsapp/webhook` validates the Twilio signature, handles text, voice notes (transcribe with Gemini) and photos (→ vision endpoint), maps replies to evidence, and replies with the decision. The mission page polls every 2 s and animates changes. Document sandbox join and 24-hour window in README.

## PROMPT 13 — Early warning (L3)
> Read CONTEXT.md first. Build `/plant/early-warning` from `EarlyWarning.dc.html`: live machine stream cards (simulated streaming at 1 reading/2 s), anomaly scores, drift alert, forecast chart with cone and time-to-USL, pre-emptive holds list. At autonomy ≥ L3 the alert opens a mission automatically and pre-holds pallets. Lead-time and false-alarm tiles read `/public/validation/changepoint_real.json` or show placeholders.

## PROMPT 14 — GNN risk map
> Read CONTEXT.md first. Implement §11 end to end: `/ml/gnn` (load exported graphs, train heterogeneous GAT, evaluate, write `gnn.json`, export `gnn.onnx`), `/lib/gnn` (feature builder + onnxruntime-web inference), and `/mission/[id]/risk` from `RiskMap.dc.html`: heat halos on the 3D floor, Bayes vs GNN table, disagreement callout wired to the Investigator, top propagation paths, model card from `gnn.json`. Show "Model not trained yet" if files are absent.

## PROMPT 15 — Causal root cause and plan view
> Read CONTEXT.md first. Implement §12: `/ml/causal` (PC/GES + DoWhy on simulator process data, SHD vs true graph, export JSON) and `/mission/[id]/root-cause` from `RootCause.dc.html`: causal graph with effect widths and evidence-based dashing, effects list, "what would fix it", and the planner's policy tree from Prompt 5 with expected time-to-decide. Planner-vs-greedy figure reads the benchmark or shows a placeholder.

## PROMPT 16 — Supply-chain mesh (L4, 2036)
> Read CONTEXT.md first. Implement §13 and `/mesh` from `SupplyChain.dc.html`: five simulated companies with real Ed25519 keys, signed exposure packets with visible verification, animated propagation, shared-vs-private panel, FedAvg of Beta priors across 4 simulated plants with held-out comparison written to `federated.json`, OEM vehicle list (masked VINs). Label the whole page as a simulated 2036 scenario.

## PROMPT 17 — Benchmark, calibration and validation
> Read CONTEXT.md first. Build `/benchmark` (Web Worker; N simulated incidents across fault types and gap rates; policies: hold-all-by-lot-or-shift, random sampling, one-step VOI, planner, planner+GNN; metrics: good units held, actions to isolate, escapes, on-time orders; reliability diagram and Brier; export `benchmark.json`). Build `/validation` rendering §14 files. Create the notebooks in `/ml/validation` per §14 with download instructions; each must stop with a clear error if its dataset is missing.

## PROMPT 18 — Review and polish
> Read CONTEXT.md first. Review the whole project like a senior engineer. 1) List bugs, performance problems, unused code and any place where a number is hard-coded instead of computed (violates §2). 2) Use instancing for repeated meshes. 3) Keep the floor at 60 FPS on a mid laptop; lazy-load 3D and ONNX. 4) Accessibility pass (§3) and mobile down to 390 px (3D floor swaps to the SVG view on phones). 5) Fix what you find, run build, type check, tests and the Playwright demo test, and show me the results. No new features.

## PROMPT 19 — Deploy to Vercel
> Read CONTEXT.md first. Prepare for Vercel: `.env.example`, `runtime = 'nodejs'` and `maxDuration` on LLM/Twilio routes, ONNX and model JSON served from `/public`, README with setup, demo script (3 minutes) and the Twilio webhook URL `https://<app>.vercel.app/api/whatsapp/webhook`. Then give me the exact steps to deploy and the smoke-test checklist: open mission → record PASS → send ASK → reply from phone → OEM-C clears → approve release → closure draft → mesh packet verifies.

---

## When something goes wrong
- Paste the **exact** error message.
- Say what you expected to happen.
- Change one thing at a time.
- Ask for the cause first, then the fix.
- Commit after every working step.
- If Cursor starts hard-coding numbers from the designs, say: *"That violates CONTEXT.md §2 — compute it from the store."*
