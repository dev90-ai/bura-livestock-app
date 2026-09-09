import { PhasePlaceholder } from '@/components/ui/PhasePlaceholder';

export default function AdminRegistry() {
  return (
    <PhasePlaceholder
      title="Registry"
      icon="server"
      phase={14}
      summary="The county record: every animal, transaction, traceability chain and meat batch, plus the audit log nobody can edit."
      delivers={[
        'Search the full livestock registry across every ward',
        'View any traceability chain end to end',
        'Monitor transactions and intervene in disputes',
        'Flag, unflag and investigate stolen-animal reports',
        'Broadcast outbreak and market alerts by ward and species',
        'Export reports to CSV and PDF, generated server-side',
      ]}
    />
  );
}
