import { NextResponse } from "next/server";
import twilio from "twilio";
import { z } from "zod";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import { bocpd } from "@/lib/changepoint/bocpd";
import { infer } from "@/lib/infer/posterior";
import { generateJson, geminiConfigured } from "@/lib/llm";
import { loadIncident, saveIncident, type StoredIncident } from "@/lib/store";
import { memoryGet } from "@/lib/store/memory";
import { decisionReply } from "@/lib/whatsapp/message";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function twiml(message: string): NextResponse {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`;
  return new NextResponse(xml, { headers: { "Content-Type": "text/xml" } });
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function findPending(): Promise<StoredIncident | null> {
  const demo = (await loadIncident("demo")) ?? memoryGet("demo");
  if (demo?.pendingAsk) return demo;
  return demo;
}

export async function POST(request: Request) {
  const form = await request.formData();
  const params: Record<string, string> = {};
  form.forEach((value, key) => {
    if (typeof value === "string") params[key] = value;
  });
  const token = process.env.TWILIO_AUTH_TOKEN;
  const signature = request.headers.get("x-twilio-signature") ?? "";
  if (!token) return twiml("Webhook is not configured.");
  const url = `${process.env.PUBLIC_BASE_URL ?? new URL(request.url).origin}/api/whatsapp/webhook`;
  const valid = twilio.validateRequest(token, signature, url, params);
  if (!valid) return new NextResponse("Invalid signature", { status: 403 });

  const incident = await findPending();
  if (!incident?.pendingAsk) return twiml("No open question on the incident.");
  const latent = incident.plant.latents.find((l) => l.id === incident.pendingAsk?.latentId);
  if (!latent) return twiml("That question is no longer open.");

  let text = (params.Body ?? "").trim();
  const mediaUrl = params.MediaUrl0;
  const mediaType = params.MediaContentType0 ?? "";
  if (mediaUrl && mediaType.startsWith("audio") && geminiConfigured()) {
    text = await transcribe(mediaUrl, mediaType, text);
  }
  const optionId = await classify(text, latent.options.map((o) => ({ id: o.id, label: o.label })));
  if (!optionId) {
    return twiml("समझ नहीं आया। 1, 2, या 3 भेजें। / I couldn't tell. Reply 1, 2, or 3.");
  }
  incident.evidence.push({
    id: `ev-wa-${Date.now()}`,
    type: "answer",
    latentId: latent.id,
    optionId,
    reliability: DEFAULT_ASSUMPTIONS.supervisorReliability,
    at: new Date().toISOString(),
    rawText: text,
  });
  incident.pendingAsk = undefined;
  await saveIncident(incident);

  const cp = bocpd(
    incident.plant.gauges.map((g) => ({ t: g.t, value: g.deviationMm })),
    DEFAULT_ASSUMPTIONS.bocpdRunLength,
  );
  const posterior = infer(incident.plant, incident.evidence, DEFAULT_ASSUMPTIONS, cp);
  const oemc = posterior.orders.find((o) => o.orderId === "OEM-C");
  return twiml(decisionReply("OEM-C", oemc?.status ?? "undecided"));
}

async function transcribe(mediaUrl: string, mimeType: string, fallback: string): Promise<string> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return fallback;
  const response = await fetch(mediaUrl, {
    headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}` },
  });
  if (!response.ok) return fallback;
  const data = Buffer.from(await response.arrayBuffer()).toString("base64");
  try {
    const raw = await generateJson(
      'Transcribe this voice note. Return {"transcript": string}.',
      [{ mimeType, data }],
    );
    const parsed = z.object({ transcript: z.string() }).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.transcript : fallback;
  } catch {
    return fallback;
  }
}

async function classify(text: string, options: { id: string; label: string }[]): Promise<string | null> {
  const trimmed = text.trim().toLowerCase();
  if (trimmed === "3" || trimmed.includes("पता नहीं") || trimmed.includes("don't know") || trimmed.includes("dont know")) return null;
  const numbered = trimmed.match(/^[12]/);
  if (numbered) return options[Number(numbered[0]) - 1]?.id ?? null;
  if (/(shift a|शिफ्ट a|सुबह|नहीं|nahi|no\b)/i.test(text) && options[1]) return options[1].id;
  if (/(shift b|शिफ्ट b|हाँ|haan|yes\b)/i.test(text) && options[0]) return options[0].id;
  if (!geminiConfigured()) return null;
  try {
    const raw = await generateJson(
      `Map the reply to one option. If it is unclear, use null. Return {"optionId": string | null, "confidence": number}. Options: ${JSON.stringify(options)}. Reply: ${text}`,
    );
    const parsed = z.object({ optionId: z.string().nullable(), confidence: z.number() }).safeParse(JSON.parse(raw));
    if (!parsed.success || parsed.data.confidence < 0.6) return null;
    if (parsed.data.optionId && options.some((o) => o.id === parsed.data.optionId)) return parsed.data.optionId;
    return null;
  } catch {
    return null;
  }
}
