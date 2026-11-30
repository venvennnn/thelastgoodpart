import { NextResponse } from "next/server";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import { traceabilityDebt } from "@/lib/debt/debt";
import { getOrCreateIncident } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const incident = await getOrCreateIncident(id);
  const items = traceabilityDebt({ plant: incident.plant, groundTruth: incident.groundTruth }, DEFAULT_ASSUMPTIONS);
  return NextResponse.json({
    items,
    note: "Counterfactual uses the simulator's ground truth for this demo scenario. It is not shown to the live score.",
  });
}
