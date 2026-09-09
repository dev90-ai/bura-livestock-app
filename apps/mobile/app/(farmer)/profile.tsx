import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function FarmerProfile() {
  return (
    <PhasePlaceholder
      title="Profile"
      icon="person"
      phase={2}
      summary="Your account, your verification status, and the settings that control how the app behaves."
      delivers={[
        'Identity details and document verification status',
        'Biometric unlock, active device list and the ability to revoke a device',
        'Notification preferences per category and channel',
        'Language, appearance and the offline sync queue',
        'Earnings history and downloadable receipts',
      ]}
    />
  );
}
