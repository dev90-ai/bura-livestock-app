import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function AdminMore() {
  return (
    <ModuleScreen
      title="More"
      subtitle={"Reports, facilities and settings"}
      accent={RoleAccent.DEEP}
      phase={14}
      rows={[
        { icon: 'document-text', title: "Reports", detail: "Registration, sales, veterinary, processing, audit" },
        { icon: 'business', title: "Processing facilities", detail: "Registered abattoirs and butcheries" },
        { icon: 'megaphone', title: "Broadcast alerts", detail: "Disease outbreaks and market notices" },
        { icon: 'settings', title: "System settings", detail: "Reference data and feature flags" },
        { icon: 'help-circle', title: "Help", detail: "Guides and support" },
      ]}
    />
  );
}
