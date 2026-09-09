import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function FarmerSales() {
  return (
    <ModuleScreen
      title="Sales"
      subtitle={"Offers, transfers and earnings"}
      accent={RoleAccent.PRIMARY}
      phase={9}
      rows={[
        { icon: 'chatbubble-ellipses', title: "Pending offers", detail: "Offers waiting for your response" },
        { icon: 'checkmark-circle', title: "Accepted offers", detail: "Awaiting payment or collection" },
        { icon: 'cash', title: "Completed sales", detail: "Buyer, animal, price and date" },
        { icon: 'document-text', title: "Receipts and certificates", detail: "Download proof of transfer" },
      ]}
    />
  );
}
