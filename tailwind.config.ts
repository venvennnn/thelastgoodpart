import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#16181D",
        muted: "#5B616B",
        faint: "#7A818B",
        panel: "#F7F8F6",
        line: "#E3E5E0",
        linen: "#ECEDE8",
        accent: "#E8590C",
        accentDark: "#B4470A",
        accentTint: "#FFF4EC",
        hold: { stroke: "#D92D20", fill: "#FDE3E0", text: "#B42318" },
        undecided: { stroke: "#D98E04", fill: "#FFF1D1", text: "#8A5A00" },
        clear: { stroke: "#1D6FD1", fill: "#DCEBFB", text: "#1D5FA0" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
        deva: ["var(--font-deva)", "var(--font-sans)", "sans-serif"],
      },
      borderRadius: {
        panel: "14px",
      },
      maxWidth: {
        page: "1240px",
        floor: "1400px",
      },
    },
  },
  plugins: [],
};

export default config;
