"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import type { Assumptions } from "@/lib/types";

interface SettingsState {
  assumptions: Assumptions;
  setAssumptions: (next: Assumptions) => void;
  reset: () => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      assumptions: DEFAULT_ASSUMPTIONS,
      setAssumptions: (assumptions) => set({ assumptions }),
      reset: () => set({ assumptions: DEFAULT_ASSUMPTIONS }),
    }),
    { name: "tlgp-assumptions" },
  ),
);
