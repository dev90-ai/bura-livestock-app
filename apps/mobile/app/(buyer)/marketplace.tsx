import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function BuyerMarketplace() {
  return (
    <PhasePlaceholder
      title="Market"
      icon="storefront"
      phase={8}
      summary="Find verified livestock near you, check it is not flagged, and negotiate a price."
      delivers={[
        'Search and filter by species, breed, age, sex, weight, ward, price and verification',
        'Saved searches with alerts, such as verified Boran bulls under KSh 90,000 near Bura',
        'Side-by-side comparison of up to three animals',
        'Check an animal against the stolen registry before you buy',
        'Distance from you, when you grant location',
      ]}
    />
  );
}
