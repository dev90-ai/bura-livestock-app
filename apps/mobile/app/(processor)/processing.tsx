import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function ProcessorProcessing() {
  return (
    <ModuleScreen
      title="Processing"
      subtitle={"Ante-mortem, slaughter and post-mortem"}
      accent={RoleAccent.EARTH}
      phase={12}
      rows={[
        { icon: 'hourglass', title: "Awaiting processing", detail: "Received and cleared, ready to go" },
        { icon: 'medkit', title: "Ante-mortem inspection", detail: "Pass, conditional or reject, with photographs" },
        { icon: 'cut', title: "Slaughter record", detail: "Date, method, operator and carcass weight" },
        { icon: 'ribbon', title: "Post-mortem inspection", detail: "Result, grade and certificate" },
      ]}
    />
  );
}
