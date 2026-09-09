import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function VetInspections() {
  return (
    <ModuleScreen
      title="Inspections"
      subtitle={"Requests, schedule and outcomes"}
      accent={RoleAccent.INFO}
      phase={7}
      rows={[
        { icon: 'hourglass', title: "Requested", detail: "Farmer, animal, species, ward and date" },
        { icon: 'calendar', title: "Scheduled", detail: "Your visits for the week" },
        { icon: 'checkmark-done', title: "Completed", detail: "Cleared and verified animals" },
        { icon: 'close-circle', title: "Rejected", detail: "Not cleared, with the reason recorded" },
      ]}
    />
  );
}
