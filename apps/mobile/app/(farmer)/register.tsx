import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function RegisterAnimal() {
  return (
    <ModuleScreen
      title="Register animal"
      subtitle={"Give an animal its digital identity"}
      accent={RoleAccent.PRIMARY}
      phase={3}
      rows={[
        { icon: 'list', title: "Species, breed, sex and age", detail: "Guided step-by-step, not one long form" },
        { icon: 'camera', title: "Photographs", detail: "Muzzle shot is required for cattle" },
        { icon: 'location', title: "Location", detail: "Ward and GPS captured automatically" },
        { icon: 'qr-code', title: "QR ear tag", detail: "Server issues the ID and printable tag" },
        { icon: 'cloud-offline', title: "Works offline", detail: "Queued and synced when you reach a signal" },
      ]}
    />
  );
}
