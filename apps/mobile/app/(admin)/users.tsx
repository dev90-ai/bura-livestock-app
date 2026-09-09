import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function AdminUsers() {
  return (
    <ModuleScreen
      title="Users"
      subtitle={"Farmers, traders, officers and processors"}
      accent={RoleAccent.DEEP}
      phase={14}
      rows={[
        { icon: 'people', title: "All users", detail: "Filter by role, status and ward" },
        { icon: 'shield-checkmark', title: "Verification queue", detail: "Approve or reject submitted documents" },
        { icon: 'pause-circle', title: "Suspend or deactivate", detail: "Never delete: it would break traceability" },
        { icon: 'swap-horizontal', title: "Change role", detail: "Reserved, and always written to the audit log" },
      ]}
    />
  );
}
