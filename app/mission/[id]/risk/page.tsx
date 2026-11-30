import { IncidentHeader } from "@/components/incident/IncidentHeader";
import { RiskScreen } from "@/components/v3/RiskScreen";

export default async function RiskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <IncidentHeader id={id} active="Risk map" />
      <RiskScreen id={id} />
    </>
  );
}
