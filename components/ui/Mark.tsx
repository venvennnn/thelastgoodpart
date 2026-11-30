export function Mark({ size = 28 }: { size?: number }) {
  return (
    <span
      className="flex items-center justify-center rounded-[6px] bg-accent"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </span>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-[13px] font-semibold tracking-[0.04em] text-muted">{children}</span>;
}

export function SimBadge() {
  return (
    <span className="rounded border border-[#F6D3BD] bg-accentTint px-2 py-1 font-mono text-[12px] text-accentDark">
      SIMULATED PLANT · DEMO SCENARIO
    </span>
  );
}
