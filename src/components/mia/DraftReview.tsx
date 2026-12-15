import { useState } from "react";
import { toast } from "sonner";
import { miaApi } from "@/api/mia";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { Pill, StatusPill } from "@/components/salesAssistant/shared";
import { GuardFlags, SimulatedPill } from "@/components/mia/parts";
import { errorMessage, formatSast, humanise } from "@/lib/salesAssistant";
import type { MailOutbox } from "@/types/mia";

const MIN_BODY = 20;

/** One outbound message. A DRAFT can be edited, approved (flags must be acknowledged) or cancelled. */
export function OutboxItem({ item, onChanged }: { item: MailOutbox; onChanged: (o: MailOutbox) => void }) {
  const original = item.body ?? "";
  const [text, setText] = useState(original);
  const [ack, setAck] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [error, setError] = useState("");
  const flags = item.guard_flags ?? [];
  const edited = text !== original;
  const isDraft = item.status === "DRAFT";

  const preApprove = () => {
    setError("");
    if (text.trim().length < MIN_BODY) { setError(`The message must be at least ${MIN_BODY} characters`); return; }
    if (flags.length > 0 && !ack) { setError("This draft has guard flags. Tick the box to confirm you have read them before approving."); return; }
    setApproveOpen(true);
  };

  return (
    <div className="rounded-lg border p-3 space-y-3" data-testid="mia-outbox-item" data-status={item.status}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Pill>{humanise(item.kind)}</Pill><StatusPill value={item.status} /><SimulatedPill simulated={item.simulated} />
        {item.requires_approval && <Pill tone="warn">Needs approval</Pill>}
        <span className="text-muted-foreground text-xs">
          To {item.to ?? "-"}{item.due_at ? `, due ${formatSast(item.due_at)}` : ""}{item.sent_at ? `, sent ${formatSast(item.sent_at)}` : ""}
        </span>
      </div>
      <div className="text-sm"><span className="text-muted-foreground">Subject:</span> {item.subject ?? "-"}</div>
      {flags.length > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-2" data-testid="mia-draft-flags">
          <div className="text-sm font-semibold text-amber-900">Guard flags: check before approving</div>
          <GuardFlags flags={flags} />
        </div>
      )}
      {item.bounce_detail && <p className="text-sm text-destructive">Bounce: {item.bounce_detail}</p>}
      {item.last_error && <p className="text-sm text-destructive">Last error: {item.last_error} (attempts: {item.attempts})</p>}
      {isDraft ? (
        <>
          <Textarea data-testid="mia-draft-body" rows={9} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message text" />
          {edited && <p className="text-xs text-muted-foreground" data-testid="mia-draft-edited">Edited: your text will replace Mia's draft when approved, and the guard runs again.</p>}
          {flags.length > 0 && (
            <label className="flex items-start gap-2 text-sm" data-testid="mia-ack-row">
              <input type="checkbox" data-testid="mia-ack-flags" className="mt-1" checked={ack} onChange={(e) => setAck(e.target.checked)} />
              <span>I have read the guard flags above and I am happy to approve this message.</span>
            </label>
          )}
          {error && <p role="alert" className="text-sm text-destructive" data-testid="mia-draft-error">{error}</p>}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" data-testid="mia-draft-cancel" onClick={() => setCancelOpen(true)}>Cancel draft</Button>
            <Button data-testid="mia-draft-approve" onClick={preApprove}>Approve</Button>
          </div>
        </>
      ) : (
        <pre className="whitespace-pre-wrap text-sm bg-muted/40 rounded-md p-3 font-sans" data-testid="mia-outbox-body">{item.body ?? ""}</pre>
      )}
      <ActionDialog
        open={approveOpen} onOpenChange={setApproveOpen} testId="mia-approve-dialog" title="Approve this message?" confirmLabel="Approve"
        description="In simulation the message is recorded as sent but not delivered. With a live mailbox it would go to the recipient."
        onConfirm={async () => {
          try {
            const o = await miaApi.approveDraft(item.id, { ...(edited ? { body: text } : {}), acknowledgeFlags: ack });
            onChanged({ ...item, ...o, to: item.to, subject: item.subject, body: edited ? text : item.body });
            toast.success("Message approved");
          } catch (e) { setError(errorMessage(e, "Could not approve")); throw e; }
        }}
      />
      <ActionDialog
        open={cancelOpen} onOpenChange={setCancelOpen} testId="mia-cancel-dialog" title="Cancel this draft?" confirmLabel="Cancel draft" destructive
        description="The message will not be sent."
        onConfirm={async () => { const o = await miaApi.cancelDraft(item.id); onChanged({ ...item, ...o, to: item.to, subject: item.subject, body: item.body }); toast.success("Draft cancelled"); }}
      />
    </div>
  );
}
