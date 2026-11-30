"use client";

import { useMemo } from "react";
import { useIncident } from "@/components/incident/useIncident";
import { useSettings } from "@/components/settings/store";
import { buildMesh } from "@/lib/mesh/mesh";
import { buildFloorModel } from "@/lib/view";

export function MeshScreen() {
  const { data, error } = useIncident("demo");
  const assumptions = useSettings((s) => s.assumptions);
  const mesh = useMemo(() => {
    if (!data) return null;
    const model = buildFloorModel(data.plant, data.evidence, assumptions, () => 120, data.plant.incident.detectedAt);
    const material = model.posterior.hypotheses.find((h) => h.kind === "material");
    const exposed = model.posterior.orders.filter((o) => o.status !== "clear").reduce((s, o) => s + o.qty, 0);
    return {
      model,
      mesh: buildMesh({
        exposure: material?.probability ?? 0,
        exposedShafts: exposed,
        issuedAt: data.plant.incident.detectedAt,
      }),
      exposed,
    };
  }, [data, assumptions]);

  if (error) return <p className="px-6 py-8 text-hold-text">{error}</p>;
  if (!data || !mesh) return <p className="px-6 py-8 text-muted">Loading the mesh…</p>;
  const { packet, companies, federated, vehicles, inspectCount, shaftsPerVehicle } = mesh.mesh;

  return (
    <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-5 sm:px-7">
      <div>
        <p className="m-0 font-mono text-[12px] text-accentDark">2036 · SUPPLY-CHAIN MESH · L4 · SIMULATED</p>
        <h1 className="m-0 mt-1 text-[30px] font-semibold tracking-[-0.02em]">One defect. Five companies. Contained in minutes.</h1>
        <p className="m-0 mt-1 max-w-3xl text-[14px] text-muted">The companies, the failure counts, and the vehicle list are simulated. The Ed25519 signature is real and checked in the browser.</p>
      </div>

      <section>
        <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">CONTAINMENT MESH</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {companies.map((company) => (
            <article key={company.id} className="rounded-panel border border-line bg-white p-3">
              <p className="m-0 font-mono text-[11px] text-muted">{company.tier}</p>
              <p className="m-0 text-[15px] font-semibold">{company.name}</p>
              <p className="m-0 mt-1 text-[13px] text-muted">{company.role}</p>
              <p className="m-0 mt-2 break-all font-mono text-[10px] text-faint">{company.publicKey.slice(0, 24)}…</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-panel border border-line bg-white p-4">
        <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">SIGNED EXPOSURE EVIDENCE</p>
        <p className="m-0 mt-1 text-[14px]">The receiver checks the signature before acting. Raw gauges do not cross the boundary.</p>
        <dl className="mt-3 grid gap-2 font-mono text-[13px] sm:grid-cols-2">
          <div><dt className="text-muted">Lot</dt><dd className="m-0">{packet.packet.lot}</dd></div>
          <div><dt className="text-muted">Finding</dt><dd className="m-0">{packet.packet.finding}</dd></div>
          <div><dt className="text-muted">Exposure P(material)</dt><dd className="m-0">{packet.packet.exposure.toFixed(3)}</dd></div>
          <div><dt className="text-muted">Issued by</dt><dd className="m-0">{packet.packet.issuedBy}</dd></div>
          <div className="sm:col-span-2"><dt className="text-muted">Signature</dt><dd className="m-0 break-all">{packet.signature}</dd></div>
        </dl>
        <p className={`m-0 mt-3 text-[14px] font-semibold ${packet.verified ? "text-[#1E6B3E]" : "text-hold-text"}`}>
          {packet.verified ? "Signature verified" : "Verification failed"}
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-panel border border-line bg-white p-4">
          <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">WHAT CROSSES COMPANY LINES</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="m-0 font-semibold">Shared</p>
              <ul className="m-0 mt-1 list-disc pl-4 text-[14px]">
                <li>Lot and batch IDs</li>
                <li>Exposure probabilities</li>
                <li>Evidence signature</li>
                <li>Recommended action</li>
              </ul>
            </div>
            <div>
              <p className="m-0 font-semibold">Stays private</p>
              <ul className="m-0 mt-1 list-disc pl-4 text-[14px]">
                <li>Process data and gauges</li>
                <li>Costs and margins</li>
                <li>Other customers</li>
                <li>Sub-suppliers</li>
              </ul>
            </div>
          </div>
        </section>
        <section className="rounded-panel border border-line bg-white p-4">
          <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">FEDERATED LEARNING</p>
          <p className="m-0 mt-1 text-[13px] text-muted">Four simulated plants. Beta(1,1) updated with local failure counts, then averaged. Held-out log likelihood versus the average of the single-plant priors.</p>
          <ul className="m-0 mt-2 list-none p-0 text-[14px]">
            {federated.plants.map((plant) => (
              <li key={plant.name} className="flex justify-between gap-2 border-b border-line py-1">
                <span>{plant.name}</span>
                <span className="font-mono text-[12px]">{plant.fails}/{plant.trials} fails</span>
              </li>
            ))}
          </ul>
          <p className="m-0 mt-2 font-mono text-[13px]">
            Gain {federated.gain >= 0 ? "+" : ""}{federated.gain.toFixed(2)} nats on {federated.heldOut.fails}/{federated.heldOut.trials} held-out fails
          </p>
        </section>
      </div>

      <section className="rounded-panel border border-line bg-white p-4">
        <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">OEM VIEW · AFFECTED VEHICLES</p>
        <p className="m-0 mt-1 text-[14px]">
          {inspectCount} vehicles to inspect · {mesh.exposed} exposed shafts · {shaftsPerVehicle} shafts per vehicle, a demo assumption. VINs are masked. No recalls are issued by this page.
        </p>
        <ul className="m-0 mt-3 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((vehicle) => (
            <li key={vehicle.vinMasked} className="rounded-xl border border-line px-3 py-2">
              <p className="m-0 font-mono text-[13px]">{vehicle.vinMasked}</p>
              <p className="m-0 text-[13px] text-muted">{vehicle.line} · Inspect</p>
            </li>
          ))}
        </ul>
        {inspectCount > vehicles.length && <p className="m-0 mt-2 text-[12px] text-muted">Showing 6 of {inspectCount}.</p>}
      </section>
    </main>
  );
}
