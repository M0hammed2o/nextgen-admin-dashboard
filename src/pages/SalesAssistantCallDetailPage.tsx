import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { salesAssistantApi } from "@/api/salesAssistant";
import { CORRECTABLE_OUTCOMES, type SalesCall } from "@/types/salesAssistant";
import { errorMessage, formatSast, humanise } from "@/lib/salesAssistant";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorBlock, Field, LoadingBlock, NativeSelect, SalesAssistantShell, SectionCard, StatusPill, useLoad } from "@/components/salesAssistant/shared";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { CallMeta, CallResult, CostBreakdown, GuardViolations } from "@/components/salesAssistant/CallParts";

function ReviewDialog({ call, open, onOpenChange, onDone }: { call: SalesCall; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const [decision, setDecision] = useState<"UPHOLD" | "CORRECT">("UPHOLD");
  const [outcome, setOutcome] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (decision === "CORRECT" && !outcome) { setError("Choose the corrected outcome"); return; }
    setBusy(true); setError("");
    try {
      await salesAssistantApi.reviewCall(call.id, {
        decision, ...(decision === "CORRECT" ? { corrected_outcome: outcome } : {}), ...(note.trim() ? { note: note.trim() } : {}),
      });
      toast.success(decision === "UPHOLD" ? "Outcome upheld" : "Outcome corrected");
      onDone();
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e, "Could not save the review"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="sa-review-dialog">
        <DialogHeader>
          <DialogTitle>Review call</DialogTitle>
          <DialogDescription>Current outcome: {humanise(call.outcome)}. Correcting to Opted out or Wrong number also marks the lead do not contact.</DialogDescription>
        </DialogHeader>
        <Field label="Decision">
          <NativeSelect data-testid="sa-review-decision" value={decision} onChange={(e) => setDecision(e.target.value as "UPHOLD" | "CORRECT")}>
            <option value="UPHOLD">Uphold the recorded outcome</option>
            <option value="CORRECT">Correct the outcome</option>
          </NativeSelect>
        </Field>
        {decision === "CORRECT" && (
          <Field label="Corrected outcome *">
            <NativeSelect data-testid="sa-review-outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
              <option value="">Choose an outcome</option>
              {CORRECTABLE_OUTCOMES.map((o) => <option key={o} value={o}>{humanise(o)}</option>)}
            </NativeSelect>
          </Field>
        )}
        <Field label="Note"><Textarea rows={3} data-testid="sa-review-note" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {error && <p role="alert" className="text-sm text-destructive" data-testid="sa-review-error">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button data-testid="sa-review-submit" disabled={busy} onClick={submit}>{busy ? "Saving..." : "Save review"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Detail({ call, reload }: { call: SalesCall; reload: () => void }) {
  const [flagOpen, setFlagOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const reviewed = call.review_status === "UPHELD" || call.review_status === "CORRECTED";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/sales-assistant/calls" className="text-xs text-muted-foreground hover:underline">&larr; All calls</Link>
          <h2 className="text-xl font-semibold">Call with {call.business_name ?? "lead"}</h2>
        </div>
        <div className="flex gap-2">
          {call.review_status === "NONE" && <Button variant="outline" data-testid="sa-flag-call" onClick={() => setFlagOpen(true)}>Flag for review</Button>}
          {call.review_status === "FLAGGED" && <Button data-testid="sa-review-call" onClick={() => setReviewOpen(true)}>Review</Button>}
        </div>
      </div>

      <SectionCard title="Outcome" testId="sa-call-detail">
        <CallResult call={call} showLead />
        <div className="mt-4"><CallMeta call={call} /></div>
      </SectionCard>

      <SectionCard title="Review" testId="sa-call-review">
        <div className="space-y-2 text-sm">
          <p className="flex items-center gap-2">Status: <StatusPill value={call.review_status} data-testid="sa-review-status" /></p>
          {call.review_reason && <p>Flag reason: <span data-testid="sa-review-reason">{call.review_reason}</span></p>}
          {reviewed && (
            <div className="rounded-lg border p-3 space-y-1" data-testid="sa-review-compare">
              <p>Original outcome: <StatusPill value={call.original_outcome ?? call.outcome} /></p>
              <p>{call.review_status === "CORRECTED" ? "Corrected outcome" : "Upheld outcome"}: <StatusPill value={call.outcome} /></p>
              {call.review_note && <p>Note: {call.review_note}</p>}
              <p className="text-xs text-muted-foreground">Reviewed {formatSast(call.reviewed_at)}</p>
            </div>
          )}
          {call.review_status === "NONE" && <p className="text-muted-foreground">Not flagged. Flag a call to queue it for a person to review.</p>}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="Cost breakdown"><CostBreakdown call={call} /></SectionCard>
        <SectionCard title="Disclosure and guard checks">
          <p className="text-sm mb-2">AI disclosed: <strong>{call.ai_disclosed ? "Yes" : "No"}</strong> · Recording disclosed: <strong>{call.recording_disclosed ? "Yes" : "No"}</strong></p>
          <GuardViolations call={call} />
        </SectionCard>
      </div>

      <ActionDialog
        open={flagOpen} onOpenChange={setFlagOpen} testId="sa-flag-dialog" title="Flag call for review"
        description="Say what looks wrong. A person will review the transcript and uphold or correct the outcome."
        reasonLabel="Reason" reasonRequired confirmLabel="Flag call"
        onConfirm={async (reason) => { await salesAssistantApi.flagCall(call.id, reason); toast.success("Call flagged"); reload(); }}
      />
      <ReviewDialog call={call} open={reviewOpen} onOpenChange={setReviewOpen} onDone={reload} />
    </div>
  );
}

export default function SalesAssistantCallDetailPage() {
  const { id = "" } = useParams();
  const { data, loading, error, reload } = useLoad(() => salesAssistantApi.getCall(id), [id]);
  return (
    <SalesAssistantShell>
      {loading && !data && <LoadingBlock rows={5} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && <Detail call={data} reload={reload} />}
    </SalesAssistantShell>
  );
}
