import { NextResponse } from "next/server";
import { z } from "zod";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import { initialEvidence } from "@/lib/sim/plant";
import { getOrCreateIncident, saveIncident, toPublic } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("reset") }),
  z.object({ type: z.literal("test"), sampleId: z.string(), pass: z.boolean() }),
  z.object({ type: z.literal("answer"), latentId: z.string(), optionId: z.string(), rawText: z.string().optional() }),
  z.object({ type: z.literal("record"), latentId: z.string(), optionId: z.string() }),
]);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid evidence" }, { status: 400 });
  const incident = await getOrCreateIncident(id);
  const at = new Date().toISOString();
  const body = parsed.data;
  if (body.type === "reset") {
    incident.evidence = initialEvidence(incident.plant);
    incident.pendingAsk = undefined;
    incident.signature = undefined;
  } else if (body.type === "test") {
    const sample = incident.plant.samples.find((s) => s.id === body.sampleId);
    if (!sample) return NextResponse.json({ error: "Unknown sample" }, { status: 400 });
    incident.evidence.push({
      id: `ev-${Date.now()}`,
      type: "test",
      sampleId: sample.id,
      batchId: sample.batchId,
      pass: body.pass,
      at,
    });
  } else if (body.type === "answer") {
    const latent = incident.plant.latents.find((l) => l.id === body.latentId);
    if (!latent?.options.some((o) => o.id === body.optionId)) {
      return NextResponse.json({ error: "Unknown answer" }, { status: 400 });
    }
    incident.evidence.push({
      id: `ev-${Date.now()}`,
      type: "answer",
      latentId: latent.id,
      optionId: body.optionId,
      reliability: DEFAULT_ASSUMPTIONS.supervisorReliability,
      at,
      rawText: body.rawText,
    });
    incident.pendingAsk = undefined;
  } else {
    const latent = incident.plant.latents.find((l) => l.id === body.latentId);
    if (!latent?.options.some((o) => o.id === body.optionId)) {
      return NextResponse.json({ error: "Unknown record value" }, { status: 400 });
    }
    incident.evidence.push({
      id: `ev-${Date.now()}`,
      type: "record",
      latentId: latent.id,
      optionId: body.optionId,
      at,
      recordId: latent.recordId,
    });
  }
  await saveIncident(incident);
  return NextResponse.json(toPublic(incident));
}
