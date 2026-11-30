"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { STATUS_COLOR } from "@/lib/assumptions";
import { buildLineage, edgeColor, type LineageNode } from "@/lib/lineage/graph";
import { buildFloorModel } from "@/lib/view";
import { IncidentHeader } from "@/components/incident/IncidentHeader";
import { useIncident } from "@/components/incident/useIncident";
import { useSettings } from "@/components/settings/store";

export default function LineagePage() {
  const params = useParams<{ id: string }>();
  const { data, error } = useIncident(params.id);
  const assumptions = useSettings((s) => s.assumptions);
  const [active, setActive] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const model = useMemo(() => (data ? buildFloorModel(data.plant, data.evidence, assumptions, () => 999) : null), [data, assumptions]);
  const graph = useMemo(() => (data && model ? buildLineage(data.plant, model.posterior) : null), [data, model]);

  return (
    <>
      <IncidentHeader id={params.id} active="Lineage" />
      <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-5 sm:px-7">
        <div>
          <h1 className="m-0 text-[28px] font-semibold tracking-[-0.02em]">Lineage</h1>
          <p className="mt-1 max-w-2xl text-[15px] leading-relaxed text-[#4A505B]">Lot to machine, tool and shift, then batch, pallet and order. Dashed amber is a missing record. Solid red is the documented path of the failed batch’s tool.</p>
        </div>
        {error && <p className="text-hold-text">{error}</p>}
        {!graph && <p className="text-muted">Loading lineage…</p>}
        {graph && data && (
          <div className="overflow-x-auto rounded-panel border border-line bg-white p-4">
            <div className="grid min-w-[880px] grid-cols-5 gap-3">
              {graph.columns.map((column) => (
                <div key={column.title} className="flex flex-col gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-faint">{column.title}</span>
                  {column.nodes.map((node) => (
                    <NodeCard key={node.id} node={node} active={active === node.id || hover === node.id} onClick={() => setActive(node.id)} onHover={setHover} />
                  ))}
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-[12px] text-muted">
              {(["exposed", "partial", "missing", "none"] as const).map((tone) => (
                <span key={tone} className="flex items-center gap-2">
                  <span className="w-6 border-t-2" style={{ borderColor: edgeColor(tone), borderStyle: tone === "missing" ? "dashed" : "solid" }} />
                  {tone === "exposed" ? "Documented exposure" : tone === "partial" ? "Shared lot" : tone === "missing" ? "Missing record" : "No shared lineage"}
                </span>
              ))}
            </div>
          </div>
        )}
        {active && data && <Detail plantRecords={data.plant.records.filter((r) => r.snippet.includes(active) || r.extractedLinks.some((l) => l.from === active || l.to === active))} id={active} />}
        {model && (
          <div className="rounded-panel border border-line bg-panel p-4">
            <h2 className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">ORDERS</h2>
            <table className="mt-2 w-full text-left text-[14px]">
              <thead className="font-mono text-[11px] text-faint">
                <tr><th className="py-1">Order</th><th>Qty</th><th>Exposure</th><th>Status</th><th>E[defective]</th></tr>
              </thead>
              <tbody>
                {model.posterior.orders.map((order) => (
                  <tr key={order.orderId} className="border-t border-line">
                    <td className="py-2 font-semibold">{order.customer}</td>
                    <td className="font-mono">{order.qty}</td>
                    <td className="font-mono">{order.p.toFixed(2)}</td>
                    <td style={{ color: STATUS_COLOR[order.status].text }}>{STATUS_COLOR[order.status].label}</td>
                    <td className="font-mono">{order.expectedDefectives.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}

function NodeCard({ node, active, onClick, onHover }: { node: LineageNode; active: boolean; onClick: () => void; onHover: (id: string | null) => void }) {
  const tone = node.status === "neutral" ? null : STATUS_COLOR[node.status];
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      className="min-h-11 rounded-[12px] border px-3 py-2 text-left"
      style={{ borderColor: active ? "#E8590C" : tone?.stroke ?? "#E3E5E0", background: tone?.fill ?? "#fff" }}
    >
      <div className="font-mono text-[13px] font-semibold" style={{ color: tone?.text ?? "#16181D" }}>{node.label}</div>
      <div className="text-[12px] text-muted">{node.sublabel}</div>
    </button>
  );
}

function Detail({ id, plantRecords }: { id: string; plantRecords: { id: string; title: string; snippet: string; extractedLinks: { confidence: number; status: string; from: string; to: string }[] }[] }) {
  return (
    <aside className="rounded-panel border border-line bg-white p-4">
      <h2 className="m-0 text-[16px] font-semibold">{id}</h2>
      {plantRecords.length === 0 && <p className="text-[14px] text-muted">No source record names this id directly. It may be implied by the run structure.</p>}
      {plantRecords.map((record) => (
        <div key={record.id} className="mt-3">
          <div className="font-mono text-[12px] text-accentDark">{record.id} · {record.title}</div>
          <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-panel p-3 font-mono text-[12px]">{record.snippet}</pre>
          <ul className="mt-1 text-[13px]">
            {record.extractedLinks.filter((l) => l.from === id || l.to === id).map((link, i) => (
              <li key={i}>{link.from} → {link.to} · {link.status} · {Math.round(link.confidence * 100)}%</li>
            ))}
          </ul>
        </div>
      ))}
    </aside>
  );
}
