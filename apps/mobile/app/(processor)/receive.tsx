import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function ProcessorReceive() {
  return (
    <ModuleScreen
      title="Receive"
      subtitle={"Confirm arrivals at your facility"}
      accent={RoleAccent.EARTH}
      phase={12}
      rows={[
        { icon: 'scan', title: "Scan the ear tag", detail: "Confirms verified, purchased and vet-cleared" },
        { icon: 'enter', title: "Confirm receipt", detail: "Date, time, GPS and facility recorded" },
        { icon: 'scale', title: "Weight on arrival", detail: "The basis of the yield calculation" },
        { icon: 'clipboard', title: "Condition on arrival", detail: "Notes and photographs" },
      ]}
    />
  );
}
