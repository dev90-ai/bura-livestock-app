import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function FarmerMarketplace() {
  return (
    <ModuleScreen
      title="My listings"
      subtitle={"Manage what you have for sale"}
      accent={RoleAccent.PRIMARY}
      phase={8}
      rows={[
        { icon: 'pricetag', title: "Active listings", detail: "Animals currently visible to buyers" },
        { icon: 'chatbubble-ellipses', title: "Offers received", detail: "Accept, reject or counter an offer" },
        { icon: 'time-outline', title: "Expired listings", detail: "Renew a listing that has lapsed" },
        { icon: 'trending-up', title: "Market prices", detail: "Average price for your breed and weight band" },
      ]}
    />
  );
}
