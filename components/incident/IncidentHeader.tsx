import Link from "next/link";
import { Mark, SimBadge } from "@/components/ui/Mark";

const links = [
  { href: "", label: "Floor" },
  { href: "/lineage", label: "Lineage" },
  { href: "/records", label: "Records" },
  { href: "/closure", label: "Closure" },
];

export function IncidentHeader({ id, active }: { id: string; active: string }) {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex min-h-[58px] max-w-floor flex-wrap items-center gap-x-6 gap-y-2 px-5 py-2 sm:px-7">
        <Link href="/" className="flex items-center gap-2.5 text-ink no-underline">
          <Mark />
          <span className="text-[16px] font-semibold">The Last Good Part</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap gap-1 text-[14px]">
          {links.map((link) => {
            const on = link.label === active;
            return (
              <Link
                key={link.label}
                href={`/incident/${id}${link.href}`}
                className={`rounded-md px-3 py-2.5 no-underline ${on ? "bg-[#F1F2EE] font-semibold text-ink" : "text-muted"}`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <nav aria-label="More" className="flex flex-wrap gap-1 text-[14px] text-muted">
          <Link href="/benchmark" className="px-2 py-2.5 no-underline">Benchmark</Link>
          <Link href="/validation" className="px-2 py-2.5 no-underline">Validation</Link>
          <Link href="/settings" className="px-2 py-2.5 no-underline">Settings</Link>
        </nav>
        <span className="sm:ml-auto">
          <SimBadge />
        </span>
      </div>
    </header>
  );
}
