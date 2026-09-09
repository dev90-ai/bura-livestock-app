import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function VetAnimals() {
  return (
    <ModuleScreen
      title="Animals"
      subtitle={"Every animal in your wards"}
      accent={RoleAccent.INFO}
      phase={7}
      rows={[
        { icon: 'search', title: "Search and filter", detail: "Verified, pending, health alert, recently inspected" },
        { icon: 'pulse', title: "Health history", detail: "A timeline of every inspection and treatment" },
        { icon: 'warning', title: "Health alerts", detail: "Animals needing follow-up" },
        { icon: 'megaphone', title: "Outbreak alerts", detail: "Broadcast by ward and species" },
      ]}
    />
  );
}
