import { NextResponse } from "next/server";
import { z } from "zod";
import { assumptionsSchema, DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import { answerFromState } from "@/lib/copilot/local";
import { generateJson, geminiConfigured } from "@/lib/llm";
import { getOrCreateIncident } from "@/lib/store";
import { buildFloorModel } from "@/lib/view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const bodySchema = z.object({
  incidentId: z.string().default("demo"),
  question: z.string().min(1).max(500),
  assumptions: assumptionsSchema.optional(),
});

const answerSchema = z.object({
  answer: z.string().min(1).max(1200),
  focus: z
    .object({
      type: z.enum(["pallet", "machine", "record", "lot", "order"]),
      id: z.string(),
    })
    .nullable(),
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid question" }, { status: 400 });
  const incident = await getOrCreateIncident(parsed.data.incidentId);
  const assumptions = parsed.data.assumptions ?? DEFAULT_ASSUMPTIONS;
  const detected = incident.createdAt;
  const model = buildFloorModel(
    incident.plant,
    incident.evidence,
    assumptions,
    (orderId) => {
      const order = incident.plant.orders.find((o) => o.id === orderId);
      if (!order) return 0;
      const wall = detected + (Date.parse(order.dispatchAt) - Date.parse(incident.plant.incident.detectedAt));
      return (wall - Date.now()) / 60000;
    },
    new Date().toISOString(),
  );
  const local = answerFromState(parsed.data.question, incident.plant, model);
  if (!geminiConfigured()) {
    return NextResponse.json({ ...local, note: "LLM not configured — answered from the live model state." });
  }

  const state = {
    question: parsed.data.question,
    orders: model.posterior.orders.map((o) => ({
      id: o.orderId,
      p: Number(o.p.toFixed(3)),
      status: o.status,
      expectedDefectives: Number(o.expectedDefectives.toFixed(2)),
    })),
    hypotheses: model.posterior.hypotheses.slice(0, 5).map((h) => ({ label: h.label, p: Number(h.probability.toFixed(3)) })),
    changepoint: model.changepoint.headline,
    actions: model.actions.slice(0, 4).map((a) => ({ id: a.id, type: a.type, title: a.title, minutes: a.durationMin })),
    pallets: { "OEM-A": "P1", "OEM-B": "P4", "OEM-C": "P6", "OEM-D": "P7", "OEM-E": "P8" },
  };
  try {
    const raw = await generateJson(
      `You are the quality copilot on a simulated plant. Answer the question using ONLY the JSON state. Do not invent numbers. Return {"answer": string, "focus": {"type": "pallet"|"machine"|"record"|"lot"|"order", "id": string} | null}. If the question is about OEM-C or rework R-17, focus pallet P6.\n${JSON.stringify(state)}`,
    );
    const answer = answerSchema.safeParse(JSON.parse(raw));
    if (!answer.success) return NextResponse.json({ ...local, note: "Model reply failed validation — used the live state." });
    return NextResponse.json({ ...answer.data, source: "gemini" });
  } catch {
    return NextResponse.json({ ...local, note: "LLM call failed — answered from the live model state." });
  }
}
