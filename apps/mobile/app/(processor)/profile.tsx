import { ProfileScreen } from '@/components/profile/ProfileScreen';
import { MOCK_ACCOUNTS } from '@/api/mock/seed/users';
import { useProfile } from '@/stores/session';

export default function ProcessorProfile() {
  const profile = useProfile();
  const business = MOCK_ACCOUNTS.find((a) => a.profile.id === profile?.id)?.business;

  return (
    <ProfileScreen
      details={
        business === undefined
          ? []
          : [
              { label: 'Facility', value: business.businessName },
              { label: 'Licence', value: business.licenceNumber },
              { label: 'KRA PIN', value: business.kraPin, sensitive: true },
              ...(business.facilityAddress === null
                ? []
                : [{ label: 'Address', value: business.facilityAddress }]),
            ]
      }
      extraRows={[
        {
          icon: 'business-outline',
          label: 'My facilities',
          hint: 'Registered abattoirs and cold stores',
        },
        {
          icon: 'stats-chart-outline',
          label: 'Processing statistics',
          hint: 'Throughput and average yield',
        },
      ]}
    />
  );
}
