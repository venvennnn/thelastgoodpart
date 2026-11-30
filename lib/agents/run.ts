import { formatHm } from "../clock";
import type { EvidenceItem, Plant } from "../types";
import type { Posterior } from "../infer/posterior";
import type { RankedAction } from "../voi/rank";

export type AutonomyLevel = 1 | 2 | 3 | 4;
export type AgentId = "investigator" | "evidence" | "shopfloor" | "customer" | "learning";
export type AgentStatus = "working" | "waiting" | "needs-you" | "idle";

export interface AgentUnit {
  id: AgentId;
  name: string;
  task: string;
  engine: string;
  status: AgentStatus;
}

export interface HandoffEvent {
  t: string;
  from: string;
  to?: string;
  text: string;
}

export interface ReleaseCard {
  orderId: string;
  qty: number;
  pallets: string;
  p: number;
  mode: "suggest" | "approve" | "auto";
}

export interface AgentSnapshot {
  units: AgentUnit[];
  feed: HandoffEvent[];
  release: ReleaseCard | null;
}

export function agentSnapshot(
  plant: Plant,
  evidence: EvidenceItem[],
  posterior: Posterior,
  actions: RankedAction[],
  autonomy: AutonomyLevel,
): AgentSnapshot {
  const open = posterior.orders.filter((order) => order.status !== "clear");
  const clear = posterior.orders.filter((order) => order.status === "clear");
  const top = actions[0];
  const ask = actions.find((action) => action.type === "ask");
  const test = actions.find((action) => action.type === "test");
  const answered = evidence.some((item) => item.type === "answer");
  const tested = evidence.some((item) => item.type === "test");
  const hypotheses = posterior.hypotheses.filter((h) => h.probability > 0.02).length;

  const investigator: AgentUnit = {
    id: "investigator",
    name: "Investigator",
    engine: "Bayesian engine · value-per-minute ranking",
    status: open.length ? "working" : "idle",
    task: open.length
      ? top
        ? `Next: ${top.title}`
        : "No action still changes a decision"
      : "Every order is clear",
  };

  const evidenceAgent: AgentUnit = {
    id: "evidence",
    name: "Evidence",
    engine: "Test likelihoods · gauge photo when a key is set",
    status: tested ? "idle" : test && autonomy >= 2 ? "working" : "idle",
    task: tested ? "Latest test is in the evidence log" : test ? test.title : "No retained sample splits the hypotheses",
  };

  const shopfloor: AgentUnit = {
    id: "shopfloor",
    name: "Shop-floor",
    engine: "WhatsApp · Hindi and English",
    status: answered ? "idle" : ask && autonomy >= 2 ? "waiting" : "idle",
    task: answered ? "A reply is already in the log" : ask ? ask.title : "Nothing to ask",
  };

  const releaseOrder = clear[0] ?? null;
  const customer: AgentUnit = {
    id: "customer",
    name: "Customer",
    engine: "Notice drafted only from the evidence log",
    status: releaseOrder ? "needs-you" : "idle",
    task: releaseOrder ? `Release note ready for ${releaseOrder.orderId}` : "No order is clear to ship yet",
  };

  const learning: AgentUnit = {
    id: "learning",
    name: "Learning",
    engine: "Plant priors · federated average on close",
    status: "idle",
    task: open.length ? "Idle until the incident closes" : "Ready to update priors when you close",
  };

  const feed: HandoffEvent[] = [
    {
      t: formatHm(plant.incident.detectedAt),
      from: "Investigator",
      text: `Opened ${plant.incident.displayId}. ${hypotheses} hypotheses above 0.02, ${open.length} orders not clear.`,
    },
  ];
  if (test) {
    feed.push({
      t: formatHm(plant.incident.detectedAt),
      from: "Investigator",
      to: "Evidence",
      text: `Plan: ${test.title}. About ${test.durationMin} min.`,
    });
  }
  if (ask) {
    feed.push({
      t: formatHm(plant.incident.detectedAt),
      from: "Investigator",
      to: "Shop-floor",
      text: ask.title,
    });
  }
  for (const item of evidence) {
    if (item.type === "test") {
      const orderBits = posterior.orders
        .filter((order) => order.status === "clear")
        .map((order) => order.orderId)
        .join(", ");
      feed.push({
        t: formatHm(item.at),
        from: "Evidence",
        text: `${item.sampleId} recorded ${item.pass ? "PASS" : "FAIL"}.${orderBits ? ` Clear now: ${orderBits}.` : ""}`,
      });
    }
    if (item.type === "answer") {
      feed.push({
        t: formatHm(item.at),
        from: "Shop-floor",
        text: `Reply recorded for ${item.latentId}: ${item.optionId}.`,
      });
    }
    if (item.type === "record") {
      feed.push({
        t: formatHm(item.at),
        from: "Evidence",
        text: `Record ${item.recordId ?? item.latentId} collapsed ${item.latentId} to ${item.optionId}.`,
      });
    }
  }
  if (releaseOrder) {
    feed.push({
      t: formatHm(evidence[evidence.length - 1]?.at ?? plant.incident.detectedAt),
      from: "Customer",
      text: `Drafted a release note for ${releaseOrder.orderId} (${releaseOrder.qty} shafts).`,
    });
  }

  const release: ReleaseCard | null = releaseOrder
    ? {
        orderId: releaseOrder.orderId,
        qty: releaseOrder.qty,
        pallets: plant.orders.find((o) => o.id === releaseOrder.orderId)?.palletIds.join("–") ?? "",
        p: releaseOrder.p,
        mode: autonomy >= 3 ? "auto" : autonomy === 1 ? "suggest" : "approve",
      }
    : null;

  return { units: [investigator, evidenceAgent, shopfloor, customer, learning], feed, release };
}
