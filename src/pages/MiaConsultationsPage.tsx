import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { miaApi } from "@/api/mia";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { EmptyBlock, ErrorBlock, Field, LoadingBlock, NativeSelect, SalesAssistantShell, StatusPill, useLoad } from "@/components/salesAssistant/shared";
import { errorMessage, formatSast, sastInputToIso } from "@/lib/salesAssistant";
import { toLines } from "@/lib/mia";
import type { Consultation, MeetingFormat } from "@/types/mia";

const FORMATS: { value: MeetingFormat; label: string }[] = [
  { value: "VIDEO", label: "Video call" }, { value: "PHONE", label: "Phone call" }, { value: "IN_PERSON", label: "In person" },
];

/** Run a backend action; on failure show the backend's message in a toast (and rethrow so the dialog also shows it). */
async function withErrorToast<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e) { toast.error(errorMessage(e, "Action failed")); throw e; }
}

export default function MiaConsultationsPage() {
  const { data, loading, error, reload } = useLoad(() => miaApi.listConsultations(), []);
  const [confirmFor, setConfirmFor] = useState<Consultation | null>(null);
  const [declineFor, setDeclineFor] = useState<Consultation | null>(null);
  const [cancelFor, setCancelFor] = useState<Consultation | null>(null);
  const [moveFor, setMoveFor] = useState<Consultation | null>(null);
  const [start, setStart] = useState(""); const [note, setNote] = useState("");
  const [format, setFormat] = useState<MeetingFormat>("VIDEO");
  const [customerOk, setCustomerOk] = useState(false); const [calendarOk, setCalendarOk] = useState(false);

  return (
    <SalesAssistantShell>
      <p className="text-sm text-muted-foreground">Free-consultation requests that came in by e-mail. Mia only proposes times; a person confirms. Confirmed meetings in the calendar are under <Link className="underline" to="/sales-assistant/appointments">Meetings</Link>. Times are South African time.</p>
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyBlock title="No consultation requests" />}
      {data && data.data.length > 0 && (
        <div className="rounded-xl border overflow-x-auto">
          <table className="w-full text-sm" data-testid="mia-consult-table">
            <thead className="bg-muted/50 text-left text-xs"><tr><th className="p-3">Status</th><th className="p-3">Proposed times</th><th className="p-3">Confirmed start</th><th className="p-3">Conversation</th></tr></thead>
            <tbody>{data.data.map((c) => {
              const open = c.status === "REQUESTED" || c.status === "SLOTS_PROPOSED";
              return (
                <tr key={c.id} className="border-t align-top" data-testid="mia-consult-row">
                  <td className="p-3 space-y-2"><div><StatusPill value={c.status} /></div><div className="flex flex-wrap gap-2">
                    {open && <Button size="sm" data-testid="mia-consult-confirm" onClick={() => { setStart(""); setNote(""); setFormat("VIDEO"); setCustomerOk(false); setCalendarOk(false); setConfirmFor(c); }}>Confirm</Button>}
                    {c.status === "CONFIRMED" && <Button size="sm" variant="outline" data-testid="mia-consult-reschedule" onClick={() => { setStart(""); setCustomerOk(false); setCalendarOk(false); setMoveFor(c); }}>Reschedule</Button>}
                    {open && <Button size="sm" variant="outline" data-testid="mia-consult-decline" onClick={() => setDeclineFor(c)}>Decline</Button>}
                    {(open || c.status === "CONFIRMED") && <Button size="sm" variant="outline" data-testid="mia-consult-cancel" onClick={() => setCancelFor(c)}>Cancel</Button>}
                  </div></td>
                  <td className="p-3">{toLines(c.proposed_slots).map((l) => <div key={l}>{/^\d{4}-\d{2}-\d{2}T/.test(l) ? formatSast(l) : l}</div>)}{c.proposed_slots.length === 0 && "-"}</td>
                  <td className="p-3">{formatSast(c.confirmed_start_at)}</td>
                  <td className="p-3"><Link className="underline" to={`/sales-assistant/mia/inbox/${c.thread_id}`}>Open</Link></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      <ActionDialog
        open={confirmFor !== null} onOpenChange={(o) => { if (!o) setConfirmFor(null); }} testId="mia-consult-confirm-dialog" title="Confirm the consultation" confirmLabel="Confirm"
        confirmDisabled={!customerOk || !calendarOk}
        description="Records the agreed start time and books the meeting. This does not send an e-mail by itself; reply to the person from the conversation."
        onConfirm={() => withErrorToast(async () => {
          const iso = sastInputToIso(start);
          if (!iso || !confirmFor) throw new Error("Choose the agreed start time");
          const r = await miaApi.confirmConsultation(confirmFor.id, iso, note.trim() || undefined, { customerConfirmed: customerOk, ownCalendarChecked: calendarOk, meetingFormat: format });
          toast.success(r.confirmed_start_at ? `Consultation confirmed for ${formatSast(r.confirmed_start_at)}` : "Consultation confirmed"); reload();
        })}
      >
        <Field label="Agreed start (SA time) *"><Input type="datetime-local" data-testid="mia-consult-start" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Meeting format"><NativeSelect data-testid="mia-consult-format" value={format} onChange={(e) => setFormat(e.target.value as MeetingFormat)}>{FORMATS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</NativeSelect></Field>
        <Field label="Note"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" data-testid="mia-consult-customer-ok" checked={customerOk} onChange={(e) => setCustomerOk(e.target.checked)} /><span>The customer has agreed to this time</span></label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" data-testid="mia-consult-calendar-ok" checked={calendarOk} onChange={(e) => setCalendarOk(e.target.checked)} /><span>I checked my own calendar</span></label>
      </ActionDialog>
      <ActionDialog
        open={moveFor !== null} onOpenChange={(o) => { if (!o) setMoveFor(null); }} testId="mia-consult-reschedule-dialog" title="Reschedule the consultation" confirmLabel="Reschedule"
        confirmDisabled={!customerOk || !calendarOk}
        description="Moves the confirmed meeting to a new time. Only do this once the customer has agreed to the new time."
        onConfirm={() => withErrorToast(async () => {
          const iso = sastInputToIso(start);
          if (!iso || !moveFor) throw new Error("Choose the new start time");
          const r = await miaApi.rescheduleConsultation(moveFor.id, iso, customerOk, calendarOk);
          toast.success(r.confirmed_start_at ? `Consultation moved to ${formatSast(r.confirmed_start_at)}` : "Consultation rescheduled"); reload();
        })}
      >
        <Field label="New start (SA time) *"><Input type="datetime-local" data-testid="mia-consult-move-start" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" data-testid="mia-consult-move-customer-ok" checked={customerOk} onChange={(e) => setCustomerOk(e.target.checked)} /><span>The customer has agreed to this time</span></label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" data-testid="mia-consult-move-calendar-ok" checked={calendarOk} onChange={(e) => setCalendarOk(e.target.checked)} /><span>I checked my own calendar</span></label>
      </ActionDialog>
      <ActionDialog
        open={declineFor !== null} onOpenChange={(o) => { if (!o) setDeclineFor(null); }} testId="mia-consult-decline-dialog" title="Decline this request?" confirmLabel="Decline" destructive
        onConfirm={() => withErrorToast(async () => { if (declineFor) { await miaApi.declineConsultation(declineFor.id); toast.success("Request declined"); reload(); } })}
      />
      <ActionDialog
        open={cancelFor !== null} onOpenChange={(o) => { if (!o) setCancelFor(null); }} testId="mia-consult-cancel-dialog" title="Cancel this consultation?" confirmLabel="Cancel consultation" destructive
        reasonLabel="Reason (optional)"
        onConfirm={(reason) => withErrorToast(async () => { if (cancelFor) { await miaApi.cancelConsultation(cancelFor.id, reason || undefined); toast.success("Consultation cancelled"); reload(); } })}
      />
    </SalesAssistantShell>
  );
}
