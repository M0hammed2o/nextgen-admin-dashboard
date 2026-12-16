import { useState } from "react";
import { toast } from "sonner";
import { miaApi } from "@/api/mia";
import { EmptyBlock, ErrorBlock, LoadingBlock, NativeSelect, Pill, SalesAssistantShell, SectionCard, StatusPill, useLoad } from "@/components/salesAssistant/shared";
import { Stat } from "@/components/mia/parts";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { isDeliveryUncertain } from "@/lib/mia";
import { errorMessage, formatSast, formatTotalCents, humanise } from "@/lib/salesAssistant";
import type { MiaFailures } from "@/types/mia";

function FailedEmailItem({ f, onRequeued }: { f: MiaFailures["email"][number]; onRequeued: () => void }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const uncertain = isDeliveryUncertain(f.last_error);
  return (
    <li className="rounded border p-2" data-testid="mia-fail-email-item">
      <StatusPill value={f.status} /> {humanise(f.kind)}, attempts {f.attempts}, {formatSast(f.updated_at)}
      {f.last_error && <div className="text-destructive text-xs">{f.last_error}</div>}
      {f.bounce_detail && <div className="text-xs">Bounce: {f.bounce_detail}</div>}
      {f.status === "FAILED" && <Button size="sm" variant="outline" className="mt-1" data-testid="mia-requeue-open" onClick={() => { setChecked(false); setOpen(true); }}>Re-queue</Button>}
      <ActionDialog
        open={open} onOpenChange={setOpen} testId="mia-requeue-dialog" title="Re-queue this e-mail?" confirmLabel="Re-queue"
        description="Sends it again. Suppression, pause and campaign checks run again at send time."
        confirmDisabled={uncertain && !checked}
        onConfirm={async () => {
          try {
            await miaApi.requeueOutbox(f.id, checked);
            toast.success("E-mail re-queued");
            onRequeued();
          } catch (e) { toast.error(errorMessage(e, "Could not re-queue the e-mail")); throw e; }
        }}
      >
        {uncertain && (
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" data-testid="mia-requeue-sent-checked" checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>I checked Mia's Sent folder and this e-mail is not there</span></label>
        )}
      </ActionDialog>
    </li>
  );
}

function CostsCard() {
  const costs = useLoad(() => miaApi.getCosts(), []);
  const ai = useLoad(() => miaApi.getAiUsage(20), []);
  const c = costs.data;
  return (
    <SectionCard title="Estimated operating costs (this month)" testId="mia-costs-card">
      {costs.loading && !c && <LoadingBlock rows={2} />}
      {costs.error && <ErrorBlock message={costs.error} onRetry={costs.reload} />}
      {c && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="AI (estimated)" value={formatTotalCents(c.ai.spent_cents)} testId="mia-cost-ai" hint={c.ai.budget_cents > 0 ? `Budget ${formatTotalCents(c.ai.budget_cents)}` : "No AI budget: no model calls"} />
            <Stat label="Research" value={formatTotalCents(c.research.cost_cents)} testId="mia-cost-research" hint={`${c.research.requests_used} of ${c.research.monthly_budget} requests`} />
            <Stat label="E-mail" value={formatTotalCents(c.email.cost_cents)} testId="mia-cost-email" />
            <Stat label="Voice" value={formatTotalCents(c.voice.cost_cents)} testId="mia-cost-voice" />
          </div>
          <ul className="text-xs text-muted-foreground space-y-0.5">
            <li>Research: {c.research.note}.</li><li>E-mail: {c.email.note}.</li><li>Voice: {c.voice.note}.</li>
          </ul>
          <p className="text-xs font-medium" data-testid="mia-cost-disclaimer">{c.estimate_disclaimer}</p>
          <p className="text-xs text-muted-foreground">Month started {formatSast(c.month_start)}. AI calls by outcome: {Object.entries(c.ai.calls).map(([k, v]) => `${humanise(k)} ${v}`).join(", ") || "none"}.</p>
        </div>
      )}
      <div className="mt-4">
        <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">AI provider</div>
        {ai.loading && !ai.data && <LoadingBlock rows={1} />}
        {ai.error && <ErrorBlock message={ai.error} onRetry={ai.reload} />}
        {ai.data && (
          <div className="space-y-2 text-sm">
            <p data-testid="mia-ai-provider">Provider: {ai.data.provider} <Pill tone={ai.data.configured ? "good" : "neutral"}>{ai.data.configured ? "Configured" : "Not configured: fixed templates only"}</Pill></p>
            {ai.data.recent.length === 0 ? <p className="text-muted-foreground">No AI calls recorded.</p> : (
              <div className="overflow-x-auto"><table className="w-full text-xs" data-testid="mia-ai-table">
                <thead className="text-left text-muted-foreground"><tr><th className="py-1 pr-3">When</th><th className="pr-3">Purpose</th><th className="pr-3">Outcome</th><th className="pr-3">Tokens in/out</th><th className="pr-3">Cost (est.)</th><th>Latency</th></tr></thead>
                <tbody>{ai.data.recent.map((r, i) => <tr key={`${r.at}-${i}`} className="border-t"><td className="py-1 pr-3">{formatSast(r.at)}</td><td className="pr-3">{humanise(r.purpose)}</td><td className="pr-3"><StatusPill value={r.outcome} label={humanise(r.outcome)} /></td><td className="pr-3 tabular-nums">{r.input_tokens}/{r.output_tokens}</td><td className="pr-3 tabular-nums">{formatTotalCents(r.cost_cents)}</td><td>{r.latency_ms ?? "-"} ms</td></tr>)}</tbody>
              </table></div>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}

function FailuresCard() {
  const { data, loading, error, reload } = useLoad(() => miaApi.getFailures(50), []);
  const total = data ? data.email.length + data.research.length + data.ai.length : 0;
  return (
    <SectionCard title="Failures" testId="mia-failures-card">
      {loading && !data && <LoadingBlock rows={2} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && total === 0 && <EmptyBlock title="No failures recorded" />}
      {data && total > 0 && (
        <div className="space-y-4 text-sm">
          {data.email.length > 0 && (<div><div className="font-medium mb-1">E-mail ({data.email.length})</div>
            <ul className="space-y-1" data-testid="mia-fail-email">{data.email.map((f) => <FailedEmailItem key={f.id} f={f} onRequeued={reload} />)}</ul></div>)}
          {data.research.length > 0 && (<div><div className="font-medium mb-1">Research runs ({data.research.length})</div>
            <ul className="space-y-1" data-testid="mia-fail-research">{data.research.map((f) => <li key={f.id} className="rounded border p-2"><StatusPill value={f.status} /> {f.errors} error(s), {formatSast(f.started_at)}{f.note && <div className="text-xs">{f.note}</div>}</li>)}</ul></div>)}
          {data.ai.length > 0 && (<div><div className="font-medium mb-1">AI calls ({data.ai.length})</div>
            <ul className="space-y-1" data-testid="mia-fail-ai">{data.ai.map((f, i) => <li key={`${f.at}-${i}`} className="rounded border p-2">{humanise(f.outcome)}: {humanise(f.purpose)} ({f.provider}), {formatSast(f.at)}</li>)}</ul></div>)}
        </div>
      )}
    </SectionCard>
  );
}

const AUDIT_FILTERS: [string, string][] = [["", "Everything"], ["mail.", "E-mail"], ["mia.", "Controls and pause"], ["campaign.", "Campaigns"], ["research.", "Research"]];

function AuditCard() {
  const [prefix, setPrefix] = useState("");
  const { data, loading, error, reload } = useLoad(() => miaApi.getAudit(prefix || undefined, 100), [prefix]);
  return (
    <SectionCard title="Activity log (audit)" testId="mia-audit-card" actions={(
      <NativeSelect aria-label="Filter activity" data-testid="mia-audit-filter" className="h-8 w-44 text-xs" value={prefix} onChange={(e) => setPrefix(e.target.value)}>
        {AUDIT_FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </NativeSelect>
    )}>
      {loading && !data && <LoadingBlock rows={3} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyBlock title="No activity recorded" />}
      {data && data.data.length > 0 && (
        <div className="overflow-x-auto"><table className="w-full text-xs" data-testid="mia-audit-table">
          <thead className="text-left text-muted-foreground"><tr><th className="py-1 pr-3">When (SA)</th><th className="pr-3">Action</th><th className="pr-3">Target</th><th className="pr-3">Actor</th><th>Detail</th></tr></thead>
          <tbody>{data.data.map((e) => (
            <tr key={e.id} className="border-t align-top"><td className="py-1 pr-3 whitespace-nowrap">{formatSast(e.at)}</td><td className="pr-3 font-mono">{e.action}</td><td className="pr-3">{e.target_type ?? "-"}</td><td className="pr-3">{e.actor_user_id ? e.actor_user_id.slice(0, 8) : "system"}</td><td className="font-mono break-all">{e.detail ? JSON.stringify(e.detail) : ""}</td></tr>))}</tbody>
        </table></div>
      )}
    </SectionCard>
  );
}

export default function MiaOperationsPage() {
  return (
    <SalesAssistantShell>
      <CostsCard />
      <FailuresCard />
      <AuditCard />
    </SalesAssistantShell>
  );
}
