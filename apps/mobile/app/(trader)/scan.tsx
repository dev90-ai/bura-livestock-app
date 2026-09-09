/**
 * Trader scan tab. Scanning beside the animal before money moves is this
 * role's core act, so it is the raised centre button rather than a push.
 */

import { ScanScreen } from '@/components/scan/ScanScreen';
import { useRouter } from 'expo-router';

export default function TraderScan() {
  const router = useRouter();

  return (
    <ScanScreen
      subtitle="Verify an animal before you buy"
      onResolved={(code) => router.push(`/animal/${code}`)}
    />
  );
}
