import { ProfileScreen } from '@/components/profile/ProfileScreen';
import { MOCK_ACCOUNTS } from '@/api/mock/seed/users';
import { useProfile } from '@/stores/session';

export default function TraderProfile() {
  const profile = useProfile();
  const business = MOCK_ACCOUNTS.find((a) => a.profile.id === profile?.id)?.business;

  return (
    <ProfileScreen
      details={
        business === undefined
          ? []
          : [
              { label: 'Business', value: business.businessName },
              { label: 'Licence', value: business.licenceNumber },
              { label: 'KRA PIN', value: business.kraPin, sensitive: true },
              ...(business.unverifiedOfferCeiling === null
                ? []
                : [
                    {
                      label: 'Offer limit',
                      value: `KSh ${business.unverifiedOfferCeiling.toLocaleString()} until verified`,
                    },
                  ]),
            ]
      }
      extraRows={[
        {
          icon: 'document-attach-outline',
          label: 'Business documents',
          hint: 'Submitted for county verification',
        },
        { icon: 'card-outline', label: 'Payment settings', hint: 'M-Pesa number for purchases' },
        { icon: 'star-outline', label: 'Ratings', hint: 'How sellers have rated you' },
      ]}
    />
  );
}
