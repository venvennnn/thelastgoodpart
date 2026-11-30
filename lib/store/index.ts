import { Redis } from "@upstash/redis";
import { createDemoIncident, memoryGet, memorySave, publicIncident, type StoredIncident } from "./memory";

function redis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

const key = (id: string) => `incident:${id}`;

export async function loadIncident(id: string): Promise<StoredIncident | null> {
  const client = redis();
  if (!client) return memoryGet(id);
  const raw = await client.get<StoredIncident>(key(id));
  return raw ?? null;
}

export async function saveIncident(incident: StoredIncident): Promise<void> {
  const client = redis();
  if (!client) {
    memorySave(incident);
    return;
  }
  await client.set(key(incident.id), incident);
}

export async function getOrCreateIncident(id: string): Promise<StoredIncident> {
  const existing = await loadIncident(id);
  if (existing) return existing;
  const created = createDemoIncident();
  if (id !== "demo") {
    created.id = id;
    created.plant = { ...created.plant, incident: { ...created.plant.incident, displayId: `INC-${id.slice(0, 6).toUpperCase()}` } };
  }
  await saveIncident(created);
  return created;
}

export function toPublic(incident: StoredIncident) {
  return publicIncident(incident);
}

export type { StoredIncident };
