import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function AdminProfile() {
  return (
    <PhasePlaceholder
      title="Profile"
      icon="person"
      phase={2}
      summary="Your officer account and the security settings that protect it."
      delivers={[
        'Two-factor authentication, which is mandatory for administrators',
        'Active device list, with the ability to revoke a device',
        'Your permission scope and what it does and does not allow',
        'Language and appearance',
        'A record of your own actions, as they appear in the audit log',
      ]}
    />
  );
}
