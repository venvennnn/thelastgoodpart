import { formatHm } from "../clock";
import type { ExposureStatus } from "../types";
import type { Plant } from "../types";

export function reworkAskMessage(plant: Plant): string {
  const rework = plant.reworks.find((r) => r.id === "R-17");
  const qty = rework?.qty ?? 40;
  return [
    `${plant.incident.displayId} · जल्दी जवाब चाहिए`,
    `नमस्ते, रीवर्क बैच R-17 (${qty} शाफ्ट, ${plant.incident.partNumber}) — क्या ये शिफ्ट B के टूल T-14 वाले रन से आया था?`,
    `Rework batch R-17 (${qty} shafts) — did it come from Shift B's run on tool T-14?`,
    "जवाब दें / Reply: 1 = हाँ, शिफ्ट B · 2 = नहीं, शिफ्ट A · 3 = पता नहीं — रजिस्टर देखता हूँ",
    "(Voice note भी भेज सकते हैं / You can also send a voice note)",
  ].join("\n");
}

export function decisionReply(customer: string, status: ExposureStatus): string {
  if (status === "clear") {
    return `धन्यवाद! ${customer} का ऑर्डर अब भेजा जा सकता है। / Thanks! ${customer} can now ship.`;
  }
  if (status === "hold") {
    return `धन्यवाद। ${customer} होल्ड पर रहेगा। / Thanks. ${customer} stays on hold.`;
  }
  return `धन्यवाद। ${customer} अभी तय नहीं है। / Thanks. ${customer} is still undecided.`;
}

export function genericAskMessage(plant: Plant, question: string): string {
  return [
    `${plant.incident.displayId} · ${formatHm(plant.incident.detectedAt)}`,
    question,
    "जवाब दें / Reply with the number of the option, or a voice note.",
  ].join("\n");
}
