# The Last Good Part

A part fails inspection and the trucks are still in the yard. This app turns the plant’s records into a live lineage, scores each waiting order’s chance of carrying the defect, and ranks the next test, record, or WhatsApp question by expected cost saved per minute.

Build 2036 · Frontier 04, Manufacturing Renaissance. The factory in the demo is simulated. OEM-A through OEM-E are placeholders.

## Demo script

1. Open `/`. The floor in the hero is the live scene. “Same incident, two rules” is computed from demo seed 2036, not typed in.
2. Open **See a live incident** (`/incident/demo`). The countdown is the OEM-A truck (scenario 14:05 → 16:30) mapped onto the wall clock from when the incident was created. Exposures, the changepoint, and the action list come from the engine.
3. **Record PASS** on the Line 2 retained shaft (same steel lot, not tool T-14). OEM-B moves to Clear and the pallet colour follows.
4. On the rework question, **Send on WhatsApp** if Twilio is configured, or **Simulate “Shift A”**. Reply `2` from the phone (not Shift B). OEM-C goes clear on the next poll.
5. Ask the copilot “Why is OEM-C held?”. The answer is spoken and the view moves to pallet P6. Without `GEMINI_API_KEY` the answer is computed from the live state and the panel says the model is not configured.
6. **Closure** shows the evidence timeline, the traceability-debt ranking, and a D3 draft. Every claim names a record that exists on the incident. Approve & sign, then export the audit JSON or print.
7. **Benchmark** runs hold-all, random actions, and this model. Download the JSON; the floor’s calibration diagram reads it from this browser. **Validation** shows notebook output or “Not yet run”.

Reset scenario puts the incident back to the failed part only.

The same incident also has an agent team (`/mission/demo/agents`), early warning (`/plant/early-warning`), a risk map that stays empty until a GNN file exists (`/mission/demo/risk`), a causal plan (`/mission/demo/root-cause`), and a simulated five-company mesh with a real Ed25519 check (`/mesh`). Drag the floor to pan and scroll to zoom. The validation scripts in `/ml/validation` stop if their dataset is missing.

## Honesty

- Numbers on screen are the simulator, the inference engine, or JSON from `/notebooks`. Missing benchmark output is labelled `[from benchmark run]`.
- The badge **SIMULATED PLANT · DEMO SCENARIO** marks simulator results.
- Costs, thresholds, test sensitivity, and the Weibull prior are **demo assumptions** on `/settings`. They are not plant measurements. The default Weibull (`k = 2`, `λ = 4.2 h`) is labelled assumed until a real `toolwear.json` fit is copied in.
- Ground truth (which latent is real, which shafts are defective) is stored beside the incident and is not sent to the browser. Inference and ranking never read it. The debt ranking and the benchmark do, and they say so.

## Environment

Copy `.env.example` to `.env.local`. Every integration degrades when its key is empty.

| Variable | If empty |
|---|---|
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Copilot answers from the live state. Extraction returns 503. Closure uses the cited template. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Incidents live in memory on this process. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `SUPERVISOR_WHATSAPP_TO` | Ask shows the message and **Simulate** buttons. Nothing is sent. |
| `PUBLIC_BASE_URL` | Webhook signature checks use the request origin. Set this to the deployed URL in production. |

`TWILIO_WHATSAPP_FROM` for the sandbox is `whatsapp:+14155238886`. The supervisor number has to join the sandbox first (`join <keyword>` to that number). Free-form replies, including `1` / `2` / `3` and voice notes, only work inside Twilio’s 24-hour session window after that join message.

## Develop

```bash
pnpm install
pnpm dev
pnpm test
pnpm test:e2e
pnpm build
```

Node 22, pnpm, Next.js 15. Playwright downloads Chromium on first `pnpm test:e2e` (`pnpm exec playwright install chromium`).

## Deploy (Vercel)

1. Push this repo (public, for the hackathon form).
2. Import it in Vercel. Framework preset: Next.js. Add the env vars above. Add Upstash Redis from the Vercel Marketplace so the REST URL and token are injected. The webhook and the browser then share one incident.
3. In the Twilio sandbox, set “When a message comes in” to `https://<your-app>.vercel.app/api/whatsapp/webhook`, method POST.
4. Smoke test: `/incident/demo` → Record PASS → OEM-B clears → Send on WhatsApp → reply `2` → OEM-C clears → Closure draft.

Route handlers that call Twilio or Gemini run on the Node.js runtime.

## Notebooks

See [notebooks/README.md](notebooks/README.md). They have not been run in this repository. `/validation` stays on “Not yet run” until you download a dataset and run one.
