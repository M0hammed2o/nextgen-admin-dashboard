import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { miaApi } from "@/api/mia";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { ErrorBlock, KeyValue, LoadingBlock, Pill, SalesAssistantShell, SectionCard, StatusPill, useLoad } from "@/components/salesAssistant/shared";
import { OutboxItem } from "@/components/mia/DraftReview";
import { UntrustedNotice } from "@/components/mia/parts";
import { categoryLabel, hasInjection, isUnverifiedUnsubscribe, isUntrusted, percent } from "@/lib/mia";
import { errorMessage, formatSast } from "@/lib/salesAssistant";
import type { MailOutbox } from "@/types/mia";

export default function MiaThreadPage() {
  const { id = "" } = useParams();
  const { data, loading, error, reload, setData } = useLoad(() => miaApi.getThread(id), [id]);
  const [target, setTarget] = useState<"ESCALATED" | "CLOSED" | "OPEN" | null>(null);
  const [unsubOpen, setUnsubOpen] = useState(false);

  const onOutboxChanged = (o: MailOutbox) => {
    if (data) setData({ ...data, outbox: data.outbox.map((x) => (x.id === o.id ? o : x)) });
  };

  return (
    <SalesAssistantShell actions={<Link className="text-sm underline" to="/sales-assistant/mia/inbox">Back to conversations</Link>}>
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && (
        <>
          <SectionCard
            title={data.thread.subject ?? "Conversation"}
            testId="mia-thread-card"
            actions={data.thread.status !== "SUPPRESSED" && (
              <div className="flex gap-2">
                {isUnverifiedUnsubscribe(data.thread.status, data.thread.escalation_reason) && <Button size="sm" variant="destructive" data-testid="mia-confirm-unsubscribe" onClick={() => setUnsubOpen(true)}>Confirm unsubscribe</Button>}
                {data.thread.status !== "ESCALATED" && <Button size="sm" variant="outline" data-testid="mia-thread-escalate" onClick={() => setTarget("ESCALATED")}>Escalate to a person</Button>}
                {data.thread.status !== "CLOSED" && <Button size="sm" variant="outline" data-testid="mia-thread-close" onClick={() => setTarget("CLOSED")}>Close</Button>}
                {data.thread.status !== "OPEN" && <Button size="sm" variant="outline" data-testid="mia-thread-reopen" onClick={() => setTarget("OPEN")}>Reopen</Button>}
              </div>
            )}
          >
            <dl className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KeyValue label="Counterpart">{data.thread.counterpart ?? "-"}</KeyValue>
              <KeyValue label="Status"><StatusPill value={data.thread.status} /></KeyValue>
              <KeyValue label="Category">{categoryLabel(data.thread.category)}</KeyValue>
              <KeyValue label="Last message">{formatSast(data.thread.last_message_at)}</KeyValue>
              {data.thread.escalation_reason && <KeyValue label="Escalation reason">{data.thread.escalation_reason}</KeyValue>}
              {data.thread.lead_id && <KeyValue label="Lead"><Link className="underline" to={`/sales-assistant/leads/${data.thread.lead_id}`}>Open lead</Link></KeyValue>}
            </dl>
            {data.thread.status === "SUPPRESSED" && <p className="mt-3 text-sm text-red-800">This person unsubscribed. The conversation stays closed to Mia.</p>}
          </SectionCard>

          <SectionCard title={`Messages (${data.messages.length})`} testId="mia-messages-card">
            <div className="space-y-3">
              {data.messages.some((m) => isUntrusted(m.direction)) && <UntrustedNotice />}
              {data.messages.length === 0 && <p className="text-sm text-muted-foreground">No messages.</p>}
              {data.messages.map((m) => (
                <div key={m.id} className={`rounded-lg border p-3 space-y-2 ${isUntrusted(m.direction) ? "border-amber-300 bg-amber-50/40" : ""}`} data-testid="mia-message" data-direction={m.direction}>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Pill tone={isUntrusted(m.direction) ? "warn" : "neutral"}>{m.direction === "IN" ? "Received (untrusted)" : "Sent"}</Pill>
                    <span className="text-muted-foreground">{formatSast(m.received_at)} from {m.from ?? "-"}</span>
                    {m.classification && <Pill tone="info">{categoryLabel(m.classification)}{m.confidence !== null ? `, ${percent(m.confidence)}` : ""}</Pill>}
                    {m.attachments.length > 0 && <Pill>{m.attachments.length} attachment(s) not opened</Pill>}
                  </div>
                  {hasInjection(m.injection_flags) && (
                    <p className="text-sm text-red-800" data-testid="mia-injection" role="alert">Possible prompt-injection signal: {m.injection_flags.join(", ")}. This message was never answered automatically.</p>
                  )}
                  <div className="text-sm font-medium">{m.subject ?? "-"}</div>
                  <pre className="whitespace-pre-wrap text-sm font-sans break-words" data-testid="mia-message-body">{m.body ?? ""}</pre>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard title={`Mia's outgoing messages (${data.outbox.length})`} testId="mia-outbox-card">
            <div className="space-y-3">
              {data.outbox.length === 0 && <p className="text-sm text-muted-foreground">Nothing drafted or sent yet.</p>}
              {data.outbox.map((o) => <OutboxItem key={o.id} item={o} onChanged={onOutboxChanged} />)}
            </div>
          </SectionCard>

          <ActionDialog
            open={unsubOpen} onOpenChange={setUnsubOpen} testId="mia-unsubscribe-dialog" destructive
            title="Confirm unsubscribe?" confirmLabel="Confirm unsubscribe"
            description="Adds this address to the do-not-contact list for all NextGen outreach."
            onConfirm={async () => {
              try {
                const t = await miaApi.confirmUnsubscribe(id);
                setData({ ...data, thread: { ...data.thread, ...t, subject: data.thread.subject, counterpart: data.thread.counterpart } });
                toast.success("Address added to the do-not-contact list");
              } catch (e) { toast.error(errorMessage(e, "Could not confirm the unsubscribe")); throw e; }
            }}
          />

          <ActionDialog
            open={target !== null} onOpenChange={(o) => { if (!o) setTarget(null); }} testId="mia-thread-status-dialog"
            title={target === "ESCALATED" ? "Escalate to a person?" : target === "CLOSED" ? "Close this conversation?" : "Reopen this conversation?"}
            confirmLabel="Confirm" reasonLabel={target === "ESCALATED" ? "Reason (optional)" : undefined}
            onConfirm={async (reason) => {
              if (!target) return;
              const t = await miaApi.setThreadStatus(id, target, reason || undefined);
              setData({ ...data, thread: { ...data.thread, ...t, subject: data.thread.subject, counterpart: data.thread.counterpart } });
              toast.success("Conversation updated");
            }}
          />
        </>
      )}
    </SalesAssistantShell>
  );
}
