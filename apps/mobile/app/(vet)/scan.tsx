import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function VetScan() {
  return (
    <ModuleScreen
      title="Scan a tag"
      subtitle={"Open an animal to inspect it"}
      accent={RoleAccent.INFO}
      phase={5}
      rows={[
        { icon: 'scan', title: "Scan the ear tag", detail: "Binds the record to the right animal" },
        { icon: 'clipboard', title: "Start inspection", detail: "Condition, temperature, weight and signs" },
        { icon: 'medkit', title: "Record vaccination", detail: "Vaccine, batch, date and next due date" },
        { icon: 'shield-checkmark', title: "Verify the animal", detail: "Clears it for sale and slaughter" },
      ]}
    />
  );
}
