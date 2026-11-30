"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FloorStage } from "@/components/floor/FloorStage";
import { formatDuration } from "@/lib/clock";
import type { ExposureStatus, Plant } from "@/lib/types";

export function Hero({
  orders,
  plant,
  nextAction,
}: {
  orders: { id: string; p: number; status: ExposureStatus }[];
  plant: Plant;
  nextAction: string;
}) {
  const [left, setLeft] = useState(145 * 60 * 1000);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => setLeft(145 * 60 * 1000 - (Date.now() - start)), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section id="top" className="mx-auto flex max-w-page flex-wrap items-center gap-10 px-6 py-16 sm:px-8">
      <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-[22px]">
        <span className="font-mono text-[12.5px] tracking-[0.06em] text-accentDark">AI QUALITY CONTAINMENT · AUTOMOTIVE SUPPLIERS</span>
        <h1 className="m-0 text-[42px] font-bold leading-[1.02] tracking-[-0.035em] sm:text-[64px]">
          Contain the defect.<br /><span className="text-accent">Ship the rest.</span>
        </h1>
        <p className="m-0 max-w-[500px] text-[18px] leading-relaxed text-[#4A505B]">A part fails inspection and the truck leaves in 90 minutes. The Last Good Part traces every affected batch, scores each waiting shipment and tells your team the one test, record or question that releases the most good stock.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/incident/demo" className="flex min-h-12 items-center rounded-full bg-accent px-[22px] text-[15px] font-semibold text-white no-underline">See a live incident</Link>
          <a href="#how" className="flex min-h-12 items-center rounded-full border border-[#C9CCC4] px-[22px] text-[15px] font-semibold text-ink no-underline">How it works</a>
        </div>
      </div>
      <div className="relative min-w-0 flex-[999_1_620px]">
        <FloorStage orders={orders} plant={plant} countdown={formatDuration(left)} attract />
        <div className="absolute bottom-[8%] right-[2%] flex flex-col gap-0.5 rounded-xl bg-ink px-4 py-3 text-white shadow-[0_10px_30px_rgba(22,24,29,0.18)]">
          <span className="text-[12px] text-[#B9BEC7]">Truck to OEM-A leaves in</span>
          <span className="font-mono text-[26px] font-semibold text-[#FF8A4C]">{formatDuration(left)}</span>
        </div>
        <div className="absolute left-3 top-3 z-10 flex max-w-[280px] items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 py-2.5 shadow-[0_10px_30px_rgba(22,24,29,0.08)]">
          <span className="rounded bg-ink px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">NEXT</span>
          <span className="text-[13px]">{nextAction}</span>
        </div>
      </div>
    </section>
  );
}
