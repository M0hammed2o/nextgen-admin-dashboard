import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Mail, RefreshCw } from "lucide-react";
import { miaApi } from "@/api/mia";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { EmptyBlock, ErrorBlock, Field, LoadingBlock, NativeSelect, Pill, SalesAssistantShell, StatusPill, useLoad } from "@/components/salesAssistant/shared";
import { categoryLabel } from "@/lib/mia";
import { errorMessage, formatSast } from "@/lib/salesAssistant";

function SimulateInboundDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const [from, setFrom] = useState(""); const [name, setName] = useState("Test Sender"); const [subject, setSubject] = useState(""); const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const submit = async () => {
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(from.trim())) { setError("Enter a valid sender e-mail address"); return; }
    if (!subject.trim() || !body.trim()) { setError("Subject and message are required"); return; }
    setBusy(true);
    try {
      await miaApi.simulateInbound({ from_address: from.trim(), from_name: name.trim() || "Test Sender", subject: subject.trim(), body });
      toast.success("Test e-mail queued in the simulated mailbox. Run a mailbox cycle to process it.");
      onDone(); onOpenChange(false);
    } catch (e) { setError(errorMessage(e, "Could not queue the test e-mail")); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="mia-simulate-dialog">
        <DialogHeader><DialogTitle>Simulate an inbound e-mail</DialogTitle><DialogDescription>Puts a test message in the simulated mailbox. Refused by the server once a live mailbox is configured.</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <Field label="From address *"><Input data-testid="mia-sim-from" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="From name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Subject *"><Input data-testid="mia-sim-subject" value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
          <Field label="Message *"><Textarea data-testid="mia-sim-body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        </div>
        {error && <p role="alert" className="text-sm text-destructive" data-testid="mia-sim-error">{error}</p>}
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button data-testid="mia-sim-submit" disabled={busy} onClick={submit}>{busy ? "Queuing..." : "Queue test e-mail"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function MiaInboxPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("");
  const [simOpen, setSimOpen] = useState(false);
  const [cycleOpen, setCycleOpen] = useState(false);
  const threads = useLoad(() => miaApi.listThreads(status || undefined), [status]);
  const mail = useLoad(() => miaApi.getMailStatus(), []);

  return (
    <SalesAssistantShell actions={(
      <>
        <Button size="sm" variant="outline" className="gap-1.5" data-testid="mia-simulate-open" onClick={() => setSimOpen(true)}><Mail className="w-4 h-4" />Simulate inbound e-mail</Button>
        <Button size="sm" className="gap-1.5" data-testid="mia-run-cycle" onClick={() => setCycleOpen(true)}><RefreshCw className="w-4 h-4" />Run mailbox cycle</Button>
      </>
    )}>
      <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="mia-mail-status">
        {mail.data && <Pill tone={mail.data.live ? "warn" : "info"}>{mail.data.live ? "Live mailbox" : "Simulated mailbox"}</Pill>}
        {mail.data && !mail.data.enabled && <Pill tone="warn">E-mail handling switched off on the server</Pill>}
        {mail.data && <span className="text-muted-foreground">Last checked {formatSast(mail.data.last_polled_at)} (SA time)</span>}
        {mail.error && <span className="text-destructive">{mail.error}</span>}
      </div>
      <p className="text-xs text-muted-foreground">Open a conversation to read it. Subjects and sender addresses are only decrypted when you open a conversation, and each such read is audited. Everything people send us is untrusted content.</p>
      <div className="max-w-xs">
        <Field label="Status">
          <NativeSelect data-testid="mia-thread-status-filter" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All conversations</option>
            {["OPEN", "ESCALATED", "CLOSED", "SUPPRESSED"].map((s) => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}
          </NativeSelect>
        </Field>
      </div>
      {threads.loading && !threads.data && <LoadingBlock />}
      {threads.error && <ErrorBlock message={threads.error} onRetry={threads.reload} />}
      {threads.data && threads.data.data.length === 0 && <EmptyBlock title="No conversations" hint="Inbound e-mails and campaign replies appear here." />}
      {threads.data && threads.data.data.length > 0 && (
        <div className="rounded-xl border overflow-x-auto">
          <table className="w-full text-sm" data-testid="mia-thread-table">
            <thead className="bg-muted/50 text-left text-xs"><tr><th className="p-3">Last message</th><th className="p-3">Category</th><th className="p-3">Status</th><th className="p-3">Escalation reason</th><th className="p-3">Lead</th></tr></thead>
            <tbody>{threads.data.data.map((t) => (
              <tr key={t.id} data-testid="mia-thread-row" className="border-t hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/sales-assistant/mia/inbox/${t.id}`)}>
                <td className="p-3"><Link to={`/sales-assistant/mia/inbox/${t.id}`} onClick={(e) => e.stopPropagation()} className="underline">{formatSast(t.last_message_at)}</Link></td>
                <td className="p-3">{categoryLabel(t.category)}</td>
                <td className="p-3"><StatusPill value={t.status} /></td>
                <td className="p-3 text-muted-foreground">{t.escalation_reason ?? "-"}</td>
                <td className="p-3">{t.lead_id ? <Link className="underline" to={`/sales-assistant/leads/${t.lead_id}`} onClick={(e) => e.stopPropagation()}>Lead</Link> : "-"}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      <SimulateInboundDialog open={simOpen} onOpenChange={setSimOpen} onDone={() => mail.reload()} />
      <ActionDialog
        open={cycleOpen} onOpenChange={setCycleOpen} testId="mia-cycle-dialog" title="Run a mailbox cycle now?" confirmLabel="Run cycle"
        description="Reads the mailbox, classifies new mail, drafts replies and queues due messages. Nothing automatic happens unless autonomy is enabled and Mia is not paused."
        onConfirm={async () => { const r = await miaApi.runCycle(); toast.success(r.live ? "Live mailbox cycle finished" : "Simulated mailbox cycle finished"); threads.reload(); mail.reload(); }}
      />
    </SalesAssistantShell>
  );
}
