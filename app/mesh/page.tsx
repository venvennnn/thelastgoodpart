import { IncidentHeader } from "@/components/incident/IncidentHeader";
import { MeshScreen } from "@/components/v3/MeshScreen";

export default function MeshPage() {
  return (
    <>
      <IncidentHeader id="demo" active="Supply chain" />
      <MeshScreen />
    </>
  );
}
