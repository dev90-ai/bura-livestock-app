import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function BuyerProfile() {
  return (
    <PhasePlaceholder
      title="Profile"
      icon="person"
      phase={2}
      summary="Your business account, its verification status, and your processing facilities."
      delivers={[
        'Business name, licence number, KRA PIN and business type',
        'Submit business documents for county verification',
        'Register and manage one or more processing facilities',
        'Biometric unlock, device list and notification preferences',
        'Purchase history, receipts and ratings you have given',
      ]}
    />
  );
}
