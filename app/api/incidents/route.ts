import { NextResponse } from "next/server";
import { z } from "zod";
import { createDemoIncident } from "@/lib/store/memory";
import { saveIncident, toPublic } from "@/lib/store";

export const runtime = "nodejs";

const bodySchema = z.object({ seed: z.number().int().optional() });

export async function POST(request: Request) {
  const json = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  const incident = createDemoIncident();
  if (parsed.data.seed && parsed.data.seed !== 2036) {
    incident.id = `seed-${parsed.data.seed}`;
  }
  await saveIncident(incident);
  return NextResponse.json(toPublic(incident));
}
