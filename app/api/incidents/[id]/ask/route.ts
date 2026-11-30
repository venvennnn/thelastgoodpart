import { NextResponse } from "next/server";
import twilio from "twilio";
import { z } from "zod";
import { getOrCreateIncident, saveIncident } from "@/lib/store";
import { genericAskMessage, reworkAskMessage } from "@/lib/whatsapp/message";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ latentId: z.string() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  const incident = await getOrCreateIncident(id);
  const latent = incident.plant.latents.find((l) => l.id === parsed.data.latentId);
  if (!latent) return NextResponse.json({ error: "Unknown question" }, { status: 400 });
  const message = latent.id === "Z-R17" ? reworkAskMessage(incident.plant) : genericAskMessage(incident.plant, latent.label);
  incident.pendingAsk = { latentId: latent.id, at: new Date().toISOString() };
  await saveIncident(incident);

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const to = process.env.SUPERVISOR_WHATSAPP_TO;
  if (!sid || !token || !from || !to) {
    return NextResponse.json({ sent: false, reason: "Twilio not configured", message });
  }
  const client = twilio(sid, token);
  const result = await client.messages.create({ from, to, body: message });
  return NextResponse.json({ sent: true, sid: result.sid, message });
}
