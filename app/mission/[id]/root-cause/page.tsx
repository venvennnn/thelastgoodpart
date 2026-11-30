import { IncidentHeader } from "@/components/incident/IncidentHeader";
import { RootCauseScreen } from "@/components/v3/RootCauseScreen";

export default async function RootCausePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <IncidentHeader id={id} active="Root cause" />
      <RootCauseScreen id={id} />
    </>
  );
}
