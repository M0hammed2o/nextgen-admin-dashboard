import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { salesAssistantApi } from "@/api/salesAssistant";
import {
  PRODUCT_LABELS, type CampaignActionName, type CampaignDetailResponse, type CampaignLeadsResult, type CampaignRunResult,
} from "@/types/salesAssistant";
import { errorMessage, formatSast, formatTotalCents, humanise, sastInputToIso } from "@/lib/salesAssistant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  CodeReasons, EmptyBlock, ErrorBlock, Field, LoadingBlock, Pill, SalesAssistantShell, SectionCard, StatusPill, useLoad,
} from "@/components/salesAssistant/shared";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";

const ACTIONS_BY_STATUS: Record<string, CampaignActionName[]> = {
  DRAFT: ["start", "cancel"],
  ACTIVE: ["pause", "complete", "cancel"],
  PAUSED: ["resume", "complete", "cancel"],
};

function AddLeadsDialog({ open, onOpenChange, campaignId, onDone }: {
  open: boolean; onOpenChange: (o: boolean) => void; campaignId: string; onDone: () => void;
}) {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const leads = useLoad(() => salesAssistantApi.listLeads({ q: search || undefined, limit: 200 }), [search]);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CampaignLeadsResult | null>(null);
  const names = new Map((leads.data?.data ?? []).map((l) => [l.id, l.business_name]));

  const submit = async () => {
    setBusy(true); setError("");
    try {
      const res = await salesAssistantApi.addCampaignLeads(campaignId, picked);
      setResult(res); setPicked([]);
      onDone();
    } catch (e) {
      setError(errorMessage(e, "Could not add leads"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setResult(null); onOpenChange(o); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="sa-campaign-add-dialog">
        <DialogHeader>
          <DialogTitle>Add leads to the campaign</DialogTitle>
          <DialogDescription>Leads that can never be called (opted out, no consent, and so on) are skipped, with the reason shown.</DialogDescription>
        </DialogHeader>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(q.trim()); }}>
          <Input placeholder="Search leads" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button type="submit" variant="outline">Search</Button>
        </form>
        {leads.loading && <LoadingBlock rows={3} />}
        {leads.error && <ErrorBlock message={leads.error} onRetry={leads.reload} />}
        {leads.data && leads.data.data.length === 0 && <EmptyBlock title="No leads found" />}
        {leads.data && leads.data.data.length > 0 && (
          <ul className="max-h-64 overflow-y-auto border rounded-lg divide-y">
            {leads.data.data.map((l) => (
              <li key={l.id}>
                <label className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer">
                  <input type="checkbox" data-testid="sa-campaign-lead-pick" checked={picked.includes(l.id)}
                    onChange={(e) => setPicked(e.target.checked ? [...picked, l.id] : picked.filter((x) => x !== l.id))} />
                  <span className="flex-1">{l.business_name}</span>
                  <StatusPill value={l.status} />
                </label>
              </li>
            ))}
          </ul>
        )}
        {error && <p role="alert" className="text-sm text-destructive" data-testid="sa-campaign-add-error">{error}</p>}
        {result && (
          <div className="space-y-2" data-testid="sa-campaign-add-result">
            <p className="text-sm font-medium">{result.added} lead(s) added, {result.skipped.length} skipped.</p>
            {result.skipped.map((s) => (
              <div key={s.lead_id} className="rounded-lg border p-2" data-testid="sa-campaign-skipped">
                <p className="text-sm font-medium">{names.get(s.lead_id) ?? s.lead_id}</p>
                <CodeReasons codes={s.codes} testId="sa-campaign-skipped-code" />
              </div>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button data-testid="sa-campaign-add-submit" disabled={busy || picked.length === 0} onClick={submit}>
            {busy ? "Adding..." : `Add ${picked.length} lead(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RunBatchDialog({ open, onOpenChange, campaignId, onDone }: {
  open: boolean; onOpenChange: (o: boolean) => void; campaignId: string; onDone: () => void;
}) {
  const [limit, setLimit] = useState("10");
  const [at, setAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CampaignRunResult | null>(null);

  const run = async () => {
    const n = Number(limit);
    if (!Number.isInteger(n) || n < 1 || n > 100) { setError("Limit must be 1 to 100"); return; }
    setBusy(true); setError(""); setResult(null);
    try {
      const res = await salesAssistantApi.runCampaign(campaignId, { limit: n, ...(at ? { simulated_at: sastInputToIso(at) } : {}) });
      setResult(res);
      onDone();
    } catch (e) {
      setError(errorMessage(e, "The batch could not be run"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setResult(null); setError(""); } onOpenChange(o); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="sa-campaign-run-dialog">
        <DialogHeader>
          <DialogTitle>Run next batch</DialogTitle>
          <DialogDescription>Simulates calls to the next queued leads. Nothing is dialled.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="How many leads (1-100)"><Input type="number" data-testid="sa-campaign-run-limit" value={limit} onChange={(e) => setLimit(e.target.value)} /></Field>
          <Field label="Simulated date and time (SA time, optional)"><Input type="datetime-local" data-testid="sa-campaign-run-at" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
        </div>
        {error && <p role="alert" className="text-sm text-destructive" data-testid="sa-campaign-run-error">{error}</p>}
        {result && (
          <div className="space-y-2" data-testid="sa-campaign-run-result">
            <p className="text-sm">Processed {result.processed}: <Pill tone="good">{result.called} called</Pill> <Pill tone="warn">{result.blocked} blocked</Pill> <Pill>{result.skipped} removed from queue</Pill></p>
            <ul className="divide-y border rounded-lg">
              {result.calls.map((c) => (
                <li key={c.call_id} className="p-2 text-sm space-y-1" data-testid="sa-campaign-run-call">
                  <div className="flex items-center gap-2">
                    <Link to={`/sales-assistant/calls/${c.call_id}`} className="underline">Call</Link>
                    <StatusPill value={c.outcome ?? c.status} />
                  </div>
                  {c.codes && c.codes.length > 0 && <CodeReasons codes={c.codes} testId="sa-campaign-run-code" />}
                </li>
              ))}
              {result.calls.length === 0 && <li className="p-2 text-sm text-muted-foreground">No leads were ready to call.</li>}
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button data-testid="sa-campaign-run-submit" disabled={busy} onClick={run}>{busy ? "Running..." : "Run batch"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Detail({ d, reload }: { d: CampaignDetailResponse; reload: () => void }) {
  const c = d.campaign;
  const [addOpen, setAddOpen] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const [confirm, setConfirm] = useState<CampaignActionName | null>(null);
  const [acting, setActing] = useState(false);
  const actions = ACTIONS_BY_STATUS[c.status] ?? [];

  const direct = async (a: CampaignActionName) => {
    setActing(true);
    try {
      await salesAssistantApi.campaignAction(c.id, a);
      toast.success(`Campaign ${a === "start" ? "started" : "resumed"}`);
      reload();
    } catch (e) {
      toast.error(errorMessage(e, "Action failed"));
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/sales-assistant/campaigns" className="text-xs text-muted-foreground hover:underline">&larr; All campaigns</Link>
          <h2 className="text-xl font-semibold" data-testid="sa-campaign-title">{c.name}</h2>
          <div className="flex flex-wrap gap-1.5 mt-1">
            <StatusPill value={c.status} data-testid="sa-campaign-status" />
            <Pill tone="info">{c.mode}</Pill>
            {c.product_focus && <Pill>{PRODUCT_LABELS[c.product_focus] ?? c.product_focus}</Pill>}
          </div>
          {c.paused_reason && <p className="text-xs text-muted-foreground mt-1">Reason: {c.paused_reason}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map((a) =>
            a === "start" || a === "resume" ? (
              <Button key={a} data-testid={`sa-campaign-${a}`} disabled={acting} onClick={() => direct(a)}>{humanise(a)}</Button>
            ) : (
              <Button key={a} variant="outline" data-testid={`sa-campaign-${a}`} onClick={() => setConfirm(a)}>{humanise(a)}</Button>
            ),
          )}
        </div>
      </div>

      <SectionCard title="Settings and spend" testId="sa-campaign-summary">
        <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div><dt className="text-xs text-muted-foreground">Attempts per lead</dt><dd>{c.max_attempts_per_lead}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Gap between attempts</dt><dd>{c.min_hours_between_attempts} h</dd></div>
          <div><dt className="text-xs text-muted-foreground">Daily cap</dt><dd>{c.daily_call_cap}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Spent / budget (estimated)</dt><dd data-testid="sa-campaign-spend">{formatTotalCents(c.spent_cents)} / {formatTotalCents(c.budget_cap_cents)}</dd></div>
          {Object.entries(c.lead_counts).map(([k, v]) => (
            <div key={k}><dt className="text-xs text-muted-foreground">{humanise(k)}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </SectionCard>

      <SectionCard
        title="Lead queue" testId="sa-campaign-leads"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" data-testid="sa-campaign-add-leads" disabled={c.status === "COMPLETED" || c.status === "CANCELLED"} onClick={() => setAddOpen(true)}>Add leads</Button>
            <Button size="sm" data-testid="sa-campaign-run" disabled={c.status !== "ACTIVE"} onClick={() => setRunOpen(true)}>Run next batch</Button>
          </div>
        }
      >
        {c.status !== "ACTIVE" && <p className="text-xs text-muted-foreground mb-3">Batches can only run while the campaign is active.</p>}
        {d.leads.length === 0 ? <EmptyBlock title="No leads in this campaign" hint="Add leads to build the queue." /> : (
          <table className="w-full text-sm">
            <thead className="text-xs text-left text-muted-foreground"><tr><th className="py-1">Lead</th><th>Status</th><th>Attempts</th><th>Last attempt</th><th>Why not yet</th></tr></thead>
            <tbody>
              {d.leads.map((l) => (
                <tr key={l.lead_id} className="border-t align-top" data-testid="sa-campaign-lead-row">
                  <td className="py-2"><Link className="underline" to={`/sales-assistant/leads/${l.lead_id}`}>{l.business_name ?? l.lead_id}</Link></td>
                  <td><StatusPill value={l.status} /></td>
                  <td className="tabular-nums">{l.attempts}</td>
                  <td>{formatSast(l.last_attempt_at)}</td>
                  <td><CodeReasons codes={l.last_eligibility_codes} testId="sa-campaign-lead-code" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

      <SectionCard title="Campaign calls" testId="sa-campaign-calls">
        {d.calls.length === 0 ? <EmptyBlock title="No calls yet" /> : (
          <table className="w-full text-sm">
            <thead className="text-xs text-left text-muted-foreground"><tr><th className="py-1">Lead</th><th>Started</th><th>Outcome</th><th className="text-right">Cost (est.)</th></tr></thead>
            <tbody>
              {d.calls.map((x) => (
                <tr key={x.id} className="border-t" data-testid="sa-campaign-call-row">
                  <td className="py-2">{x.business_name ?? "-"}</td>
                  <td><Link className="underline" to={`/sales-assistant/calls/${x.id}`}>{formatSast(x.started_at)}</Link></td>
                  <td><StatusPill value={x.outcome ?? x.status} /></td>
                  <td className="text-right tabular-nums">{formatTotalCents(x.cost.total_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

      <AddLeadsDialog open={addOpen} onOpenChange={setAddOpen} campaignId={c.id} onDone={reload} />
      <RunBatchDialog open={runOpen} onOpenChange={setRunOpen} campaignId={c.id} onDone={reload} />
      {confirm && (
        <ActionDialog
          open onOpenChange={(o) => { if (!o) setConfirm(null); }} testId={`sa-campaign-${confirm}-dialog`}
          title={`${humanise(confirm)} campaign`}
          description={confirm === "cancel" ? "A cancelled campaign cannot be restarted." : confirm === "complete" ? "A completed campaign cannot be restarted." : "No more calls will be made until it is resumed."}
          reasonLabel="Reason (optional)" confirmLabel={humanise(confirm)} destructive={confirm === "cancel"}
          onConfirm={async (reason) => { await salesAssistantApi.campaignAction(c.id, confirm, reason || undefined); toast.success(`Campaign ${confirm}`); reload(); }}
        />
      )}
    </div>
  );
}

export default function SalesAssistantCampaignDetailPage() {
  const { id = "" } = useParams();
  const { data, loading, error, reload } = useLoad(() => salesAssistantApi.getCampaign(id), [id]);
  return (
    <SalesAssistantShell>
      {loading && !data && <LoadingBlock rows={5} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && <Detail d={data} reload={reload} />}
    </SalesAssistantShell>
  );
}
