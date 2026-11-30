import type { FloorModel } from "../view";
import type { Plant } from "../types";

export interface CopilotFocus {
  type: "pallet" | "machine" | "record" | "lot" | "order";
  id: string;
}

export interface CopilotAnswer {
  answer: string;
  focus: CopilotFocus | null;
  source: "model-state" | "gemini";
}

const PALLET_FOR_ORDER: Record<string, string> = {
  "OEM-A": "P1",
  "OEM-B": "P4",
  "OEM-C": "P6",
  "OEM-D": "P7",
  "OEM-E": "P8",
};

/**
 * Answers only from the computed incident state. Used when Gemini is not
 * configured, and as the fallback if the model returns something unusable.
 */
export function answerFromState(question: string, plant: Plant, model: FloorModel): CopilotAnswer {
  const q = question.toLowerCase();
  const order = plant.orders.find((o) => q.includes(o.id.toLowerCase()));
  const exposure = order ? model.posterior.orders.find((o) => o.orderId === order.id) : undefined;
  const top = model.posterior.hypotheses[0];
  const action = model.actions[0];

  if (q.includes("oem-c") || q.includes("r-17") || q.includes("rework")) {
    const oemc = model.posterior.orders.find((o) => o.orderId === "OEM-C");
    const latent = model.posterior.latentMarginals.find((l) => l.latentId === "Z-R17");
    const lead = latent?.options.slice().sort((a, b) => b.probability - a.probability)[0];
    const p = oemc ? oemc.p.toFixed(2) : "—";
    const ask = model.actions.find((a) => a.id === "ask-Z-R17");
    return {
      answer: `Pallet P6 holds rework batch R-17, and its parent batch was never logged. OEM-C is ${oemc?.status ?? "unscored"} at ${p}. ${
        lead ? `The rework sheet leans toward ${lead.label} (${Math.round(lead.probability * 100)}%). ` : ""
      }Asking the Line 1 supervisor settles it in about ${ask?.durationMin ?? 5} minutes.`,
      focus: { type: "pallet", id: "P6" },
      source: "model-state",
    };
  }

  if (exposure && order) {
    const pallet = PALLET_FOR_ORDER[order.id] ?? order.palletIds[0];
    const why =
      exposure.status === "clear"
        ? "It does not share a live fault path with the failed shaft at a level that justifies a hold."
        : `The leading hypothesis is ${top?.label ?? "unresolved"} at ${top ? top.probability.toFixed(2) : "—"}.`;
    return {
      answer: `${order.customer} is ${exposure.status} at ${exposure.p.toFixed(2)}. ${why} Expected defective shafts in the order: ${exposure.expectedDefectives.toFixed(1)}.`,
      focus: { type: "pallet", id: pallet },
      source: "model-state",
    };
  }

  if (q.includes("when") || q.includes("start") || q.includes("drift") || q.includes("change")) {
    return {
      answer: model.changepoint.headline,
      focus: { type: "machine", id: "M-3" },
      source: "model-state",
    };
  }

  if (q.includes("next") || q.includes("do") || q.includes("action") || q.includes("test")) {
    return {
      answer: action
        ? `Next: ${action.title}. About ${action.durationMin} minutes, ranked by expected loss avoided per minute.`
        : "No action currently reduces expected loss before the trucks leave.",
      focus: action?.type === "test" ? { type: "machine", id: "M-4" } : { type: "record", id: "REC-REWORK" },
      source: "model-state",
    };
  }

  const held = model.posterior.orders.filter((o) => o.status === "hold").map((o) => o.orderId);
  const open = model.posterior.orders.filter((o) => o.status === "undecided").map((o) => o.orderId);
  return {
    answer: `Failed part ${plant.incident.partNumber} on ${plant.incident.failedBatchId}. Hold: ${held.join(", ") || "none"}. Undecided: ${open.join(", ") || "none"}. ${model.changepoint.headline}`,
    focus: { type: "pallet", id: "P1" },
    source: "model-state",
  };
}
