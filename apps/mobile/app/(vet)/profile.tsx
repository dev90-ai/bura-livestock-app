import { ProfileScreen } from '@/components/profile/ProfileScreen';

export default function VetProfile() {

  return (
    <ProfileScreen
      /*
       * Role details -- national ID, business licence, KRA PIN, practice licence --
       * live on farmer_profiles, business_profiles and vet_profiles. Those tables
       * are owner-or-admin only and the app does not read them yet.
       *
       * This screen used to look them up in the on-device fixture by profile id.
       * Since sign-in moved to Supabase those ids never match, so it silently found
       * nothing and rendered an empty list anyway. That is the same fault that once
       * emptied a farmer’s whole herd: a lookup against a fixture that no longer
       * shares identifiers with the real thing. Removed rather than left sitting
       * there looking like a data source.
       */
      details={[]}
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
