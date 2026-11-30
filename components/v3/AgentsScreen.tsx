"use client";

import { useMemo, useState } from "react";
import { useSettings } from "@/components/settings/store";
import { useIncident } from "@/components/incident/useIncident";
import { agentSnapshot, type AutonomyLevel } from "@/lib/agents/run";
import { reworkAskMessage } from "@/lib/whatsapp/message";
import { buildFloorModel } from "@/lib/view";

const LEVELS: { level: AutonomyLevel; name: string; detail: string }[] = [
  { level: 1, name: "L1 Advise", detail: "Suggest only. Nothing is sent." },
  { level: 2, name: "L2 Investigate", detail: "Agents run tests and asks. You approve every release." },
  { level: 3, name: "L3 Predict", detail: "Early warning can pre-hold. A clear order is logged for review." },
  { level: 4, name: "L4 Mesh", detail: "Signed exposure packets can leave the plant." },
];

const STATUS_STYLE: Record<string, string> = {
  working: "bg-[#E7F4EC] text-[#1E6B3E]",
  waiting: "bg-undecided-fill text-undecided-text",
  "needs-you": "bg-accentTint text-accentDark",
  idle: "bg-[#F1F2EE] text-muted",
};

export function AgentsScreen({ id }: { id: string }) {
  const { data, error } = useIncident(id);
  const assumptions = useSettings((s) => s.assumptions);
  const autonomy = useSettings((s) => s.autonomy);
  const setAutonomy = useSettings((s) => s.setAutonomy);
  const [approved, setApproved] = useState<string | null>(null);

  const snap = useMemo(() => {
    if (!data) return null;
    const model = buildFloorModel(data.plant, data.evidence, assumptions, () => 120, data.plant.incident.detectedAt);
    return agentSnapshot(data.plant, data.evidence, model.posterior, model.actions, autonomy);
  }, [data, assumptions, autonomy]);

  if (error) return <p className="px-6 py-8 text-hold-text">{error}</p>;
  if (!data || !snap) return <p className="px-6 py-8 text-muted">Loading the agent team…</p>;

  return (
    <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-5 sm:px-7">
      <div>
        <p className="m-0 font-mono text-[12px] text-muted">MISSION {data.plant.incident.displayId} · AGENT OPS</p>
        <h1 className="m-0 mt-1 text-[30px] font-semibold tracking-[-0.02em]">Five agents are working the incident. You approve what ships.</h1>
      </div>

      <section className="rounded-panel border border-line bg-white p-4">
        <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">AUTONOMY LEVEL</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-4">
          {LEVELS.map((item) => (
            <button
              key={item.level}
              type="button"
              aria-pressed={autonomy === item.level}
              onClick={() => setAutonomy(item.level)}
              className={`min-h-11 rounded-xl border px-3 py-2 text-left ${autonomy === item.level ? "border-ink bg-ink text-white" : "border-line bg-panel text-ink"}`}
            >
              <span className="block text-[14px] font-semibold">{item.name}</span>
              <span className={`mt-1 block text-[12px] ${autonomy === item.level ? "text-white/80" : "text-muted"}`}>{item.detail}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-panel border border-line bg-white p-4">
          <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">UNITS</p>
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {snap.units.map((unit) => (
              <li key={unit.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line px-3 py-3">
                <div>
                  <p className="m-0 text-[15px] font-semibold">{unit.name}</p>
                  <p className="m-0 mt-1 text-[14px] text-ink">{unit.task}</p>
                  <p className="m-0 mt-1 font-mono text-[11px] text-muted">{unit.engine}</p>
                </div>
                <span className={`rounded-full px-2 py-1 text-[12px] font-semibold ${STATUS_STYLE[unit.status]}`}>{unit.status}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-panel border border-line bg-white p-4">
            <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">LIVE HANDOFF FEED</p>
            <ol className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
              {snap.feed.map((event, index) => (
                <li key={`${event.t}-${index}`}>
                  <p className="m-0 font-mono text-[12px] text-muted">
                    {event.t} · {event.from}
                    {event.to ? ` → ${event.to}` : ""}
                  </p>
                  <p className="m-0 text-[14px]">{event.text}</p>
                </li>
              ))}
            </ol>
          </section>

          {snap.release && (
            <section className="rounded-panel border border-[#F6D3BD] bg-accentTint p-4">
              <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-accentDark">NEEDS YOUR APPROVAL</p>
              <h2 className="m-0 mt-1 text-[18px] font-semibold">
                Release {snap.release.orderId} · {snap.release.qty} shafts · pallets {snap.release.pallets}
              </h2>
              <p className="m-0 mt-1 font-mono text-[13px]">p {snap.release.p.toFixed(2)} · {snap.release.mode === "suggest" ? "L1 suggestion only" : snap.release.mode === "auto" ? "L3 would log this release" : "L2 waits for you"}</p>
              {approved === snap.release.orderId ? (
                <p className="m-0 mt-3 text-[14px] font-semibold text-[#1E6B3E]">Approved in this session. The exposure score is unchanged.</p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="min-h-11 rounded-full bg-ink px-4 text-[14px] font-semibold text-white" onClick={() => setApproved(snap.release!.orderId)}>
                    Approve release
                  </button>
                  <button type="button" className="min-h-11 rounded-full border border-line bg-white px-4 text-[14px]" onClick={() => setApproved(null)}>
                    Keep on hold
                  </button>
                </div>
              )}
            </section>
          )}

          <section className="rounded-panel border border-line bg-panel p-4">
            <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">WHATSAPP · SHOP-FLOOR</p>
            <pre className="mt-2 whitespace-pre-wrap font-deva text-[13px] leading-relaxed text-ink">{reworkAskMessage(data.plant)}</pre>
            <p className="m-0 mt-2 text-[12px] text-muted">Without Twilio this stays on the mission floor as Simulate. The wording is the message the shop-floor agent sends.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
