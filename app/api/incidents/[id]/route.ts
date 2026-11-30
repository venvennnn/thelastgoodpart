import { NextResponse } from "next/server";
import { getOrCreateIncident, toPublic } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const incident = await getOrCreateIncident(id);
  return NextResponse.json(toPublic(incident));
}
