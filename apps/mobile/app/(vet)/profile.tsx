import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function VetProfile() {
  return (
    <ModuleScreen
      title="Profile"
      subtitle={"Your officer account"}
      accent={RoleAccent.INFO}
      phase={2}
      rows={[
        { icon: 'ribbon', title: "Registration details", detail: "Kenya Veterinary Board number and licence" },
        { icon: 'stats-chart', title: "Inspections completed", detail: "Your record this month and overall" },
        { icon: 'map', title: "Assigned wards", detail: "Where you are authorised to inspect" },
        { icon: 'finger-print', title: "Security", detail: "Two-factor authentication and devices" },
      ]}
    />
  );
}
