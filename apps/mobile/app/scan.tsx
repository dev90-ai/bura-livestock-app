/**
 * Scan, reached by pushing rather than as a tab.
 *
 * Used by the farmer, processor and administrator shells, none of which carry
 * a scan tab. The trader and veterinary shells have their own scan tab and
 * render the same component there.
 */

import { ScanScreen } from '@/components/scan/ScanScreen';
import { useRouter } from 'expo-router';

export default function Scan() {
  const router = useRouter();

  return (
    <ScanScreen
      onBack={() => router.back()}
      onResolved={(code) => router.replace(`/animal/${code}`)}
    />
  );
}
