import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { miaApi } from "@/api/mia";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { EmptyBlock, ErrorBlock, Field, LoadingBlock, SalesAssistantShell, StatusPill, useLoad } from "@/components/salesAssistant/shared";
import { formatSast, sastInputToIso } from "@/lib/salesAssistant";
import { toLines } from "@/lib/mia";
import type { Consultation } from "@/types/mia";

export default function MiaConsultationsPage() {
  const { data, loading, error, reload } = useLoad(() => miaApi.listConsultations(), []);
  const [confirmFor, setConfirmFor] = useState<Consultation | null>(null);
  const [declineFor, setDeclineFor] = useState<Consultation | null>(null);
  const [cancelFor, setCancelFor] = useState<Consultation | null>(null);
  const [start, setStart] = useState(""); const [note, setNote] = useState("");

  return (
    <SalesAssistantShell>
      <p className="text-sm text-muted-foreground">Free-consultation requests that came in by e-mail. Mia only proposes times; a person confirms. Confirmed meetings in the calendar are under <Link className="underline" to="/sales-assistant/appointments">Meetings</Link>. Times are South African time.</p>
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyBlock title="No consultation requests" />}
      {data && data.data.length > 0 && (
        <div className="rounded-xl border overflow-x-auto">
          <table className="w-full text-sm" data-testid="mia-consult-table">
            <thead className="bg-muted/50 text-left text-xs"><tr><th className="p-3">Status</th><th className="p-3">Proposed times</th><th className="p-3">Confirmed start</th><th className="p-3">Conversation</th><th className="p-3" /></tr></thead>
            <tbody>{data.data.map((c) => {
              const open = c.status === "REQUESTED" || c.status === "SLOTS_PROPOSED";
              return (
                <tr key={c.id} className="border-t align-top" data-testid="mia-consult-row">
                  <td className="p-3"><StatusPill value={c.status} /></td>
                  <td className="p-3">{toLines(c.proposed_slots).map((l) => <div key={l}>{/^\d{4}-\d{2}-\d{2}T/.test(l) ? formatSast(l) : l}</div>)}{c.proposed_slots.length === 0 && "-"}</td>
                  <td className="p-3">{formatSast(c.confirmed_start_at)}</td>
                  <td className="p-3"><Link className="underline" to={`/sales-assistant/mia/inbox/${c.thread_id}`}>Open</Link></td>
                  <td className="p-3 text-right whitespace-nowrap space-x-2">
                    {open && <Button size="sm" data-testid="mia-consult-confirm" onClick={() => { setStart(""); setNote(""); setConfirmFor(c); }}>Confirm</Button>}
                    {open && <Button size="sm" variant="outline" data-testid="mia-consult-decline" onClick={() => setDeclineFor(c)}>Decline</Button>}
                    {(open || c.status === "CONFIRMED") && <Button size="sm" variant="outline" data-testid="mia-consult-cancel" onClick={() => setCancelFor(c)}>Cancel</Button>}
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      <ActionDialog
        open={confirmFor !== null} onOpenChange={(o) => { if (!o) setConfirmFor(null); }} testId="mia-consult-confirm-dialog" title="Confirm the consultation" confirmLabel="Confirm"
        description="Records the agreed start time. This does not send an e-mail by itself; reply to the person from the conversation."
        onConfirm={async () => {
          const iso = sastInputToIso(start);
          if (!iso || !confirmFor) throw new Error("Choose the agreed start time");
          await miaApi.confirmConsultation(confirmFor.id, iso, note.trim() || undefined);
          toast.success("Consultation confirmed"); reload();
        }}
      >
        <Field label="Agreed start (SA time) *"><Input type="datetime-local" data-testid="mia-consult-start" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Note"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </ActionDialog>
      <ActionDialog
        open={declineFor !== null} onOpenChange={(o) => { if (!o) setDeclineFor(null); }} testId="mia-consult-decline-dialog" title="Decline this request?" confirmLabel="Decline" destructive
        onConfirm={async () => { if (declineFor) { await miaApi.declineConsultation(declineFor.id); toast.success("Request declined"); reload(); } }}
      />
      <ActionDialog
        open={cancelFor !== null} onOpenChange={(o) => { if (!o) setCancelFor(null); }} testId="mia-consult-cancel-dialog" title="Cancel this consultation?" confirmLabel="Cancel consultation" destructive
        onConfirm={async () => { if (cancelFor) { await miaApi.cancelConsultation(cancelFor.id); toast.success("Consultation cancelled"); reload(); } }}
      />
    </SalesAssistantShell>
  );
}
