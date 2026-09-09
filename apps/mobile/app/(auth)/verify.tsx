import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

/**
 * OTP verification. Reachable from the entry route whenever a session exists
 * but the phone number has not been confirmed. Built in phase 2.
 */
export default function Verify() {
  return (
    <PhasePlaceholder
      title="Verify your phone"
      icon="phone-portrait-outline"
      phase={2}
      summary="A 6-digit code confirms the phone number, which is the primary identifier here because many farmers have no email address."
      delivers={[
        'Six-digit OTP with a resend timer and rate limiting by IP and by number',
        'Browsing allowed while pending; trading blocked until verified',
        'Progressive lockout after repeated failures',
        'Generic errors that never reveal whether an account exists',
        'Every attempt written to the audit log',
      ]}
    />
  );
}
