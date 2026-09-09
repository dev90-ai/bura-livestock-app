import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function AdminScan() {
  return (
    <PhasePlaceholder
      title="Scan a tag"
      icon="qr-code"
      phase={5}
      summary="An administrator scanning a tag sees everything: the full record, the complete trace, and the audit data behind it."
      delivers={[
        'Full record and unredacted trace history, including previous owners',
        'Audit trail: who scanned this animal, when and where',
        'Flag or unflag an animal on the spot',
        'Verify a movement permit at a checkpoint',
        'Confirm a tag signature is genuine and log any forgery attempt',
      ]}
    />
  );
}
