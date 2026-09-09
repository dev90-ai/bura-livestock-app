import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function TraderScan() {
  return (
    <ModuleScreen
      title="Scan a tag"
      subtitle={"Verify an animal before you buy"}
      accent={RoleAccent.ACCENT}
      phase={5}
      rows={[
        { icon: 'shield-checkmark', title: "Confirm identity and health", detail: "Before any money changes hands" },
        { icon: 'alert-circle', title: "Stolen registry check", detail: "An unmissable warning if flagged" },
        { icon: 'eye-off', title: "Owner details masked", detail: "A masked name only, never a phone number" },
        { icon: 'bag-check', title: "Confirm receipt", detail: "Complete the handover on collection" },
      ]}
    />
  );
}
