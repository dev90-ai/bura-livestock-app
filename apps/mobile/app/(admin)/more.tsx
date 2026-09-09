import { ProfileScreen } from '@/components/profile/ProfileScreen';

/**
 * The administrator's fifth tab is "More" rather than "Profile": it carries
 * the console-level tools alongside the account, which is where an officer
 * expects reports and settings to live.
 */
export default function AdminMore() {
  return (
    <ProfileScreen
      details={[{ label: 'Scope', value: 'County administrator' }]}
      extraRows={[
        {
          icon: 'document-text-outline',
          label: 'Reports',
          hint: 'Registration, sales, veterinary, processing, audit',
        },
        {
          icon: 'business-outline',
          label: 'Processing facilities',
          hint: 'Registered abattoirs and butcheries',
        },
        {
          icon: 'megaphone-outline',
          label: 'Broadcast alerts',
          hint: 'Disease outbreaks and market notices',
        },
        {
          icon: 'settings-outline',
          label: 'System settings',
          hint: 'Reference data and feature flags',
        },
      ]}
    />
  );
}
