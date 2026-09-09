import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function AdminLivestock() {
  return (
    <ModuleScreen
      title="Livestock"
      subtitle={"The county registry"}
      accent={RoleAccent.DEEP}
      phase={14}
      rows={[
        { icon: 'search', title: "Search every animal", detail: "Across all wards and owners" },
        { icon: 'git-network', title: "Traceability chain", detail: "Farmer to vet to trader to processor to batch" },
        { icon: 'flag', title: "Flag suspicious animals", detail: "Blocks trading until cleared" },
        { icon: 'archive', title: "Deactivate a record", detail: "Stays fully traceable after deactivation" },
      ]}
    />
  );
}
