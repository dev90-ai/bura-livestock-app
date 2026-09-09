import { ProfileScreen } from '@/components/profile/ProfileScreen';
import { MOCK_ACCOUNTS } from '@/api/mock/seed/users';
import { useProfile } from '@/stores/session';

export default function FarmerProfile() {
  const profile = useProfile();
  const account = MOCK_ACCOUNTS.find((a) => a.profile.id === profile?.id);
  const farmer = account?.farmer;

  return (
    <ProfileScreen
      details={
        farmer === undefined
          ? []
          : [
              { label: 'National ID', value: farmer.nationalId, sensitive: true },
              {
                label: 'Herd size',
                value: `${farmer.declaredHerdSize ?? 0} animals declared`,
              },
            ]
      }
      extraRows={[
        {
          icon: 'cloud-offline-outline',
          label: 'Offline queue',
          hint: 'Records waiting to sync',
        },
        { icon: 'cash-outline', label: 'Payout number', hint: 'Where M-Pesa sends your sales' },
      ]}
    />
  );
}
