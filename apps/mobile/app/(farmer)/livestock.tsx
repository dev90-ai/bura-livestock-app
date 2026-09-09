import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function FarmerLivestock() {
  return (
    <PhasePlaceholder
      title="My livestock"
      icon="albums"
      phase={3}
      summary="Your herd, searchable and filterable, with each animal's QR tag, health record and sale status."
      delivers={[
        'Register animals one at a time or a whole herd in one flow',
        'Capture photographs, with a mandatory muzzle shot for cattle',
        'Server-issued animal ID and QR tag, printable as a single tag or a sheet of 24',
        'Filter by species, breed, sex, status and verification',
        'Works offline, syncing when you reach a signal',
      ]}
    />
  );
}
