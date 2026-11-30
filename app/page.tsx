import Link from "next/link";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import { demoComparison } from "@/lib/bench/policies";
import { createPlant, initialEvidence } from "@/lib/sim/plant";
import { buildFloorModel } from "@/lib/view";
import { Hero } from "@/components/landing/Hero";
import { Mark } from "@/components/ui/Mark";

export const dynamic = "force-static";

const SQUARE = { exposed: "#D92D20", good: "#9AA0A8", shipped: "#1D6FD1" };

export default function LandingPage() {
  const comparison = demoComparison(DEFAULT_ASSUMPTIONS);
  const { plant } = createPlant(2036);
  const model = buildFloorModel(plant, initialEvidence(plant), DEFAULT_ASSUMPTIONS, () => 180);
  const orders = model.posterior.orders.map((o) => ({ id: o.orderId, p: o.p, status: o.status }));
  const next = model.actions[0];

  return (
    <div className="bg-white text-ink">
      <header className="border-b border-linen">
        <div className="mx-auto flex min-h-[68px] max-w-page flex-wrap items-center gap-7 px-6 sm:px-8">
          <a href="#top" className="flex items-center gap-2.5 text-ink no-underline">
            <Mark size={30} />
            <span className="text-[17px] font-semibold tracking-[-0.01em]">The Last Good Part</span>
          </a>
          <nav aria-label="Sections" className="flex flex-wrap gap-1 text-[14px]">
            <a href="#how" className="px-3 py-2.5 text-[#4A505B] no-underline">How it works</a>
            <a href="#actions" className="px-3 py-2.5 text-[#4A505B] no-underline">Next best action</a>
            <a href="#pilot" className="px-3 py-2.5 text-[#4A505B] no-underline">Pilot</a>
          </nav>
          <Link href="/incident/demo" className="flex min-h-11 items-center gap-2 rounded-full bg-ink px-[18px] text-[14px] font-semibold text-white no-underline sm:ml-auto">
            <span className="h-2 w-2 rounded-full bg-[#FF6B5C]" />Open live incident
          </Link>
        </div>
      </header>

      <Hero orders={orders} plant={plant} nextAction={next ? `${next.title}` : "Rank the next action"} />

      <section className="border-y border-linen bg-panel">
        <div className="mx-auto flex max-w-page flex-col gap-8 px-6 py-16 sm:px-8">
          <h2 className="m-0 max-w-[760px] text-[36px] font-semibold leading-tight tracking-[-0.02em]">When a defect is found, plants usually pick one of three bad options.</h2>
          <div className="grid gap-5 md:grid-cols-3">
            <Problem n="01 · HOLD EVERYTHING" title="Good stock locked in quarantine" body="Every order that shares a lot or a shift is stopped. Trucks leave late and customers ask why." />
            <Problem n="02 · GUESS" title="A defect escapes to the customer" body="Ad-hoc sampling releases the wrong pallet, and the defect turns up at the OEM’s assembly line." />
            <Problem n="03 · CHASE RECORDS" title="The answer is in a paper register" body="Rework sheets, packing lists and handover notes are scattered. The clock runs while people search." />
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto flex max-w-page flex-col gap-9 px-6 py-20 sm:px-8">
        <div className="flex flex-col gap-2.5">
          <span className="font-mono text-[12.5px] tracking-[0.06em] text-accentDark">HOW IT WORKS</span>
          <h2 className="m-0 text-[40px] font-semibold leading-tight tracking-[-0.02em]">From a failed part to a release decision.</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Step n="STEP 1" title="Read the records you already have" body="ERP exports, tool-change logs, scanned rework sheets and packing-list photos. An AI agent extracts each link and keeps its source." />
          <Step n="STEP 2" title="Trace the lineage" body="Steel lot → machine, tool and shift → batch → pallet → order. Splits, merges and rework included, and missing records shown as gaps." />
          <Step n="STEP 3" title="Score every waiting order" body="Bayesian fault attribution gives each order a probability of carrying the defect, and separates real exposure from holds caused by missing records." />
          <Step n="STEP 4" title="Rank the next move against the clock" body="Each action is ranked by expected cost saved per minute before dispatch. Every result updates every score." accent />
        </div>
      </section>

      <section id="actions" className="bg-ink text-[#F3F4F1]">
        <div className="mx-auto flex max-w-page flex-wrap items-center gap-12 px-6 py-20 sm:px-8">
          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-[18px]">
            <span className="font-mono text-[12.5px] tracking-[0.06em] text-[#FF8A4C]">ONE QUEUE FOR EVERY KIND OF EVIDENCE</span>
            <h2 className="m-0 text-[40px] font-semibold leading-tight tracking-[-0.02em]">Test a part. Fetch a record. Ask a person.</h2>
            <p className="m-0 text-[17px] leading-relaxed text-[#B9BEC7]">Sometimes the fastest evidence isn’t at the inspection bench. It’s in a supervisor’s memory or a paper register. The Last Good Part ranks all three kinds of action together, and asks the shop floor on WhatsApp, in Hindi or English, by text or voice.</p>
            <div className="flex flex-col gap-2.5">
              <ActionRow tag="TEST" text="Measure a retained shaft from Line 2 to rule material in or out" />
              <ActionRow tag="FETCH" text="Pull the packing list for pallet P9 from the dispatch bay" />
              <ActionRow tag="ASK" text="Which shift did rework batch R-17 come from?" />
            </div>
          </div>
          <div className="flex min-w-0 flex-[1_1_360px] justify-center">
            <div className="flex w-[340px] max-w-full flex-col gap-2.5 rounded-[28px] bg-[#ECE8E1] px-3.5 pb-[22px] pt-[18px] text-ink shadow-[0_30px_60px_rgba(0,0,0,0.35)]">
              <div className="flex items-center gap-2.5 px-1 pb-2">
                <Mark size={34} />
                <span className="text-[14px] font-semibold">Quality Desk</span>
              </div>
              <div className="flex max-w-[270px] flex-col gap-1.5 self-start rounded-[4px_12px_12px_12px] bg-white px-3 py-2.5">
                <span className="font-deva text-[15px] leading-relaxed">रीवर्क बैच <strong>R-17</strong> — क्या ये शिफ्ट B के टूल T-14 वाले रन से आया था?</span>
                <span className="text-[12px] text-muted">Did rework R-17 come from Shift B on tool T-14?</span>
              </div>
              <div className="flex max-w-[240px] flex-col gap-1 self-end rounded-[12px_4px_12px_12px] bg-[#DCEBD9] px-3 py-2.5">
                <span className="font-deva text-[14px]">“नहीं, R-17 सुबह शिफ्ट A का है।”</span>
                <span className="text-[11px] text-[#4A505B]">Voice note · transcribed</span>
              </div>
              <div className="self-start rounded-[4px_12px_12px_12px] bg-white px-3 py-2.5 text-[13px]">OEM-C is clear to ship.</div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-page flex-col gap-7 px-6 py-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2.5">
            <span className="font-mono text-[12.5px] tracking-[0.06em] text-accentDark">SAME INCIDENT, TWO RULES</span>
            <h2 className="m-0 text-[40px] font-semibold leading-tight tracking-[-0.02em]">Hold what’s exposed. Not everything nearby.</h2>
          </div>
          <span className="font-mono text-[12px] text-faint">Demo scenario · each square = {comparison.squareShafts} shafts</span>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Rule title="Hold everything sharing a lot or shift" held={comparison.baselineHeld} squares={comparison.baseline} />
          <Rule title="With The Last Good Part" held={comparison.oursHeld} squares={comparison.ours} accent />
        </div>
        <div className="flex flex-wrap gap-5 text-[13px] text-[#4A505B]">
          <Key color={SQUARE.exposed} label="Held, truly exposed" />
          <Key color={SQUARE.good} label="Held, good stock" />
          <Key color={SQUARE.shipped} label="Shipped" />
        </div>
        <p className="m-0 font-mono text-[12px] text-faint">Computed on demo seed 2036. Hold-all keeps {comparison.baselineHeld.toLocaleString("en-US")} shafts. After the ranked actions, {comparison.oursHeld.toLocaleString("en-US")} stay held. Simulated plant.</p>
      </section>

      <section className="border-y border-linen bg-panel">
        <div className="mx-auto grid max-w-page gap-7 px-6 py-[72px] sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
          <Feature title="Honest about missing data" body="An unlogged rework batch isn’t ignored or assumed away. It’s scored as uncertainty, and the record that would resolve it is named." />
          <Feature title="Evidence behind every score" body="Click any pallet to see the exact records, tests and replies that put it on hold or let it ship." />
          <Feature title="8D containment, drafted" body="At closure, the decision log becomes a customer containment notice and the D3 section of your 8D, ready for sign-off." />
          <Feature title="Traceability debt" body="Each incident shows which logging gaps cost the most quarantine time, so you know what to fix first." />
          <Feature title="Learns every incident" body="Closed incidents update how often tools wear, lots fail and rework goes unlogged in your plant." />
          <Feature title="No new systems" body="Starts on the exports, scans and Excel files you already keep. No MES replacement, no new sensors." />
        </div>
      </section>

      <section id="pilot" className="mx-auto flex max-w-page flex-col gap-8 px-6 py-20 sm:px-8">
        <div className="flex flex-col gap-2.5">
          <span className="font-mono text-[12.5px] tracking-[0.06em] text-accentDark">PILOT → 2036</span>
          <h2 className="m-0 text-[40px] font-semibold leading-tight tracking-[-0.02em]">Starting in Pithampur. Built for the whole supply chain.</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Phase kicker="NOW" title="Pilot plants" body="Auto-component suppliers in the Pithampur corridor near Indore." accent />
          <Phase kicker="NEXT" title="Plant learning" body="Priors that sharpen with every closed incident." />
          <Phase kicker="THEN" title="Multi-plant" body="Shared fault libraries and inline inspection feeds." />
          <Phase kicker="2036" title="Cross-company containment" body="A Tier-2 shares signed exposure evidence, and the OEM finds the exact vehicles in minutes." dark />
        </div>
      </section>

      <section className="mx-auto max-w-page px-6 pb-[72px] sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[20px] border border-[#F6D3BD] bg-accentTint px-8 py-12 sm:px-10">
          <div className="flex max-w-[640px] flex-col gap-2">
            <h2 className="m-0 text-[34px] font-semibold leading-tight tracking-[-0.02em]">Run an incident yourself.</h2>
            <p className="m-0 text-[16px] leading-relaxed text-[#4A505B]">Record a test result, answer the supervisor’s question, and watch the pallets clear on a simulated plant floor.</p>
          </div>
          <Link href="/incident/demo" className="flex min-h-[52px] items-center rounded-full bg-ink px-[26px] text-[16px] font-semibold text-white no-underline">Open live incident</Link>
        </div>
      </section>

      <footer className="border-t border-linen">
        <div className="mx-auto flex max-w-page flex-wrap justify-between gap-3 px-6 py-6 text-[13px] text-muted sm:px-8">
          <span>The Last Good Part · Build 2036 · Frontier 04, Manufacturing Renaissance</span>
          <a href="https://github.com/venvennnn/thelastgoodpart">GitHub</a>
        </div>
      </footer>
    </div>
  );
}

function Problem({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-panel border border-line bg-white p-6">
      <span className="font-mono text-[12px] text-hold-text">{n}</span>
      <span className="text-[20px] font-semibold">{title}</span>
      <span className="text-[15px] leading-relaxed text-[#4A505B]">{body}</span>
    </div>
  );
}

function Step({ n, title, body, accent }: { n: string; title: string; body: string; accent?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 rounded-panel border p-[22px] ${accent ? "border-[#F6D3BD] bg-[#FFF8F3]" : "border-line"}`}>
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${accent ? "bg-accent text-white" : "bg-[#F1F2EE]"}`}>{n === "STEP 4" ? "4" : n.slice(-1)}</span>
      <span className={`font-mono text-[12px] ${accent ? "text-accentDark" : "text-faint"}`}>{n}</span>
      <span className="text-[19px] font-semibold">{title}</span>
      <span className="text-[14.5px] leading-relaxed text-[#4A505B]">{body}</span>
    </div>
  );
}

function ActionRow({ tag, text }: { tag: string; text: string }) {
  return (
    <div className="flex items-baseline gap-3.5">
      <span className="rounded bg-[#F3F4F1] px-2 py-0.5 font-mono text-[12px] font-semibold text-ink">{tag}</span>
      <span className="text-[15px] text-[#E6E8EB]">{text}</span>
    </div>
  );
}

function Rule({ title, held, squares, accent }: { title: string; held: number; squares: { tone: "exposed" | "good" | "shipped" }[]; accent?: boolean }) {
  return (
    <div className={`flex flex-col gap-4 rounded-panel border p-6 ${accent ? "border-[#F6D3BD] bg-[#FFF8F3]" : "border-line"}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[16px] font-semibold">{title}</span>
        <span className={`font-mono text-[22px] font-semibold ${accent ? "text-accentDark" : ""}`}>{held.toLocaleString("en-US")} held</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {squares.map((square, i) => <span key={i} className="h-[22px] w-[22px] rounded-[5px]" style={{ background: SQUARE[square.tone] }} />)}
      </div>
    </div>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-[3px]" style={{ background: color }} />{label}</span>;
}

function Feature({ title, body }: { title: string; body: string }) {
  return <div className="flex flex-col gap-2"><span className="text-[18px] font-semibold">{title}</span><span className="text-[14.5px] leading-relaxed text-[#4A505B]">{body}</span></div>;
}

function Phase({ kicker, title, body, accent, dark }: { kicker: string; title: string; body: string; accent?: boolean; dark?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5 border-t-[3px] pt-4" style={{ borderColor: accent ? "#E8590C" : dark ? "#16181D" : "#C9CCC4" }}>
      <span className="font-mono text-[12px]" style={{ color: accent ? "#B4470A" : dark ? "#16181D" : "#7A818B" }}>{kicker}</span>
      <span className="text-[17px] font-semibold">{title}</span>
      <span className="text-[14px] leading-relaxed text-[#4A505B]">{body}</span>
    </div>
  );
}
