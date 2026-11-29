"use client";

import { useCallback, useEffect, useState } from "react";
import type { EvidenceItem, Plant } from "@/lib/types";

export interface IncidentPayload {
  id: string;
  createdAt: number;
  plant: Plant;
  evidence: EvidenceItem[];
  pendingAsk: { latentId: string; at: string } | null;
  signature: { name: string; at: string } | null;
}

export function useIncident(id: string) {
  const [data, setData] = useState<IncidentPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch(`/api/incidents/${id}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load the incident");
    const json = (await response.json()) as IncidentPayload;
    setData(json);
    setError(null);
    return json;
  }, [id]);

  useEffect(() => {
    let stop = false;
    load().catch((err: Error) => {
      if (!stop) setError(err.message);
    });
    const timer = setInterval(() => {
      load().catch(() => undefined);
    }, 2000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [load]);

  const post = useCallback(
    async (url: string, body: unknown) => {
      setPending(true);
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Request failed");
        if (json.plant && json.evidence) setData(json as IncidentPayload);
        return json;
      } finally {
        setPending(false);
      }
    },
    [],
  );

  return {
    data,
    error,
    pending,
    reload: load,
    postEvidence: (body: unknown) => post(`/api/incidents/${id}/evidence`, body),
    postAsk: (latentId: string) => post(`/api/incidents/${id}/ask`, { latentId }),
  };
}
