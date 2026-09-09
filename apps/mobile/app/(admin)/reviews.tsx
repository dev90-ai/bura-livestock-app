import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function AdminReviews() {
  return (
    <PhasePlaceholder
      title="Reviews"
      icon="shield-checkmark"
      phase={14}
      summary="The verification queues: accounts, business documents, animal health and movement permits."
      delivers={[
        'Approve or reject farmer and business account verification',
        'Review submitted identity and business documents',
        'Approve animal health verifications raised by a veterinary officer',
        'Issue, condition, reject or revoke movement permits',
        'Detect duplicate or suspicious registrations',
      ]}
    />
  );
}
