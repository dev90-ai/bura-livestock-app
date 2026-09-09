import { ProfileScreen } from '@/components/profile/ProfileScreen';
import { MOCK_ACCOUNTS } from '@/api/mock/seed/users';
import { useProfile } from '@/stores/session';

export default function VetProfile() {
  const profile = useProfile();
  const vet = MOCK_ACCOUNTS.find((a) => a.profile.id === profile?.id)?.vet;

  return (
    <ProfileScreen
      details={
        vet === undefined
          ? []
          : [
              { label: 'KVB number', value: vet.registrationNumber },
              ...(vet.practiceLicenceNumber === null
                ? []
                : [{ label: 'Licence', value: vet.practiceLicenceNumber }]),
              { label: 'Inspections', value: `${vet.inspectionsCompleted} completed` },
            ]
      }
      extraRows={[
        {
          icon: 'map-outline',
          label: 'Assigned wards',
          hint: 'Where you are authorised to inspect',
        },
        {
          icon: 'shield-checkmark-outline',
          label: 'Your permissions',
          hint: 'Verify health and issue permits; not user management',
        },
      ]}
    />
  );
}
