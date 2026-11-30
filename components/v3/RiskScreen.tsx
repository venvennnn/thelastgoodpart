"use client";

import { useMemo } from "react";
import { useSettings } from "@/components/settings/store";
import { useIncident } from "@/components/incident/useIncident";
import { propagationPaths } from "@/lib/risk/paths";
import { buildFloorModel } from "@/lib/view";

export function RiskScreen({ id }: { id: string }) {
  const { data, error } = useIncident(id);
  const assumptions = useSettings((s) => s.assumptions);
  const view = useMemo(() => {
    if (!data) return null;
    const model = buildFloorModel(data.plant, data.evidence, assumptions, () => 120, data.plant.incident.detectedAt);
    return { model, paths: propagationPaths(data.plant, model.posterior) };
  }, [data, assumptions]);

  if (error) return <p className="px-6 py-8 text-hold-text">{error}</p>;
  if (!data || !view) return <p className="px-6 py-8 text-muted">Loading the risk map…</p>;

  return (
    <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-5 sm:px-7">
      <div>
        <p className="m-0 font-mono text-[12px] text-muted">GRAPH NEURAL NETWORK · RISK MAP</p>
        <h1 className="m-0 mt-1 text-[30px] font-semibold tracking-[-0.02em]">See how a defect spreads through the plant.</h1>
      </div>
      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-panel border border-line bg-white p-4">
          <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">BAYES · ORDER EXPOSURE</p>
          <p className="m-0 mt-1 text-[13px] text-muted">Heat is the posterior exposure. There is no GNN halo until a model file is present.</p>
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {view.model.posterior.orders.map((order) => (
              <li key={order.orderId}>
                <div className="flex items-center justify-between font-mono text-[13px]">
                  <span>{order.orderId}</span>
                  <span>{order.p.toFixed(2)}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-[#F1F2EE]">
                  <div className="h-2 rounded-full" style={{ width: `${Math.max(2, order.p * 100)}%`, background: order.status === "clear" ? "#1D6FD1" : order.status === "hold" ? "#D92D20" : "#D98E04" }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-panel border border-line bg-white p-4">
          <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">TWO MODELS, ONE ANSWER</p>
          <table className="mt-3 w-full text-left text-[14px]">
            <thead className="font-mono text-[12px] text-muted">
              <tr><th className="py-1">Order</th><th>Bayes</th><th>GNN</th></tr>
            </thead>
            <tbody>
              {view.model.posterior.orders.map((order) => (
                <tr key={order.orderId} className="border-t border-line">
                  <td className="py-2 font-semibold">{order.orderId}</td>
                  <td className="font-mono">{order.p.toFixed(2)}</td>
                  <td className="text-muted">—</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="m-0 mt-3 rounded-xl bg-panel px-3 py-2 text-[14px]">Model not trained yet. Train with the notebook in /ml/gnn and place gnn.onnx in /public/models. No disagreement callout until both columns exist.</p>
        </section>
      </div>
      <section className="rounded-panel border border-line bg-white p-4">
        <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">TOP PROPAGATION PATHS</p>
        <p className="m-0 mt-1 text-[13px] text-muted">Posterior mass on the hypothesis that uses the path. Not edge attention.</p>
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
          {view.paths.map((path) => (
            <li key={path.label} className="flex items-center justify-between gap-3">
              <span className="font-mono text-[13px]">{path.label}</span>
              <span className="font-mono text-[13px]">{path.mass.toFixed(2)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-panel border border-line bg-panel p-4">
        <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">MODEL CARD</p>
        <p className="m-0 mt-2 text-[14px]">Heterogeneous graph attention network — not trained yet.</p>
        <p className="m-0 text-[14px] text-muted">Order-level AUROC [from benchmark run] · Calibration [from benchmark run]</p>
      </section>
    </main>
  );
}
