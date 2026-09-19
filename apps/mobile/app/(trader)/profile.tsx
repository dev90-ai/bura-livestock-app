import { ProfileScreen } from '@/components/profile/ProfileScreen';

export default function TraderProfile() {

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
