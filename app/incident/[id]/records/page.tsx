"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { IncidentHeader } from "@/components/incident/IncidentHeader";
import { useIncident } from "@/components/incident/useIncident";

interface ExtractedLink {
  from: string;
  to: string;
  confidence: number;
  status: "confirmed" | "uncertain" | "missing";
  review?: string;
}

export default function RecordsPage() {
  const params = useParams<{ id: string }>();
  const { data, error, postEvidence } = useIncident(params.id);
  const [selected, setSelected] = useState<string | null>(null);
  const [upload, setUpload] = useState<{ filename: string; snippet: string; links: ExtractedLink[]; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const record = data?.plant.records.find((r) => r.id === selected) ?? data?.plant.records[0];
  const review = data?.plant.records.flatMap((r) => r.extractedLinks.filter((l) => l.status !== "confirmed").map((l) => ({ ...l, title: r.title }))) ?? [];

  async function onUpload(file: File) {
    setBusy(true);
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/extract", { method: "POST", body });
    const json = await response.json();
    setBusy(false);
    if (!response.ok) {
      setUpload({ filename: file.name, snippet: "", links: [], error: json.error ?? "Extraction is disabled until a Gemini key is set." });
      return;
    }
    setUpload({ filename: json.filename, snippet: json.snippet ?? "", links: json.links });
  }

  return (
    <>
      <IncidentHeader id={params.id} active="Records" />
      <main className="mx-auto grid max-w-floor gap-4 px-5 py-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)] sm:px-7">
        <section className="rounded-panel border border-line bg-white p-4">
          <h1 className="m-0 text-[28px] font-semibold tracking-[-0.02em]">Records</h1>
          <p className="mt-1 text-[14.5px] text-[#4A505B]">Every link keeps the record it came from. Uncertain and missing links stay in the model as latent variables.</p>
          {error && <p className="text-hold-text">{error}</p>}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead className="font-mono text-[11px] uppercase tracking-wide text-faint">
                <tr><th className="py-2">Record</th><th>Format</th><th>Links</th><th>Status</th></tr>
              </thead>
              <tbody>
                {data?.plant.records.map((row) => {
                  const uncertain = row.extractedLinks.filter((l) => l.status !== "confirmed").length;
                  const status = uncertain ? "Needs review" : "Confirmed";
                  return (
                    <tr key={row.id} className="border-t border-line">
                      <td className="py-2.5">
                        <button type="button" className="text-left font-semibold" onClick={() => setSelected(row.id)}>{row.title}</button>
                        <div className="font-mono text-[12px] text-faint">{row.id}</div>
                      </td>
                      <td className="font-mono text-[12px]">{row.format}</td>
                      <td className="font-mono">{row.extractedLinks.length}</td>
                      <td>
                        <span className={`rounded px-2 py-1 font-mono text-[11px] ${uncertain ? "bg-undecided-fill text-undecided-text" : "bg-clear-fill text-clear-text"}`}>{status}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <form className="mt-4 flex flex-wrap items-center gap-3">
            <label className="min-h-11 cursor-pointer rounded-full bg-ink px-4 py-2.5 text-[14px] font-semibold text-white">
              Upload PDF, image, CSV or XLSX
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.csv,.txt,.xlsx,image/*,application/pdf,text/csv"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void onUpload(file);
                }}
              />
            </label>
            {busy && <span className="text-[13px] text-muted">Reading…</span>}
          </form>
          {upload && (
            <div className="mt-3 rounded-[10px] border border-line p-3">
              <div className="font-semibold">{upload.filename}</div>
              {upload.error && <p className="text-[14px] text-hold-text">{upload.error}</p>}
              {upload.snippet && <pre className="mt-2 whitespace-pre-wrap font-mono text-[12px]">{upload.snippet}</pre>}
              {upload.links.filter((l) => l.confidence < 0.8).map((link, i) => (
                <ReviewRow key={`${link.from}-${link.to}-${i}`} link={link} onKeep={() => setUpload({ ...upload, links: upload.links.map((item, idx) => idx === i ? { ...item, status: "uncertain" } : item) })} />
              ))}
            </div>
          )}
        </section>
        <aside className="rounded-panel border border-line bg-panel p-4">
          <h2 className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">NEEDS REVIEW</h2>
          {record && (
            <div className="mt-3">
              <div className="text-[14px] font-semibold">{record.title}</div>
              <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-white p-3 font-mono text-[12px] leading-relaxed">{record.snippet}</pre>
            </div>
          )}
          <ul className="mt-3 flex flex-col gap-2">
            {review.map((link, i) => (
              <li key={`${link.sourceRecordId}-${i}`} className="rounded-[10px] border border-line bg-white p-3 text-[13px]">
                <div className="font-mono">{link.from} → {link.to}</div>
                <div className="text-muted">{link.status} · confidence {link.confidence.toFixed(2)} · {link.sourceRecordId}</div>
                {data?.plant.latents.some((l) => l.recordId === link.sourceRecordId) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {data.plant.latents.filter((l) => l.recordId === link.sourceRecordId).flatMap((latent) => latent.options.map((option) => (
                      <button key={option.id} type="button" className="min-h-11 rounded-lg border border-ink px-3 text-[13px] font-semibold" onClick={() => postEvidence({ type: "record", latentId: latent.id, optionId: option.id })}>
                        Confirm {option.id}
                      </button>
                    )))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </aside>
      </main>
    </>
  );
}

function ReviewRow({ link, onKeep }: { link: ExtractedLink; onKeep: () => void }) {
  const [state, setState] = useState(link.status);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
      <span className="font-mono">{link.from} → {link.to} · {link.confidence.toFixed(2)} · {state}</span>
      <button type="button" className="min-h-11 rounded-lg border border-clear-stroke px-3" onClick={() => setState("confirmed")}>Confirm</button>
      <button type="button" className="min-h-11 rounded-lg border border-line px-3" onClick={() => { setState("uncertain"); onKeep(); }}>Keep uncertain</button>
    </div>
  );
}
