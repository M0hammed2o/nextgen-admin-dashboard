import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PauseCircle, PlayCircle } from "lucide-react";
import { miaApi } from "@/api/mia";
import { salesAssistantApi } from "@/api/salesAssistant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { ErrorBlock, Field, LoadingBlock, Pill, SalesAssistantShell, SectionCard, useLoad } from "@/components/salesAssistant/shared";
import { PausedBanner } from "@/components/mia/parts";
import { ALWAYS_TO_A_PERSON_NOTICE, autonomySummary, buildControlsPatch, categoryLabel, regionLabel, sectorLabel } from "@/lib/mia";
import { centsToRandsInput, randsToCents } from "@/lib/money";
import { errorMessage, formatSast } from "@/lib/salesAssistant";
import type { MiaControls } from "@/types/mia";

function toggle(list: string[], v: string, on: boolean): string[] {
  return on ? [...new Set([...list, v])] : list.filter((x) => x !== v);
}

function AutonomyCard({ c, onSaved }: { c: MiaControls; onSaved: (c: MiaControls) => void }) {
  const [autoSend, setAutoSend] = useState(c.auto_send_enabled);
  const [cats, setCats] = useState<string[]>(c.auto_send_categories);
  const [cap, setCap] = useState(String(c.auto_send_daily_cap));
  const [conf, setConf] = useState(String(c.auto_send_min_confidence));
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  useEffect(() => { setAutoSend(c.auto_send_enabled); setCats(c.auto_send_categories); setCap(String(c.auto_send_daily_cap)); setConf(String(c.auto_send_min_confidence)); }, [c]);

  const save = async () => {
    setError("");
    const { patch, error: err } = buildControlsPatch(c, { autoSend, categories: cats, dailyCap: cap, minConfidence: conf });
    if (err) { setError(err); return; }
    setBusy(true);
    try { onSaved(await miaApi.updateControls(patch)); toast.success("Autonomy settings saved"); } catch (e) { setError(errorMessage(e, "Could not save")); } finally { setBusy(false); }
  };

  return (
    <SectionCard title="Automatic replies (autonomy)" testId="mia-autonomy-card">
      <div className="space-y-4 text-sm">
        <div className="rounded-md border bg-muted/40 p-3 space-y-1" data-testid="mia-autonomy-effective">
          <div><span className="font-medium">Deployment ceiling</span> (set on the server, cannot be changed here):{" "}
            {c.env_auto_send_ceiling.length ? c.env_auto_send_ceiling.map((x) => <Pill key={x} className="mr-1" data-testid="mia-ceiling-pill">{categoryLabel(x)}</Pill>) : <Pill tone="warn" data-testid="mia-ceiling-empty">Empty: nothing can be automatic</Pill>}
          </div>
          <div><span className="font-medium">Effective right now</span> (your choice, the ceiling and routine-only combined):{" "}
            {c.effective_auto_send_categories.length ? c.effective_auto_send_categories.map((x) => <Pill key={x} tone="good" className="mr-1" data-testid="mia-effective-pill">{categoryLabel(x)}</Pill>) : <Pill tone="neutral" data-testid="mia-effective-none">None</Pill>}
          </div>
          <p className="text-muted-foreground" data-testid="mia-autonomy-explain">{autonomySummary(c)}</p>
        </div>

        <label className="flex items-center gap-2 font-medium"><input type="checkbox" data-testid="mia-autosend-master" checked={autoSend} onChange={(e) => setAutoSend(e.target.checked)} />Automatic replies master switch</label>

        <fieldset className="space-y-1.5">
          <legend className="font-medium">Categories Mia may answer alone</legend>
          {c.routine_categories.map((cat) => (
            <label key={cat} className="flex items-center gap-2">
              <input type="checkbox" data-testid={`mia-cat-${cat}`} checked={cats.includes(cat)} onChange={(e) => setCats(toggle(cats, cat, e.target.checked))} />
              {categoryLabel(cat)}
              {!c.env_auto_send_ceiling.includes(cat) && <span className="text-xs text-amber-700">(blocked by the deployment ceiling)</span>}
            </label>
          ))}
          <p className="text-xs text-muted-foreground" data-testid="mia-always-person">{ALWAYS_TO_A_PERSON_NOTICE}</p>
        </fieldset>

        <div className="grid grid-cols-2 gap-3 max-w-md">
          <Field label="Confidence threshold (50-100)" hint="Below this, a person decides."><Input type="number" min={50} max={100} data-testid="mia-min-confidence" value={conf} onChange={(e) => setConf(e.target.value)} /></Field>
          <Field label="Daily automatic-reply cap (0-200)"><Input type="number" min={0} max={200} data-testid="mia-daily-cap" value={cap} onChange={(e) => setCap(e.target.value)} /></Field>
        </div>
        <p className="text-xs text-muted-foreground">Even then, a reply is only sent automatically if it passes the outbound guard (no price, no unverified claim, no link, AI disclosed), carries no prompt-injection signal, and the sender is not on the do-not-contact list.</p>
        {error && <p role="alert" className="text-sm text-destructive" data-testid="mia-autonomy-error">{error}</p>}
        <Button data-testid="mia-autonomy-save" disabled={busy} onClick={save}>{busy ? "Saving..." : "Save autonomy settings"}</Button>
      </div>
    </SectionCard>
  );
}

function LimitsCard({ c, onSaved }: { c: MiaControls; onSaved: (c: MiaControls) => void }) {
  const [research, setResearch] = useState(c.research_enabled);
  const [monthly, setMonthly] = useState(String(c.research_monthly_requests));
  const [perRun, setPerRun] = useState(String(c.research_per_run));
  const [sectors, setSectors] = useState<string[]>(c.research_sectors);
  const [regions, setRegions] = useState<string[]>(c.research_regions);
  const [aiBudget, setAiBudget] = useState(centsToRandsInput(c.ai_monthly_budget_cents));
  const [aiRate, setAiRate] = useState(String(c.ai_calls_per_minute));
  const [emailCap, setEmailCap] = useState(String(c.campaign_daily_email_cap));
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  useEffect(() => {
    setResearch(c.research_enabled); setMonthly(String(c.research_monthly_requests)); setPerRun(String(c.research_per_run));
    setSectors(c.research_sectors); setRegions(c.research_regions); setAiBudget(centsToRandsInput(c.ai_monthly_budget_cents));
    setAiRate(String(c.ai_calls_per_minute)); setEmailCap(String(c.campaign_daily_email_cap));
  }, [c]);

  const save = async () => {
    setError("");
    const m = Number(monthly), p = Number(perRun), r = Number(aiRate), e = Number(emailCap);
    if (![m, p, r, e].every(Number.isInteger) || m < 0 || p < 0 || r < 0 || e < 0) { setError("Limits must be whole numbers, 0 or more"); return; }
    if (e > 500 || p > 500 || r > 600) { setError("Per-run research is at most 500, AI calls per minute at most 600 and the daily campaign e-mail cap at most 500"); return; }
    let cents: number;
    try { cents = randsToCents(aiBudget); } catch (x) { setError(errorMessage(x, "Invalid AI budget")); return; }
    setBusy(true);
    try {
      onSaved(await miaApi.updateControls({
        research_enabled: research, research_monthly_requests: m, research_per_run: p, research_sectors: sectors, research_regions: regions,
        ai_monthly_budget_cents: cents, ai_calls_per_minute: r, campaign_daily_email_cap: e,
      }));
      toast.success("Research and budget settings saved");
    } catch (x) { setError(errorMessage(x, "Could not save")); } finally { setBusy(false); }
  };

  return (
    <SectionCard title="Research, AI budget and campaign limits" testId="mia-limits-card">
      <div className="space-y-4 text-sm">
        <label className="flex items-center gap-2 font-medium"><input type="checkbox" data-testid="mia-research-enabled" checked={research} onChange={(e) => setResearch(e.target.checked)} />Scheduled research enabled</label>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Field label="Research requests per month"><Input type="number" min={0} value={monthly} onChange={(e) => setMonthly(e.target.value)} /></Field>
          <Field label="Requests per run (0-500)"><Input type="number" min={0} max={500} value={perRun} onChange={(e) => setPerRun(e.target.value)} /></Field>
          <Field label="Campaign e-mail cap per day (0-500)"><Input type="number" min={0} max={500} data-testid="mia-email-cap" value={emailCap} onChange={(e) => setEmailCap(e.target.value)} /></Field>
          <Field label="AI budget per month (rand)" hint="0 means Mia never calls an AI model and uses fixed templates."><Input inputMode="decimal" data-testid="mia-ai-budget" value={aiBudget} onChange={(e) => setAiBudget(e.target.value)} /></Field>
          <Field label="AI calls per minute (0-600)"><Input type="number" min={0} max={600} value={aiRate} onChange={(e) => setAiRate(e.target.value)} /></Field>
        </div>
        <fieldset><legend className="font-medium mb-1">Sectors to research</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">{c.sectors.map((s) => <label key={s} className="flex items-center gap-1.5"><input type="checkbox" checked={sectors.includes(s)} onChange={(e) => setSectors(toggle(sectors, s, e.target.checked))} />{sectorLabel(s)}</label>)}</div>
        </fieldset>
        <fieldset><legend className="font-medium mb-1">Regions to research</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">{c.regions.map((s) => <label key={s} className="flex items-center gap-1.5"><input type="checkbox" checked={regions.includes(s)} onChange={(e) => setRegions(toggle(regions, s, e.target.checked))} />{regionLabel(s)}</label>)}</div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive" data-testid="mia-limits-error">{error}</p>}
        <Button data-testid="mia-limits-save" disabled={busy} onClick={save}>{busy ? "Saving..." : "Save limits"}</Button>
      </div>
    </SectionCard>
  );
}

function EmergencyCard() {
  const { data, loading, error, reload, setData } = useLoad(() => salesAssistantApi.getSettings(), []);
  const [stopOpen, setStopOpen] = useState(false); const [releaseOpen, setReleaseOpen] = useState(false);
  return (
    <SectionCard title="Emergency stop" testId="mia-emergency-card">
      {loading && !data && <LoadingBlock rows={1} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && (
        <div className="space-y-3 text-sm">
          {data.emergency_stop ? (
            <div className="rounded-md border border-red-300 bg-red-50 p-3 text-red-900" role="alert" data-testid="mia-emergency-active">
              <p className="font-semibold">Emergency stop is ACTIVE. All outreach is halted.</p>
              <p>Since {formatSast(data.emergency_stop_at)} (SA time). Reason: {data.emergency_stop_reason ?? "none recorded"}.</p>
            </div>
          ) : <p>The emergency stop is off. Use it to halt every call and campaign at once, for the whole sales assistant.</p>}
          {data.emergency_stop
            ? <Button variant="outline" data-testid="mia-emergency-release" onClick={() => setReleaseOpen(true)}>Release emergency stop</Button>
            : <Button variant="destructive" data-testid="mia-emergency-stop" onClick={() => setStopOpen(true)}>Emergency stop</Button>}
        </div>
      )}
      <ActionDialog open={stopOpen} onOpenChange={setStopOpen} testId="mia-emergency-dialog" title="Activate the emergency stop?" destructive confirmLabel="Stop everything now"
        description="Halts all sales outreach immediately, including e-mail campaigns and calls. Campaigns cannot be started until you release it." reasonLabel="Reason" reasonRequired
        onConfirm={async (reason) => { setData(await salesAssistantApi.setEmergencyStop(true, reason)); toast.warning("Emergency stop activated"); }} />
      <ActionDialog open={releaseOpen} onOpenChange={setReleaseOpen} testId="mia-release-dialog" title="Release the emergency stop?" confirmLabel="Release"
        description="Outreach may resume (campaigns stay as they were; start them again as needed)."
        onConfirm={async () => { setData(await salesAssistantApi.setEmergencyStop(false)); toast.success("Emergency stop released"); }} />
    </SectionCard>
  );
}

export default function MiaControlsPage() {
  const { data: c, loading, error, reload, setData } = useLoad(() => miaApi.getControls(), []);
  const [pauseOpen, setPauseOpen] = useState(false); const [resumeOpen, setResumeOpen] = useState(false);
  return (
    <SalesAssistantShell>
      {c?.paused && <PausedBanner reason={c.paused_reason} />}
      {loading && !c && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {c && (
        <>
          <SectionCard title="Pause Mia" testId="mia-pause-card" actions={c.paused
            ? <Button size="sm" className="gap-1.5" data-testid="mia-resume" onClick={() => setResumeOpen(true)}><PlayCircle className="w-4 h-4" />Resume Mia</Button>
            : <Button size="sm" variant="destructive" className="gap-1.5" data-testid="mia-pause" onClick={() => setPauseOpen(true)}><PauseCircle className="w-4 h-4" />Pause Mia</Button>}>
            <p className="text-sm">{c.paused ? `Mia is paused${c.paused_at ? ` since ${formatSast(c.paused_at)}` : ""}.` : "Mia is running. Pausing stops all sending, research and campaigns, and makes nothing automatic."}</p>
          </SectionCard>
          <EmergencyCard />
          <AutonomyCard c={c} onSaved={setData} />
          <LimitsCard c={c} onSaved={setData} />
          <ActionDialog open={pauseOpen} onOpenChange={setPauseOpen} testId="mia-pause-dialog" title="Pause Mia?" destructive confirmLabel="Pause Mia"
            description="Nothing is sent (not even approved drafts), no research or campaigns run, and nothing is automatic until you resume." reasonLabel="Reason (optional)"
            onConfirm={async (reason) => { setData(await miaApi.pause(reason || undefined)); toast.warning("Mia paused"); }} />
          <ActionDialog open={resumeOpen} onOpenChange={setResumeOpen} testId="mia-resume-dialog" title="Resume Mia?" confirmLabel="Resume Mia"
            description="Mia resumes within the settings saved below. An active emergency stop still blocks outreach."
            onConfirm={async () => { setData(await miaApi.resume()); toast.success("Mia resumed"); }} />
        </>
      )}
    </SalesAssistantShell>
  );
}
