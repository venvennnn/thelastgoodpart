"use client";

import Link from "next/link";
import { useSettings } from "@/components/settings/store";
import { Mark, SimBadge } from "@/components/ui/Mark";

const primary = [
  { href: (id: string) => `/incident/${id}`, label: "Floor" },
  { href: (id: string) => `/mission/${id}/agents`, label: "Agents" },
  { href: () => "/plant/early-warning", label: "Early warning" },
  { href: (id: string) => `/mission/${id}/risk`, label: "Risk map" },
  { href: (id: string) => `/mission/${id}/root-cause`, label: "Root cause" },
  { href: () => "/mesh", label: "Supply chain" },
];

const record = [
  { href: "/lineage", label: "Lineage" },
  { href: "/records", label: "Records" },
  { href: "/closure", label: "Closure" },
];

export function IncidentHeader({ id, active }: { id: string; active: string }) {
  const autonomy = useSettings((s) => s.autonomy);
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex min-h-[58px] max-w-floor flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2 sm:px-7">
        <Link href="/" className="flex items-center gap-2.5 text-ink no-underline">
          <Mark />
          <span className="text-[16px] font-semibold">The Last Good Part</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap gap-1 text-[14px]">
          {primary.map((link) => {
            const on = link.label === active;
            return (
              <Link
                key={link.label}
                href={link.href(id)}
                className={`rounded-md px-2.5 py-2.5 no-underline ${on ? "bg-[#F1F2EE] font-semibold text-ink" : "text-muted"}`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <nav aria-label="Records" className="flex flex-wrap gap-1 text-[14px] text-muted">
          {record.map((link) => (
            <Link key={link.label} href={`/incident/${id}${link.href}`} className={`px-2 py-2.5 no-underline ${link.label === active ? "font-semibold text-ink" : ""}`}>
              {link.label}
            </Link>
          ))}
          <Link href="/benchmark" className={`px-2 py-2.5 no-underline ${active === "Benchmark" ? "font-semibold text-ink" : ""}`}>Benchmark</Link>
          <Link href="/validation" className="px-2 py-2.5 no-underline">Validation</Link>
          <Link href="/settings" className="px-2 py-2.5 no-underline">Settings</Link>
        </nav>
        <span className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <span className="rounded border border-line bg-panel px-2 py-1 font-mono text-[12px] text-ink">AUTONOMY L{autonomy}</span>
          <SimBadge />
        </span>
      </div>
    </header>
  );
}
