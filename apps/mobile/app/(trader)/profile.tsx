import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function TraderProfile() {
  return (
    <ModuleScreen
      title="Profile"
      subtitle={"Your business account"}
      accent={RoleAccent.ACCENT}
      phase={2}
      rows={[
        { icon: 'business', title: "Business details", detail: "Name, licence number, KRA PIN and type" },
        { icon: 'document-attach', title: "Documents", detail: "Submitted for county verification" },
        { icon: 'star', title: "Ratings", detail: "How sellers have rated you" },
        { icon: 'card', title: "Payment settings", detail: "M-Pesa number used for purchases" },
        { icon: 'finger-print', title: "Security", detail: "Biometric unlock, devices and password" },
      ]}
    />
  );
}
