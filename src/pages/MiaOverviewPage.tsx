import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { PauseCircle, PlayCircle } from "lucide-react";
import { miaApi } from "@/api/mia";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { ErrorBlock, LoadingBlock, Pill, SalesAssistantShell, SectionCard, useLoad } from "@/components/salesAssistant/shared";
import { PausedBanner, Stat } from "@/components/mia/parts";
import { autonomySummary } from "@/lib/mia";
import { formatSast } from "@/lib/salesAssistant";
import type { PerformancePeriod } from "@/types/mia";

const PERF_TILES: [keyof import("@/types/mia").Performance, string][] = [
  ["researched_companies", "Companies researched"], ["promoted_to_leads", "Promoted to leads"], ["new_leads", "New leads"],
  ["inbound_conversations", "Inbound conversations"], ["replies_sent", "Replies sent"], ["campaign_emails_sent", "Campaign e-mails sent"],
  ["campaign_replies", "Campaign replies"], ["consultations_requested", "Consultations requested"],
  ["consultations_confirmed", "Consultations confirmed"], ["escalations_open", "Open escalations"],
  ["drafts_awaiting_review", "Drafts awaiting review"], ["follow_ups_due_7d", "Follow-ups due (7 days)"],
];

export default function MiaOverviewPage() {
  const [period, setPeriod] = useState<PerformancePeriod>("day");
  const [pauseOpen, setPauseOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const controls = useLoad(() => miaApi.getControls(), []);
  const perf = useLoad(() => miaApi.getPerformance(period), [period]);
  const status = useLoad(() => miaApi.getMailStatus(), []);
  const summary = useLoad(() => miaApi.getDailySummary(), []);
  const c = controls.data;

  return (
    <SalesAssistantShell>
      {c?.paused && <PausedBanner reason={c.paused_reason} />}

      <SectionCard
        title="Mia status"
        testId="mia-status-card"
        actions={c && (c.paused
          ? <Button size="sm" className="gap-1.5" data-testid="mia-resume" onClick={() => setResumeOpen(true)}><PlayCircle className="w-4 h-4" />Resume Mia</Button>
          : <Button size="sm" variant="destructive" className="gap-1.5" data-testid="mia-pause" onClick={() => setPauseOpen(true)}><PauseCircle className="w-4 h-4" />Pause Mia</Button>)}
      >
        {controls.loading && !c && <LoadingBlock rows={2} />}
        {controls.error && <ErrorBlock message={controls.error} onRetry={controls.reload} />}
        {c && (
          <div className="space-y-2 text-sm" data-testid="mia-status">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={c.paused ? "bad" : "good"} data-testid="mia-state-pill">{c.paused ? "Paused" : "Running"}</Pill>
              {c.paused && c.paused_at && <span className="text-muted-foreground">since {formatSast(c.paused_at)} (SA time)</span>}
              {status.data && (
                <Pill tone={status.data.live ? "warn" : "info"} data-testid="mia-mailbox-pill">
                  {status.data.live ? "Live mailbox configured" : "Simulated mailbox"}
                </Pill>
              )}
            </div>
            <p data-testid="mia-autonomy-summary">{autonomySummary(c)}</p>
            <p className="text-xs text-muted-foreground">
              Last mailbox check: {status.data ? formatSast(status.data.last_polled_at) : "-"}. Change the settings under{" "}
              <Link className="underline" to="/sales-assistant/mia/controls">Autonomy and controls</Link>.
            </p>
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Performance"
        testId="mia-performance-card"
        actions={(
          <div className="inline-flex rounded-md border overflow-hidden" role="group" aria-label="Performance period">
            {(["day", "month"] as const).map((p) => (
              <button
                key={p} type="button" data-testid={`mia-period-${p}`} aria-pressed={period === p}
                className={`px-3 py-1 text-xs font-medium ${period === p ? "bg-foreground text-background" : "bg-background"}`}
                onClick={() => setPeriod(p)}
              >{p === "day" ? "Today" : "This month"}</button>
            ))}
          </div>
        )}
      >
        {perf.loading && !perf.data && <LoadingBlock rows={3} />}
        {perf.error && <ErrorBlock message={perf.error} onRetry={perf.reload} />}
        {perf.data && (
          <>
            <p className="text-xs text-muted-foreground mb-3">Since {formatSast(perf.data.since)} (SA time). Open escalations, drafts and follow-ups are current totals, not period totals.</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {PERF_TILES.map(([k, label]) => <Stat key={k} label={label} value={perf.data![k] as number} testId={`mia-perf-${k}`} />)}
            </div>
          </>
        )}
      </SectionCard>

      <SectionCard title="Daily summary (last 24 hours)" testId="mia-summary-card">
        {summary.loading && !summary.data && <LoadingBlock rows={2} />}
        {summary.error && <ErrorBlock message={summary.error} onRetry={summary.reload} />}
        {summary.data && (
          <ul className="text-sm space-y-1" data-testid="mia-summary-lines">
            {summary.data.lines.filter((l) => l.trim()).map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}
          </ul>
        )}
      </SectionCard>

      <ActionDialog
        open={pauseOpen} onOpenChange={setPauseOpen} testId="mia-pause-dialog" title="Pause Mia?" destructive confirmLabel="Pause Mia"
        description="While paused Mia sends nothing (not even approved drafts), runs no research or campaigns, and nothing is automatic. You can resume at any time."
        reasonLabel="Reason (optional)"
        onConfirm={async (reason) => { controls.setData(await miaApi.pause(reason || undefined)); toast.warning("Mia paused"); }}
      />
      <ActionDialog
        open={resumeOpen} onOpenChange={setResumeOpen} testId="mia-resume-dialog" title="Resume Mia?" confirmLabel="Resume Mia"
        description="Mia will start working again within the autonomy settings you have saved. The sales emergency stop, if active, still blocks outreach."
        onConfirm={async () => { controls.setData(await miaApi.resume()); toast.success("Mia resumed"); }}
      />
    </SalesAssistantShell>
  );
}
