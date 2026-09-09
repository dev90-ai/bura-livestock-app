/**
 * Veterinary scan tab. An inspection begins by scanning the ear tag, which is
 * what binds the clinical record to the right animal.
 */

import { ScanScreen } from '@/components/scan/ScanScreen';
import { useRouter } from 'expo-router';

export default function VetScan() {
  const router = useRouter();

  return (
    <ScanScreen
      subtitle="Scan a tag to start an inspection"
      onResolved={(code) => router.push(`/animal/${code}`)}
    />
  );
}
