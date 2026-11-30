"use client";

import { useEffect, useMemo, useState } from "react";
import { STATUS_COLOR } from "@/lib/assumptions";
import { formatDuration, formatHm, formatInt, wallTime } from "@/lib/clock";
import { buildFloorModel } from "@/lib/view";
import type { RankedAction } from "@/lib/voi/rank";
import { ChangepointChart } from "@/components/charts/ChangepointChart";
import { ReliabilityDiagram, type CalibrationBin } from "@/components/charts/ReliabilityDiagram";
import { FloorStage } from "@/components/floor/FloorStage";
import { useSettings } from "@/components/settings/store";
import { SectionLabel } from "@/components/ui/Mark";
import { useIncident } from "./useIncident";

export function FloorScreen({ id }: { id: string }) {
  const { data, error, pending, postEvidence, postAsk } = useIncident(id);
  const assumptions = useSettings((s) => s.assumptions);
  const [now, setNow] = useState(() => Date.now());
  const [focusId, setFocusId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "copilot"; text: string }[]>([]);
  const [talking, setTalking] = useState(false);
  const [speechOk, setSpeechOk] = useState(false);
  const [calibration, setCalibration] = useState<{ bins: CalibrationBin[]; brier: number } | null>(null);
  const [askNote, setAskNote] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    setSpeechOk(typeof window !== "undefined" && Boolean((window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition || (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition));
    const saved = window.localStorage.getItem("tlgp-benchmark");
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as { bins: CalibrationBin[]; brier: number };
        if (Array.isArray(parsed.bins)) setCalibration(parsed);
      } catch {
        /* ignore a corrupt local benchmark */
      }
    }
    fetch("/validation/benchmark.json")
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as { reliability?: CalibrationBin[]; results?: { ours?: { brier?: { mean?: number } } } };
        if (Array.isArray(body.reliability) && typeof body.results?.ours?.brier?.mean === "number") {
          setCalibration({ bins: body.reliability, brier: body.results.ours.brier.mean });
        }
      })
      .catch(() => {
        /* the offline benchmark has not been written */
      });
    return () => clearInterval(timer);
  }, []);

  const minute = Math.floor(now / 60000);
  const visibleEvidence = useMemo(
    () => (data ? (shown == null ? data.evidence : data.evidence.slice(0, Math.max(1, shown))) : []),
    [data, shown],
  );
  const model = useMemo(() => {
    if (!data) return null;
    return buildFloorModel(
      data.plant,
      visibleEvidence,
      assumptions,
      (orderId) => {
        const order = data.plant.orders.find((o) => o.id === orderId);
        if (!order) return 0;
        return (wallTime(data.createdAt, data.plant.incident.detectedAt, order.dispatchAt) - minute * 60000) / 60000;
      },
      new Date(minute * 60000).toISOString(),
    );
  }, [data, visibleEvidence, assumptions, minute]);

  if (error) {
    return <p className="mx-auto max-w-floor px-7 py-16 text-hold-text">Could not load this incident. {error}</p>;
  }
  if (!data || !model) {
    return <p className="mx-auto max-w-floor px-7 py-16 text-muted">Loading the incident…</p>;
  }

  const truck = data.plant.orders[0];
  const remaining = wallTime(data.createdAt, data.plant.incident.detectedAt, truck.dispatchAt) - now;
  const orders = model.posterior.orders.map((o) => ({ id: o.orderId, p: o.p, status: o.status }));
  const traceOrder = model.posterior.orders.find((o) => o.orderId === model.traceOrderId);

  async function askCopilot(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((m) => [...m, { role: "user", text: trimmed }]);
    setQuestion("");
    const response = await fetch("/api/copilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incidentId: id, question: trimmed, assumptions }),
    });
    const json = await response.json();
    const answer = json.answer ?? "I can only answer from the incident state, and that call failed.";
    setMessages((m) => [...m, { role: "copilot", text: answer }]);
    if (json.focus?.id) {
      setFocusId(json.focus.id);
      setSelected(json.focus.id);
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(answer));
    }
  }

  function holdToTalk(start: boolean) {
    type Rec = { new (): { lang: string; start: () => void; stop: () => void; onresult: ((event: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void) | null } };
    const Ctor = (window as unknown as { SpeechRecognition?: Rec; webkitSpeechRecognition?: Rec }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: Rec }).webkitSpeechRecognition;
    if (!Ctor) return;
    if (!start) {
      setTalking(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setTalking(false);
      void askCopilot(transcript);
    };
    setTalking(true);
    rec.start();
    (window as unknown as { __rec?: { stop: () => void } }).__rec = rec;
  }

  const selectedOrder = data.plant.orders.find((o) => o.palletIds.includes(selected ?? "") || o.id === selected);
  const selectedExposure = selectedOrder ? model.posterior.orders.find((o) => o.orderId === selectedOrder.id) : undefined;

  return (
    <main className="mx-auto flex max-w-floor flex-col gap-[18px] px-5 py-5 sm:px-7">
      <section className="flex flex-wrap items-stretch gap-[18px]">
        <div className="flex min-w-0 flex-[999_1_600px] flex-col justify-center gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[12.5px] text-muted">
            <span className="flex items-center gap-1.5 text-hold-text"><span className="h-2 w-2 rounded-full bg-hold-stroke" />LIVE INCIDENT</span>
            <span>{data.plant.incident.displayId}</span>
            <span>·</span>
            <span>{formatHm(data.plant.incident.detectedAt)} · {data.plant.incident.station}</span>
          </div>
          <h1 className="m-0 text-[30px] font-semibold leading-tight tracking-[-0.02em]">
            {data.plant.incident.partNumber} {data.plant.incident.defect}. <span className="text-faint">Which pallets carry it?</span>
          </h1>
        </div>
        <div className="grid flex-[1_1_520px] grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="col-span-2 rounded-[10px] border border-line bg-panel px-3.5 py-3">
            <div className="text-[12px] text-muted">Truck to {truck.customer} · {formatHm(truck.dispatchAt)}</div>
            <div className="font-mono text-[34px] font-semibold leading-none tracking-[-0.02em] text-accent">{formatDuration(remaining)}</div>
          </div>
          <Stat label="Held / undecided" value={String(model.heldOrders)} tone="#8A5A00" />
          <Stat label="Clear to ship" value={String(model.clearOrders)} tone="#1D5FA0" />
        </div>
        <ul className="flex w-full flex-wrap gap-2" aria-label="Order exposure">
          {model.posterior.orders.map((order) => (
            <li
              key={order.orderId}
              data-order={order.orderId}
              data-status={order.status}
              className="flex min-h-11 items-center gap-2 rounded-full border px-3 font-mono text-[12.5px]"
              style={{ borderColor: STATUS_COLOR[order.status].stroke, background: STATUS_COLOR[order.status].fill, color: STATUS_COLOR[order.status].text }}
            >
              <span className="font-semibold">{order.customer}</span>
              <span>{order.p.toFixed(2)}</span>
              <span>{STATUS_COLOR[order.status].label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-wrap items-stretch gap-[18px]">
        <div className="min-w-0 flex-[999_1_760px]">
          <FloorStage
            orders={orders}
            plant={data.plant}
            countdown={formatDuration(Math.max(0, remaining))}
            focusId={focusId}
            onSelect={(next) => {
              setSelected(next);
              setFocusId(next);
            }}
          />
          {selectedExposure && selectedOrder && (
            <aside className="mt-3 rounded-panel border border-line bg-white p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="m-0 text-[16px] font-semibold">{selected} · {selectedOrder.customer}</h2>
                <span className="font-mono text-[18px] font-semibold" style={{ color: STATUS_COLOR[selectedExposure.status].text }}>
                  {selectedExposure.p.toFixed(2)} · {STATUS_COLOR[selectedExposure.status].label}
                </span>
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-[#4A505B]">
                Expected defective shafts {selectedExposure.expectedDefectives.toFixed(1)} of {selectedExposure.qty}. Sources in the current posterior mode: {selectedExposure.sources.map((s) => `${s.via ? `${s.via}→` : ""}${s.batchId} (${s.qty})`).join(", ") || "none resolved"}.
              </p>
              <ul className="mt-2 flex flex-col gap-1 text-[13px]">
                {model.trace.filter((_, i) => selectedOrder.id === model.traceOrderId || i === model.trace.length - 1).slice(-4).map((step) => (
                  <li key={step.label} className="font-mono text-[12.5px] text-muted">{step.label} · {step.detail} → {step.p.toFixed(2)}</li>
                ))}
              </ul>
            </aside>
          )}
        </div>

        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3.5">
          <div className="flex flex-col gap-3 rounded-panel border border-line bg-panel p-4">
            <div className="flex items-center justify-between">
              <SectionLabel>COPILOT</SectionLabel>
              <span className="flex h-[18px] items-end gap-[3px]" aria-hidden>
                {[8, 16, 11, 18, 6].map((h) => <span key={h} className="w-[3px] rounded-sm bg-accent" style={{ height: h }} />)}
              </span>
            </div>
            <div className="flex max-h-64 flex-col gap-2 overflow-auto">
              {messages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={message.role === "user" ? "max-w-[85%] self-end rounded-[12px_12px_4px_12px] bg-[#EEF0EC] px-3 py-2 text-[14px]" : "max-w-[92%] rounded-[12px_12px_12px_4px] border border-[#F6D3BD] bg-accentTint px-3 py-2.5 text-[14px] leading-relaxed text-[#3B2414]"}>
                  {message.text}
                </div>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void askCopilot(question);
              }}
            >
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                aria-label="Ask the copilot"
                placeholder="Ask from the live state"
                className="min-h-11 flex-1 rounded-full border border-line bg-white px-3 text-[14px]"
              />
              <button type="submit" className="min-h-11 rounded-full bg-ink px-4 text-[14px] font-semibold text-white">Ask</button>
            </form>
            <button
              type="button"
              className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-accent bg-accent text-[14px] font-semibold text-white disabled:opacity-60"
              disabled={!speechOk}
              aria-pressed={talking}
              onPointerDown={() => holdToTalk(true)}
              onPointerUp={() => {
                (window as unknown as { __rec?: { stop: () => void } }).__rec?.stop();
                setTalking(false);
              }}
            >
              {speechOk ? (talking ? "Listening…" : "Hold to talk") : "Speech recognition unavailable"}
            </button>
            {!messages.some((m) => m.role === "copilot") && (
              <button type="button" className="min-h-11 text-left text-[13px] font-semibold text-accentDark" onClick={() => void askCopilot("Why is OEM-C held?")}>
                Ask “Why is OEM-C held?”
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-panel border border-line bg-panel p-4">
            <SectionLabel>NEXT BEST ACTIONS</SectionLabel>
            {visibleActions(model.actions).map((action) => (
              <ActionCard
                key={action.id}
                index={model.actions.findIndex((item) => item.id === action.id) + 1}
                action={action}
                pending={pending}
                note={action.type === "ask" ? askNote : null}
                onTest={(pass) => postEvidence({ type: "test", sampleId: action.id.replace("test-", ""), pass })}
                onAnswer={(optionId) => postEvidence({ type: "answer", latentId: action.id.replace("ask-", ""), optionId })}
                onRecord={(optionId) => postEvidence({ type: "record", latentId: action.id.replace(/^fetch-/, ""), optionId })}
                onAsk={async () => {
                  const latentId = action.id.replace("ask-", "");
                  const result = await postAsk(latentId);
                  setAskNote(result.sent ? "Sent on WhatsApp." : `Twilio not configured. ${result.message ? "Message is ready — use Simulate, or set the sandbox." : ""}`);
                }}
              />
            ))}
            <button type="button" onClick={() => { setShown(null); void postEvidence({ type: "reset" }); }} className="min-h-11 self-start rounded-lg border border-[#C9CCC4] bg-transparent px-3 text-[13px] text-[#4A505B]">
              Reset scenario
            </button>
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-stretch gap-[18px]">
        <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-3 rounded-panel border border-line bg-white px-[18px] py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <SectionLabel>WHEN DID IT START?</SectionLabel>
              <span className="text-[18px] font-semibold">{model.changepoint.headline.replace("Drift most likely began", "Drift most likely began")}</span>
            </div>
            <span className="rounded border border-line px-2 py-1 font-mono text-[11.5px] text-muted">Bayesian online changepoint · Line 1 bore gauge</span>
          </div>
          <ChangepointChart view={model.changepoint} readings={data.plant.gauges.filter((g) => g.machineId === "M-3")} />
          <div className="flex flex-wrap gap-2.5">
            {model.changepoint.notes.map((note) => (
              <div key={note} className="flex-1 basis-[220px] rounded-[10px] bg-panel px-3 py-2.5 text-[13px] leading-snug">{note}</div>
            ))}
          </div>
          <span className="font-mono text-[11px] text-faint">Demo scenario · simulated measurements. Method checked on real process data when /validation has been run.</span>
        </div>

        <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-3.5 rounded-panel border border-line bg-white px-[18px] py-4">
          <div className="flex items-baseline justify-between gap-2">
            <SectionLabel>MODEL</SectionLabel>
            <span className="text-[12px] text-muted">
              Why is {traceOrder?.customer} at <strong className="font-mono" style={{ color: traceOrder ? STATUS_COLOR[traceOrder.status].text : undefined }}>{traceOrder?.p.toFixed(2)}</strong>?
            </span>
          </div>
          <div>
            {model.trace.map((step, index) => (
              <div key={`${step.label}-${index}`} className="grid grid-cols-[22px_minmax(0,1fr)_52px] gap-2.5 border-b border-[#EEF0EC] py-2 last:border-0">
                <span className="pt-0.5 font-mono text-[11px] text-faint">{String(index + 1).padStart(2, "0")}</span>
                <span className="text-[13px] leading-snug">{step.detail}</span>
                <span className={`text-right font-mono text-[13px] ${index === model.trace.length - 1 ? "font-semibold text-hold-text" : ""}`}>{step.p.toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-[11px]">
            {model.posterior.hypotheses.slice(0, 3).map((h) => (
              <span key={h.label} className="rounded bg-[#F1F2EE] px-2 py-1">{h.label} {h.probability.toFixed(2)}</span>
            ))}
          </div>
          <ReliabilityDiagram bins={calibration?.bins} brier={calibration?.brier} />
          <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
            {["Changepoint · BOCPD", "Tool life · Weibull", "Attribution · exact posterior", "Tests · sens/spec likelihoods", "Records · extraction queue"].map((tag) => (
              <span key={tag} className="rounded bg-[#F1F2EE] px-2 py-1">{tag}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-6 rounded-panel border border-line bg-panel px-[18px] py-4">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-2.5">
          <div className="flex justify-between text-[13px] text-muted">
            <SectionLabel>REPLAY</SectionLabel>
            <span className="font-mono">{formatHm(data.plant.incident.detectedAt)} → {formatHm(data.plant.orders[data.plant.orders.length - 1].dispatchAt)}</span>
          </div>
          <input
            aria-label="Replay evidence"
            type="range"
            min={1}
            max={data.evidence.length}
            value={shown ?? data.evidence.length}
            onChange={(event) => setShown(Number(event.target.value))}
            className="w-full accent-accent"
          />
          <div className="flex flex-wrap gap-4 text-[12px] text-muted">
            {data.evidence.map((item, index) => (
              <span key={item.id}>{index + 1}. {item.type === "failure" ? "Defect" : item.type === "test" ? `Test ${item.pass ? "pass" : "fail"}` : item.type === "answer" ? "Supervisor reply" : "Record found"}</span>
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-2">
          <SectionLabel>SHAFTS NOT SHIPPING</SectionLabel>
          <Bar label="Hold-all rule" value={model.holdAllShafts} max={model.holdAllShafts} color="#9AA0A8" />
          <Bar label="With TLGP" value={model.heldShafts} max={Math.max(model.holdAllShafts, 1)} color="#E8590C" emphasize />
        </div>
      </section>
    </main>
  );
}

function visibleActions(actions: RankedAction[]): RankedAction[] {
  const top = actions.slice(0, 3);
  const seen = new Set(top.map((action) => action.id));
  const extra: RankedAction[] = [];
  const ask = actions.find((action) => action.type === "ask" && action.voiPerMin > 0);
  const test = actions.find((action) => action.type === "test");
  if (ask && !seen.has(ask.id)) extra.push(ask);
  if (test && !seen.has(test.id)) extra.push(test);
  return [...top, ...extra];
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-[10px] border border-line bg-panel px-3.5 py-3">
      <div className="text-[12px] text-muted">{label}</div>
      <div className="mt-1.5 font-mono text-[26px] font-semibold" style={{ color: tone }}>{value}</div>
    </div>
  );
}

function Bar({ label, value, max, color, emphasize }: { label: string; value: number; max: number; color: string; emphasize?: boolean }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)_64px] items-center gap-2.5 text-[12.5px]">
      <span className="text-muted">{label}</span>
      <div className="h-2.5 rounded-full bg-line">
        <div className="h-2.5 rounded-full transition-[width] duration-300" style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }} />
      </div>
      <span className={`text-right font-mono ${emphasize ? "text-accentDark" : ""}`}>{formatInt(value)}</span>
    </div>
  );
}

function ActionCard({
  index,
  action,
  pending,
  note,
  onTest,
  onAnswer,
  onRecord,
  onAsk,
}: {
  index: number;
  action: RankedAction;
  pending: boolean;
  note: string | null;
  onTest: (pass: boolean) => void;
  onAnswer: (optionId: string) => void;
  onRecord: (optionId: string) => void;
  onAsk: () => void;
}) {
  const preview = action.outcomes.slice(0, 2).map((outcome) => {
    const clears = Object.entries(outcome.statuses).filter(([, status]) => status === "clear").map(([id]) => id);
    return `${outcome.label} → ${clears.length ? `${clears.join(", ")} clear` : "hold stays"}`;
  });
  return (
    <div className="flex flex-col gap-2 rounded-[10px] border border-line bg-white p-3">
      <div className="flex justify-between gap-2 font-mono text-[11.5px]">
        <span className="text-accentDark">{String(index).padStart(2, "0")} · {action.type.toUpperCase()}</span>
        <span className="text-muted">≈{action.durationMin} min{action.ordersTouched.length ? ` · ${action.ordersTouched.slice(0, 2).join(", ")}` : ""}</span>
      </div>
      <span className="text-[14px] font-semibold">{action.title}</span>
      <p className="m-0 text-[12.5px] leading-snug text-muted">{preview.join(" · ")}</p>
      {action.lateOrders.length > 0 && <span className="font-mono text-[11px] text-hold-text">Won’t finish before {action.lateOrders.join(", ")}</span>}
      {action.type === "test" && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={pending} onClick={() => onTest(true)} aria-label={action.id === "test-S-L2" ? "Record PASS on the Line 2 retained shaft" : `Record PASS for ${action.title}`} className="min-h-11 rounded-lg border border-clear-stroke bg-clear-stroke text-[13px] font-semibold text-white">Record PASS</button>
          <button type="button" disabled={pending} onClick={() => onTest(false)} className="min-h-11 rounded-lg border border-hold-stroke bg-white text-[13px] font-semibold text-hold-text">Record FAIL</button>
        </div>
      )}
      {action.type === "ask" && (
        <div className="flex flex-col gap-2">
          <button type="button" disabled={pending} onClick={onAsk} className="min-h-11 rounded-lg bg-ink text-[13px] font-semibold text-white">Send on WhatsApp</button>
          <div className="grid grid-cols-2 gap-2">
            {action.outcomes.map((outcome) => outcome.evidence.type === "answer" ? (
              <button key={outcome.evidence.optionId} type="button" disabled={pending} onClick={() => onAnswer(outcome.evidence.type === "answer" ? outcome.evidence.optionId : "")} className="min-h-11 rounded-lg border border-ink bg-white text-[13px] font-semibold">
                Simulate “{outcome.evidence.optionId === "shift-a" ? "Shift A" : outcome.evidence.optionId === "shift-b" ? "Shift B" : outcome.label}"
              </button>
            ) : null)}
          </div>
          {note && <p className="m-0 text-[12.5px] text-muted">{note}</p>}
        </div>
      )}
      {action.type === "fetch" && (
        <div className="grid grid-cols-1 gap-2">
          {action.outcomes.map((outcome) => outcome.evidence.type === "record" ? (
            <button key={outcome.evidence.optionId} type="button" disabled={pending} onClick={() => onRecord(outcome.evidence.type === "record" ? outcome.evidence.optionId : "")} className="min-h-11 rounded-lg border border-ink bg-white text-[13px] font-semibold">
              Mark record found · {outcome.evidence.optionId}
            </button>
          ) : null)}
        </div>
      )}
    </div>
  );
}
