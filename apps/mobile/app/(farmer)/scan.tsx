import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function FarmerScan() {
  return (
    <ModuleScreen
      title="Scan a tag"
      subtitle={"Check any animal by its ear tag"}
      accent={RoleAccent.PRIMARY}
      phase={5}
      rows={[
        { icon: 'scan', title: "Camera scanner", detail: "Ochre frame, torch and manual ID fallback" },
        { icon: 'shield-checkmark', title: "Signature checked server-side", detail: "A forged tag is rejected and logged" },
        { icon: 'alert-circle', title: "Theft warning", detail: "Prominent alert if the animal is flagged" },
        { icon: 'time', title: "Always live", detail: "A scan never answers from cache" },
      ]}
    />
  );
}
