import { NextResponse } from "next/server";
import { z } from "zod";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import { draftFromEvidence, keepCitedClaims, type D3Draft } from "@/lib/closure/draft";
import { bocpd } from "@/lib/changepoint/bocpd";
import { infer } from "@/lib/infer/posterior";
import { generateJson, geminiConfigured } from "@/lib/llm";
import { getOrCreateIncident, saveIncident, toPublic } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const claimSchema = z.object({
  text: z.string(),
  recordIds: z.array(z.string()),
});

const signSchema = z.object({
  action: z.literal("sign"),
  name: z.string().min(2).max(80),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const incident = await getOrCreateIncident(id);
  const json = await request.json().catch(() => ({}));
  const sign = signSchema.safeParse(json);
  if (sign.success) {
    incident.signature = { name: sign.data.name, at: new Date().toISOString() };
    await saveIncident(incident);
    return NextResponse.json(toPublic(incident));
  }

  const cp = bocpd(
    incident.plant.gauges.map((g) => ({ t: g.t, value: g.deviationMm })),
    DEFAULT_ASSUMPTIONS.bocpdRunLength,
  );
  const posterior = infer(incident.plant, incident.evidence, DEFAULT_ASSUMPTIONS, cp);
  const fallback = draftFromEvidence(incident.plant, incident.evidence, posterior);
  if (!geminiConfigured()) return NextResponse.json(fallback);

  try {
    const brief = {
      incident: incident.plant.incident,
      evidence: incident.evidence,
      orders: posterior.orders.map((o) => ({ id: o.orderId, p: Number(o.p.toFixed(3)), status: o.status })),
      records: incident.plant.records.map((r) => ({ id: r.id, title: r.title, snippet: r.snippet })),
    };
    const raw = await generateJson(
      `Write the D3 containment section of an 8D report. Use ONLY the JSON below. Every claim must cite one or more record ids from that JSON. Do not invent measurements, names, or causes. Return {"title": string, "claims": [{"text": string, "recordIds": string[]}]}.\n${JSON.stringify(brief)}`,
    );
    const parsed = z.object({ title: z.string(), claims: z.array(claimSchema) }).safeParse(JSON.parse(raw));
    if (!parsed.success) return NextResponse.json(fallback);
    const draft: D3Draft = keepCitedClaims({ ...parsed.data, source: "gemini" }, incident.plant);
    if (draft.claims.length === 0) return NextResponse.json(fallback);
    return NextResponse.json(draft);
  } catch {
    return NextResponse.json(fallback);
  }
}
