import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function FarmerProfile() {
  return (
    <ModuleScreen
      title="Profile"
      subtitle={"Your account and settings"}
      accent={RoleAccent.PRIMARY}
      phase={2}
      rows={[
        { icon: 'person', title: "Personal details", detail: "Name, phone, national ID and ward" },
        { icon: 'shield-checkmark', title: "Verification status", detail: "Documents submitted to the county" },
        { icon: 'notifications', title: "Notifications", detail: "Choose what reaches you by SMS and push" },
        { icon: 'finger-print', title: "Security", detail: "Biometric unlock, devices and password" },
        { icon: 'help-circle', title: "Help and support", detail: "Guides, FAQ and contact the county" },
      ]}
    />
  );
}
