import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function BuyerStock() {
  return (
    <PhasePlaceholder
      title="My stock"
      icon="cube"
      phase={12}
      summary="Animals you have bought, and what has happened to them since: transit, arrival, inspection, slaughter and the meat batches they produced."
      delivers={[
        'Scan on arrival to confirm receipt, with date, time, GPS and facility',
        'Ante-mortem and post-mortem inspection records with photographs',
        'Slaughter details, carcass weight and grade',
        'Meat batches, including splitting one carcass into several primal cuts',
        'Yield analytics: live weight to carcass to processed weight, by breed and facility',
      ]}
    />
  );
}
