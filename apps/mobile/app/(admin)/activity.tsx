import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function AdminActivity() {
  return (
    <ModuleScreen
      title="Activity"
      subtitle={"The immutable audit log"}
      accent={RoleAccent.DEEP}
      phase={14}
      rows={[
        { icon: 'pulse', title: "Every action, timestamped", detail: "Who did what, to which record, and when" },
        { icon: 'funnel', title: "Filter", detail: "By user, role, action, date or animal" },
        { icon: 'lock-closed', title: "Cannot be edited", detail: "Insert-only; update and delete are revoked" },
        { icon: 'download', title: "Export", detail: "CSV or PDF, generated server-side" },
      ]}
    />
  );
}
