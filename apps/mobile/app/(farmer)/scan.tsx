import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function FarmerScan() {
  return (
    <PhasePlaceholder
      title="Scan a tag"
      icon="qr-code"
      phase={5}
      summary="Point the camera at an ear tag to pull up the animal. What you see depends on your relationship to it, and the server decides that, not the app."
      delivers={[
        'Ochre scanning frame, torch toggle and a manual ID fallback for damaged tags',
        'Signature checked on the server, so a forged tag is rejected and logged',
        'A prominent danger state if the animal has been reported stolen',
        'Every scan recorded with who, when, where and the outcome',
        'Always live: a scan never answers from cache',
      ]}
    />
  );
}
