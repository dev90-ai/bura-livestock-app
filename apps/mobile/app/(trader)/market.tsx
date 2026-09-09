import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function TraderMarket() {
  return (
    <ModuleScreen
      title="Marketplace"
      subtitle={"Verified livestock across Tana River"}
      accent={RoleAccent.ACCENT}
      phase={8}
      rows={[
        { icon: 'funnel', title: "Filters", detail: "Species, breed, age, sex, weight, ward and price" },
        { icon: 'bookmark', title: "Saved searches", detail: "Alert me when matching stock is listed" },
        { icon: 'git-compare', title: "Compare animals", detail: "Up to three side by side" },
        { icon: 'navigate', title: "Distance from you", detail: "When you grant location access" },
      ]}
    />
  );
}
