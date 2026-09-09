import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function FarmerMarketplace() {
  return (
    <PhasePlaceholder
      title="Market"
      icon="storefront"
      phase={8}
      summary="List your verified animals for sale and see what comparable stock is fetching in your ward."
      delivers={[
        'List an animal with an asking price and a negotiable flag',
        'Receive, counter, accept or reject offers',
        'Chat with buyers without exchanging phone numbers',
        'Average prices for your species, breed and weight band over 30 and 90 days',
        'Listings expire and prompt renewal, so the market never goes stale',
      ]}
    />
  );
}
