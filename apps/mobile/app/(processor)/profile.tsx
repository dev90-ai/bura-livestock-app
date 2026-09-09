import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function ProcessorProfile() {
  return (
    <ModuleScreen
      title="Profile"
      subtitle={"Facility and account"}
      accent={RoleAccent.EARTH}
      phase={2}
      rows={[
        { icon: 'business', title: "Facility details", detail: "Name, licence number and location" },
        { icon: 'document-attach', title: "Documents", detail: "Abattoir permit and inspection certificates" },
        { icon: 'stats-chart', title: "Processing statistics", detail: "Throughput and average yield" },
        { icon: 'finger-print', title: "Security", detail: "Devices, password and notifications" },
      ]}
    />
  );
}
