import { AgentsScreen } from "@/components/v3/AgentsScreen";
import { IncidentHeader } from "@/components/incident/IncidentHeader";

export default async function AgentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <IncidentHeader id={id} active="Agents" />
      <AgentsScreen id={id} />
    </>
  );
}
