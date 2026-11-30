"use client";

import { useMemo } from "react";
import { useSettings } from "@/components/settings/store";
import { useIncident } from "@/components/incident/useIncident";
import { causalView } from "@/lib/causal/structure";
import { buildPlan } from "@/lib/planner/plan";
import { buildFloorModel } from "@/lib/view";

export function RootCauseScreen({ id }: { id: string }) {
  const { data, error } = useIncident(id);
  const assumptions = useSettings((s) => s.assumptions);
  const view = useMemo(() => {
    if (!data) return null;
    const detected = Date.parse(data.plant.incident.detectedAt);
    const minutesLeft = (orderId: string) => {
      const order = data.plant.orders.find((item) => item.id === orderId);
      if (!order) return 0;
      return Math.max(0, (Date.parse(order.dispatchAt) - detected) / 60000);
    };
    const model = buildFloorModel(data.plant, data.evidence, assumptions, minutesLeft, data.plant.incident.detectedAt);
    const plan = buildPlan(
      {
        plant: data.plant,
        evidence: data.evidence,
        assumptions,
        changepoint: model.changepoint.result,
        minutesLeft,
        nowIso: data.plant.incident.detectedAt,
      },
      3,
    );
    return { causal: causalView(data.evidence, data.plant.seed), plan };
  }, [data, assumptions]);

  if (error) return <p className="px-6 py-8 text-hold-text">{error}</p>;
  if (!data || !view) return <p className="px-6 py-8 text-muted">Loading the causal graph…</p>;
  const { causal, plan } = view;

  return (
    <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-5 sm:px-7">
      <div>
        <p className="m-0 font-mono text-[12px] text-muted">CAUSAL ROOT CAUSE · INVESTIGATION PLAN</p>
        <h1 className="m-0 mt-1 text-[30px] font-semibold tracking-[-0.02em]">Why it happened, and the fastest way to be sure.</h1>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-panel border border-line bg-white p-4">
          <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">CAUSAL GRAPH</p>
          <p className="m-0 mt-1 text-[13px] text-muted">{causal.note}</p>
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {causal.edges.map((edge) => {
              const from = causal.nodes.find((n) => n.id === edge.from);
              const to = causal.nodes.find((n) => n.id === edge.to);
              return (
                <li key={`${edge.from}-${edge.to}`} className="flex items-center justify-between gap-3 text-[14px]">
                  <span className={edge.ruledOut ? "text-muted line-through" : ""}>
                    {from?.title} → {to?.title}
                  </span>
                  <span className="font-mono text-[12px]">{edge.ruledOut ? "ruled out" : edge.effect.toFixed(2)}</span>
                </li>
              );
            })}
          </ul>
          <p className="m-0 mt-2 text-[12px] text-muted">Line width in the list is the standardised effect. A strike-through is ruled out by evidence already in the log.</p>
        </section>
        <section className="rounded-panel border border-line bg-white p-4">
          <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">WHAT WOULD FIX IT</p>
          <ol className="m-0 mt-3 flex list-decimal flex-col gap-3 pl-5">
            {causal.fixes.map((fix) => (
              <li key={fix.title}>
                <p className="m-0 font-semibold">{fix.title}</p>
                <p className="m-0 text-[14px] text-muted">{fix.detail}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <section className="rounded-panel border border-line bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">INVESTIGATION PLAN · LOOKS 3 MOVES AHEAD</p>
            <p className="m-0 mt-1 text-[14px]">At each step the plan takes the highest value-per-minute action, then re-ranks after each outcome.</p>
          </div>
          <p className="m-0 font-mono text-[13px]">
            Expected time {plan.expectedMinutes.toFixed(0)} min
            {plan.spareMinutes != null ? ` · ${plan.spareMinutes >= 0 ? `${plan.spareMinutes.toFixed(0)} min before the first truck` : "after the first truck"}` : ""}
          </p>
        </div>
        {plan.root ? <PlanTree step={plan.root} index={1} /> : <p className="mt-3 text-muted">No action still changes a decision.</p>}
        <p className="m-0 mt-3 text-[13px] text-muted">Planner vs one-step ranking [from benchmark run]</p>
      </section>
    </main>
  );
}

function PlanTree({ step, index }: { step: NonNullable<ReturnType<typeof buildPlan>["root"]>; index: number }) {
  return (
    <div className="mt-3 rounded-xl border border-line p-3">
      <p className="m-0 font-mono text-[12px] text-accentDark">STEP {index} · {step.actionType.toUpperCase()}</p>
      <p className="m-0 font-semibold">{step.title}</p>
      <p className="m-0 text-[13px] text-muted">≈{step.durationMin} min · {step.detail}</p>
      <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
        {step.outcomes.map((outcome) => (
          <li key={outcome.label} className="rounded-lg bg-panel px-3 py-2">
            <p className="m-0 text-[14px]">
              {outcome.label} · p {outcome.probability.toFixed(2)} · {outcome.note}
            </p>
            {outcome.next && <PlanTree step={outcome.next} index={index + 1} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
