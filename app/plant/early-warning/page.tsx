import { IncidentHeader } from "@/components/incident/IncidentHeader";
import { EarlyWarningScreen } from "@/components/v3/EarlyWarningScreen";

export default function EarlyWarningPage() {
  return (
    <>
      <IncidentHeader id="demo" active="Early warning" />
      <EarlyWarningScreen />
    </>
  );
}
