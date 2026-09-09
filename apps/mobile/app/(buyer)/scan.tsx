import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function BuyerScan() {
  return (
    <PhasePlaceholder
      title="Scan a tag"
      icon="qr-code"
      phase={5}
      summary="Verify an animal in the field before you buy it, and scan it again when it arrives at your facility."
      delivers={[
        'Confirm identity, health status and verification before money changes hands',
        'An unmissable warning if the animal has been reported stolen',
        'Previous owner shown as a masked name only, never a phone number or ID',
        'Confirm receipt at the facility and open the processing record',
        'Signature checked on the server, so a forged tag fails',
      ]}
    />
  );
}
