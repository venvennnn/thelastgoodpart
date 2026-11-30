"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import type { AutonomyLevel } from "@/lib/agents/run";
import type { Assumptions } from "@/lib/types";

interface SettingsState {
  assumptions: Assumptions;
  autonomy: AutonomyLevel;
  setAssumptions: (next: Assumptions) => void;
  setAutonomy: (level: AutonomyLevel) => void;
  reset: () => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      assumptions: DEFAULT_ASSUMPTIONS,
      autonomy: 2,
      setAssumptions: (assumptions) => set({ assumptions }),
      setAutonomy: (autonomy) => set({ autonomy }),
      reset: () => set({ assumptions: DEFAULT_ASSUMPTIONS, autonomy: 2 }),
    }),
    {
      name: "tlgp-assumptions",
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SettingsState>;
        return {
          ...current,
          ...saved,
          assumptions: { ...DEFAULT_ASSUMPTIONS, ...(saved.assumptions ?? {}) },
          autonomy: saved.autonomy ?? current.autonomy,
        };
      },
    },
  ),
);
