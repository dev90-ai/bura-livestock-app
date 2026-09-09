import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function TraderPurchases() {
  return (
    <ModuleScreen
      title="Purchases"
      subtitle={"Offers, payments and collections"}
      accent={RoleAccent.ACCENT}
      phase={9}
      rows={[
        { icon: 'chatbubble-ellipses', title: "Offers", detail: "Pending, countered and rejected" },
        { icon: 'checkmark-circle', title: "Accepted", detail: "Awaiting payment or collection" },
        { icon: 'bag-handle', title: "Purchased", detail: "Animals now in your ownership" },
        { icon: 'close-circle', title: "Cancelled", detail: "Withdrawn or expired offers" },
      ]}
    />
  );
}
