import { ModuleScreen } from '@/components/ui/ModuleScreen';
import { RoleAccent } from '@bura/core';

export default function ProcessorBatches() {
  return (
    <ModuleScreen
      title="Meat batches"
      subtitle={"Traceable back to the source animal"}
      accent={RoleAccent.EARTH}
      phase={12}
      rows={[
        { icon: 'cube', title: "Create a batch", detail: "Product type, processed weight and packaging" },
        { icon: 'git-branch', title: "Split a carcass", detail: "Several batches, one source animal" },
        { icon: 'qr-code', title: "Batch QR label", detail: "Scannable by a consumer without logging in" },
        { icon: 'trending-up', title: "Yield analytics", detail: "Live weight to carcass to processed weight" },
        { icon: 'send', title: "Dispatch", detail: "Wholesaler, butchery, market or export" },
      ]}
    />
  );
}
