import { IncidentHeader } from "@/components/incident/IncidentHeader";
import { FloorScreen } from "@/components/incident/FloorScreen";

export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <IncidentHeader id={id} active="Floor" />
      <FloorScreen id={id} />
    </>
  );
}
