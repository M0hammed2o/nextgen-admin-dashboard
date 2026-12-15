import { Link } from "react-router-dom";
import { miaApi } from "@/api/mia";
import { EmptyBlock, ErrorBlock, LoadingBlock, Pill, SalesAssistantShell, SectionCard, useLoad } from "@/components/salesAssistant/shared";
import { GuardFlags } from "@/components/mia/parts";
import { formatSast, humanise } from "@/lib/salesAssistant";
import type { MailOutbox } from "@/types/mia";

function DraftTable({ rows, testId }: { rows: MailOutbox[]; testId: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" data-testid={testId}>
        <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Due</th><th className="pr-3">Kind</th><th className="pr-3">Needs approval</th><th className="pr-3">Guard flags</th><th /></tr></thead>
        <tbody>{rows.map((d) => (
          <tr key={d.id} className="border-t align-top" data-testid="mia-draft-row">
            <td className="py-2 pr-3">{formatSast(d.due_at)}</td>
            <td className="pr-3">{humanise(d.kind)}</td>
            <td className="pr-3">{d.requires_approval ? <Pill tone="warn">Yes</Pill> : <Pill>No</Pill>}</td>
            <td className="pr-3">{d.guard_flags.length ? <GuardFlags flags={d.guard_flags} /> : <span className="text-muted-foreground">None</span>}</td>
            <td className="text-right">{d.thread_id
              ? <Link className="underline" data-testid="mia-draft-review" to={`/sales-assistant/mia/inbox/${d.thread_id}`}>Review and approve</Link>
              : <span className="text-xs text-muted-foreground">No conversation linked</span>}</td>
          </tr>))}</tbody>
      </table>
    </div>
  );
}

export default function MiaDraftsPage() {
  const { data, loading, error, reload } = useLoad(() => miaApi.listDrafts(), []);
  const rows = data?.data ?? [];
  const followUps = rows.filter((d) => d.kind === "FOLLOW_UP");
  const others = rows.filter((d) => d.kind !== "FOLLOW_UP");

  return (
    <SalesAssistantShell>
      <p className="text-sm text-muted-foreground">Drafts that are due now. Message text and recipient are only shown when you open the conversation (each read is audited). Nothing here is sent until you approve it.</p>
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && (
        <>
          <SectionCard title={`Drafts awaiting review (${others.length})`} testId="mia-drafts-card">
            {others.length === 0 ? <EmptyBlock title="No drafts waiting" hint="When Mia drafts a reply that needs a person, it appears here." /> : <DraftTable rows={others} testId="mia-drafts-table" />}
          </SectionCard>
          <SectionCard title={`Follow-ups due (${followUps.length})`} testId="mia-followups-card">
            {followUps.length === 0 ? <EmptyBlock title="No follow-ups due" hint="Follow-ups appear once their scheduled date arrives." /> : <DraftTable rows={followUps} testId="mia-followups-table" />}
          </SectionCard>
        </>
      )}
    </SalesAssistantShell>
  );
}
