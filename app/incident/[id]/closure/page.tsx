"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { STATUS_COLOR } from "@/lib/assumptions";
import { formatHm, formatInt } from "@/lib/clock";
import type { D3Draft } from "@/lib/closure/draft";
import { buildFloorModel } from "@/lib/view";
import { IncidentHeader } from "@/components/incident/IncidentHeader";
import { useIncident } from "@/components/incident/useIncident";
import { useSettings } from "@/components/settings/store";

interface DebtItem {
  latentId: string;
  label: string;
  recordId: string;
  extraUnitHours: number;
  extraActions: number;
  extraEscapes: number;
}

export default function ClosurePage() {
  const params = useParams<{ id: string }>();
  const { data, error } = useIncident(params.id);
  const assumptions = useSettings((s) => s.assumptions);
  const [draft, setDraft] = useState<D3Draft | null>(null);
  const [debt, setDebt] = useState<DebtItem[] | null>(null);
  const [debtError, setDebtError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [signature, setSignature] = useState<{ name: string; at: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const model = useMemo(() => (data ? buildFloorModel(data.plant, data.evidence, assumptions, () => 999) : null), [data, assumptions]);

  useEffect(() => {
    if (!data) return;
    setSignature(data.signature);
    fetch(`/api/incidents/${params.id}/debt`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Debt ranking failed");
        return response.json();
      })
      .then((json) => setDebt(json.items))
      .catch((err: Error) => setDebtError(err.message));
  }, [data, params.id]);

  async function generate() {
    setBusy(true);
    const response = await fetch(`/api/closure/${params.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    setDraft(await response.json());
    setBusy(false);
  }

  async function sign() {
    if (name.trim().length < 2) return;
    const response = await fetch(`/api/closure/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sign", name: name.trim() }),
    });
    const json = await response.json();
    setSignature(json.signature);
  }

  function exportJson() {
    if (!data || !model) return;
    const blob = new Blob([JSON.stringify({ incident: data.plant.incident, evidence: data.evidence, orders: model.posterior.orders, draft, debt, signature }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data.plant.incident.displayId}-audit.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <IncidentHeader id={params.id} active="Closure" />
      <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-5 sm:px-7">
        <div>
          <h1 className="m-0 text-[28px] font-semibold tracking-[-0.02em]">Closure</h1>
          <p className="mt-1 max-w-2xl text-[15px] text-[#4A505B]">The decision log, what the missing records cost, and a D3 containment draft that only cites records on this incident.</p>
        </div>
        {error && <p className="text-hold-text">{error}</p>}
        {model && data && (
          <section className="rounded-panel border border-line bg-white p-4">
            <h2 className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">DECISION TIMELINE</h2>
            <ol className="mt-3 flex flex-col gap-3">
              {data.evidence.map((item, index) => (
                <li key={item.id} className="grid grid-cols-[72px_minmax(0,1fr)] gap-3">
                  <span className="font-mono text-[12px] text-faint">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <div className="font-semibold">{item.type === "failure" ? `Defect recorded · ${item.batchId}` : item.type === "test" ? `Test ${item.pass ? "PASS" : "FAIL"} · ${item.sampleId}` : item.type === "answer" ? `Supervisor · ${item.optionId}` : `Record found · ${item.optionId}`}</div>
                    <div className="font-mono text-[12px] text-muted">{item.at}</div>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-[10px] bg-panel p-3 text-[14px]">Hold-all would still be sitting on <strong className="font-mono">{formatInt(model.holdAllShafts)}</strong> shafts.</div>
              <div className="rounded-[10px] bg-accentTint p-3 text-[14px]">With the actions so far, <strong className="font-mono">{formatInt(model.heldShafts)}</strong> shafts are not clear.</div>
            </div>
            <table className="mt-3 w-full text-left text-[14px]">
              <tbody>
                {model.posterior.orders.map((order) => (
                  <tr key={order.orderId} className="border-t border-line">
                    <td className="py-2 font-semibold">{order.customer}</td>
                    <td className="font-mono">{order.p.toFixed(2)}</td>
                    <td style={{ color: STATUS_COLOR[order.status].text }}>{STATUS_COLOR[order.status].label}</td>
                    <td className="font-mono text-[12px] text-muted">{formatHm(order.dispatchAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section className="rounded-panel border border-[#F6D3BD] bg-accentTint p-4">
          <h2 className="m-0 text-[13px] font-semibold tracking-[0.04em] text-accentDark">BIGGEST FIX · TRACEABILITY DEBT</h2>
          <p className="mt-1 text-[13px] text-[#4A505B]">Each gap is replayed with that record present from the start. The difference is held good-shaft unit-hours. Demo ground truth is used only for this counterfactual.</p>
          {debtError && <p className="text-hold-text">{debtError}</p>}
          {!debt && !debtError && <p className="text-muted">Ranking the gaps…</p>}
          <div className="mt-3 flex flex-col gap-2">
            {debt?.map((item, index) => (
              <div key={item.latentId} className="rounded-[10px] border border-[#F6D3BD] bg-white p-3">
                <div className="font-mono text-[12px] text-accentDark">{String(index + 1).padStart(2, "0")} · {item.recordId}</div>
                <div className="text-[16px] font-semibold">{item.label}</div>
                <div className="font-mono text-[13px]">{formatInt(item.extraUnitHours)} extra good-shaft unit-hours · {item.extraActions} extra actions · {item.extraEscapes.toFixed(1)} escape difference</div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-panel border border-line bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">8D D3</h2>
            <button type="button" onClick={() => void generate()} disabled={busy} className="min-h-11 rounded-full bg-accent px-4 text-[14px] font-semibold text-white">{busy ? "Drafting…" : "Draft containment"}</button>
          </div>
          {!draft && <p className="mt-2 text-[14px] text-muted">The draft is generated from the evidence log. Without a Gemini key it is a cited template. With a key, the model may rewrite the prose and every claim still has to name a real record.</p>}
          {draft && (
            <article className="mt-3">
              <h3 className="m-0 text-[20px] font-semibold">{draft.title}</h3>
              <p className="font-mono text-[12px] text-faint">{draft.source === "gemini" ? "Drafted with Gemini, citations checked." : "Drafted from the evidence log."}</p>
              {draft.claims.map((claim, i) => (
                <p key={i} className="text-[15px] leading-relaxed">
                  {claim.text}{" "}
                  {claim.recordIds.map((rid) => <span key={rid} className="mr-1 font-mono text-[12px] text-accentDark">[{rid}]</span>)}
                </p>
              ))}
            </article>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2 no-print">
            <label className="text-[14px]" htmlFor="signer">Approve & sign</label>
            <input id="signer" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="min-h-11 rounded-lg border border-line px-3" />
            <button type="button" onClick={() => void sign()} className="min-h-11 rounded-lg bg-ink px-4 font-semibold text-white">Sign</button>
            <button type="button" onClick={exportJson} className="min-h-11 rounded-lg border border-line px-4">Export audit JSON</button>
            <button type="button" onClick={() => window.print()} className="min-h-11 rounded-lg border border-line px-4">Printable HTML</button>
          </div>
          {signature && <p className="mt-3 font-mono text-[13px]">Signed by {signature.name} at {signature.at}</p>}
        </section>
      </main>
    </>
  );
}
