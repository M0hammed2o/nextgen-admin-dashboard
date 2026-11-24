import { useState } from "react";
import { OctagonAlert } from "lucide-react";
import { toast } from "sonner";
import { salesAssistantApi } from "@/api/salesAssistant";
import { SUPPRESSION_REASONS, type SalesSettings, type SettingsUpdateBody } from "@/types/salesAssistant";
import { errorMessage, formatSast, humanise } from "@/lib/salesAssistant";
import { centsToRandsInput, randsToCents } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyBlock, ErrorBlock, Field, LoadingBlock, NativeSelect, Pill, SalesAssistantShell, SectionCard, useLoad,
} from "@/components/salesAssistant/shared";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";

type DayKey = "weekday" | "saturday" | "sunday";
const DAYS: { key: DayKey; label: string }[] = [
  { key: "weekday", label: "Monday to Friday" }, { key: "saturday", label: "Saturday" }, { key: "sunday", label: "Sunday" },
];

function EmergencyStopCard({ s, onChanged }: { s: SalesSettings; onChanged: (s: SalesSettings) => void }) {
  const [stopOpen, setStopOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);
  // The settings payload has no actor; the audit trail does.
  const audit = useLoad(() => salesAssistantApi.getAudit(100), [s.emergency_stop_at]);
  const who = s.emergency_stop
    ? audit.data?.data.find((e) => e.action.endsWith("emergency_stop.on"))?.actor_user_id ?? null
    : null;

  return (
    <SectionCard title="Emergency stop" testId="sa-emergency-card">
      {s.emergency_stop ? (
        <div className="space-y-3" data-testid="sa-emergency-active">
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
            <OctagonAlert className="w-6 h-6 shrink-0" />
            <div className="text-sm space-y-1">
              <p className="font-semibold">EMERGENCY STOP IS ACTIVE. Mia cannot place any call, and running campaigns were paused.</p>
              <p>Activated {formatSast(s.emergency_stop_at)} (SA time){who ? ` by admin ${who}` : ""}.</p>
              <p data-testid="sa-emergency-reason">Reason: {s.emergency_stop_reason ?? "none recorded"}</p>
            </div>
          </div>
          <Button variant="outline" data-testid="sa-emergency-release" onClick={() => setReleaseOpen(true)}>Release emergency stop</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Immediately blocks every call and pauses running campaigns. Use this if Mia misbehaves.</p>
          <Button variant="destructive" size="lg" className="w-full sm:w-auto text-base font-bold tracking-wide" data-testid="sa-emergency-stop" onClick={() => setStopOpen(true)}>
            EMERGENCY STOP
          </Button>
        </div>
      )}
      <ActionDialog
        open={stopOpen} onOpenChange={setStopOpen} testId="sa-emergency-dialog" title="Activate the emergency stop?"
        description="All calls will be blocked and running campaigns paused until someone releases the stop."
        reasonLabel="Reason" reasonRequired confirmLabel="Stop everything now" destructive
        onConfirm={async (reason) => { onChanged(await salesAssistantApi.setEmergencyStop(true, reason)); toast.warning("Emergency stop activated"); }}
      />
      <ActionDialog
        open={releaseOpen} onOpenChange={setReleaseOpen} testId="sa-release-dialog" title="Release the emergency stop?"
        description="Calls become possible again. Campaigns that were paused stay paused until you resume them." confirmLabel="Release"
        onConfirm={async () => { onChanged(await salesAssistantApi.setEmergencyStop(false)); toast.success("Emergency stop released"); }}
      />
    </SectionCard>
  );
}

function CallingWindowCard({ s, onChanged }: { s: SalesSettings; onChanged: (s: SalesSettings) => void }) {
  const [w, setW] = useState(() => Object.fromEntries(DAYS.map(({ key }) => {
    const span = s.calling_window[key];
    return [key, { on: !!span, start: span?.[0] ?? "09:00", end: span?.[1] ?? "17:00" }];
  })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setBusy(true); setError("");
    try {
      const body: SettingsUpdateBody = {
        calling_window: Object.fromEntries(DAYS.map(({ key }) => [key, w[key].on ? [w[key].start, w[key].end] : null])),
      };
      onChanged(await salesAssistantApi.updateSettings(body));
      toast.success("Calling window saved");
    } catch (e) {
      setError(errorMessage(e, "Could not save the calling window"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title="Calling window (SA time)" testId="sa-window-card">
      <p className="text-xs text-muted-foreground mb-3">You can only narrow the legal direct-marketing window, never widen it. The server rejects anything wider.</p>
      <div className="space-y-3">
        {DAYS.map(({ key, label }) => {
          const legal = s.legal_window[key];
          return (
            <div key={key} className="flex flex-wrap items-center gap-3 text-sm" data-testid={`sa-window-${key}`}>
              <label className="flex items-center gap-2 w-40">
                <input type="checkbox" disabled={!legal} data-testid={`sa-window-${key}-on`} checked={w[key].on}
                  onChange={(e) => setW((x) => ({ ...x, [key]: { ...x[key], on: e.target.checked } }))} />
                {label}
              </label>
              <Input type="time" className="w-32" disabled={!w[key].on} data-testid={`sa-window-${key}-start`} value={w[key].start}
                onChange={(e) => setW((x) => ({ ...x, [key]: { ...x[key], start: e.target.value } }))} />
              <span>to</span>
              <Input type="time" className="w-32" disabled={!w[key].on} data-testid={`sa-window-${key}-end`} value={w[key].end}
                onChange={(e) => setW((x) => ({ ...x, [key]: { ...x[key], end: e.target.value } }))} />
              <Pill tone={legal ? "neutral" : "bad"} data-testid={`sa-window-${key}-legal`}>
                {legal ? `Legal window ${legal[0]} to ${legal[1]}` : "Not permitted by law"}
              </Pill>
            </div>
          );
        })}
      </div>
      {error && <p role="alert" className="text-sm text-destructive mt-3" data-testid="sa-window-error">{error}</p>}
      <Button className="mt-4" data-testid="sa-window-save" disabled={busy} onClick={save}>{busy ? "Saving..." : "Save calling window"}</Button>
    </SectionCard>
  );
}

function LimitsCard({ s, onChanged }: { s: SalesSettings; onChanged: (s: SalesSettings) => void }) {
  const profiles = useLoad(() => salesAssistantApi.getCostProfiles(), []);
  const [f, setF] = useState({
    daily_call_cap: String(s.daily_call_cap),
    budget: centsToRandsInput(s.monthly_budget_cap_cents),
    max_call_seconds: String(s.max_call_seconds),
    transcript_retention_days: String(s.transcript_retention_days),
    unconsented_lead_retention_days: String(s.unconsented_lead_retention_days),
    max_attempts_total: String(s.follow_up_rules.max_attempts_total),
    min_hours_between_attempts: String(s.follow_up_rules.min_hours_between_attempts),
    callback_grace_minutes: String(s.follow_up_rules.callback_grace_minutes),
    holidays: s.public_holidays.join("\n"),
    cost_profile: s.cost_profile,
  });
  const [retryNoAnswer, setRetryNoAnswer] = useState(s.follow_up_rules.retry_no_answer);
  const [retryVoicemail, setRetryVoicemail] = useState(s.follow_up_rules.retry_voicemail);
  const [leaveVoicemail, setLeaveVoicemail] = useState(s.leave_voicemail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async () => {
    setError("");
    const ints = (k: keyof typeof f, label: string): number => {
      const n = Number(f[k]);
      if (!Number.isInteger(n) || n < 0) throw new Error(`${label} must be a whole number, 0 or more`);
      return n;
    };
    let body: SettingsUpdateBody;
    try {
      const holidays = f.holidays.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
      for (const h of holidays) if (!/^\d{4}-\d{2}-\d{2}$/.test(h)) throw new Error(`"${h}" is not a date. Use YYYY-MM-DD.`);
      body = {
        daily_call_cap: ints("daily_call_cap", "Daily call cap"),
        monthly_budget_cap_cents: randsToCents(f.budget),
        max_call_seconds: ints("max_call_seconds", "Maximum call length"),
        transcript_retention_days: ints("transcript_retention_days", "Transcript retention"),
        unconsented_lead_retention_days: ints("unconsented_lead_retention_days", "Unconsented lead retention"),
        leave_voicemail: leaveVoicemail,
        cost_profile: f.cost_profile,
        public_holidays: holidays,
        follow_up_rules: {
          max_attempts_total: ints("max_attempts_total", "Maximum attempts"),
          min_hours_between_attempts: ints("min_hours_between_attempts", "Hours between attempts"),
          callback_grace_minutes: ints("callback_grace_minutes", "Callback grace"),
          retry_no_answer: retryNoAnswer, retry_voicemail: retryVoicemail,
        },
      };
    } catch (e) {
      setError(errorMessage(e, "Check the values")); return;
    }
    setBusy(true);
    try {
      onChanged(await salesAssistantApi.updateSettings(body));
      toast.success("Settings saved");
    } catch (e) {
      setError(errorMessage(e, "Could not save settings"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title="Caps, retention, follow-up rules and costs" testId="sa-limits-card">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Field label="Daily call cap"><Input type="number" min={0} data-testid="sa-set-daily-cap" value={f.daily_call_cap} onChange={set("daily_call_cap")} /></Field>
        <Field label="Monthly budget (rand)"><Input inputMode="decimal" data-testid="sa-set-budget" value={f.budget} onChange={set("budget")} /></Field>
        <Field label="Maximum call length (seconds)"><Input type="number" min={0} data-testid="sa-set-max-seconds" value={f.max_call_seconds} onChange={set("max_call_seconds")} /></Field>
        <Field label="Transcript retention (days)"><Input type="number" min={0} data-testid="sa-set-transcript-days" value={f.transcript_retention_days} onChange={set("transcript_retention_days")} /></Field>
        <Field label="Unconsented lead retention (days)"><Input type="number" min={0} data-testid="sa-set-lead-days" value={f.unconsented_lead_retention_days} onChange={set("unconsented_lead_retention_days")} /></Field>
        <Field label="Cost profile (estimates)">
          <NativeSelect data-testid="sa-set-cost-profile" value={f.cost_profile} onChange={set("cost_profile")}>
            {profiles.data?.profiles.map((p) => <option key={p.key} value={p.key}>{String(p.label ?? p.key)}</option>)}
            {!profiles.data?.profiles.some((p) => p.key === f.cost_profile) && <option value={f.cost_profile}>{f.cost_profile}</option>}
          </NativeSelect>
        </Field>
        <Field label="Max attempts per lead (1-3)"><Input type="number" min={1} max={3} data-testid="sa-set-max-attempts" value={f.max_attempts_total} onChange={set("max_attempts_total")} /></Field>
        <Field label="Hours between attempts (24+)"><Input type="number" min={24} data-testid="sa-set-gap-hours" value={f.min_hours_between_attempts} onChange={set("min_hours_between_attempts")} /></Field>
        <Field label="Callback grace (minutes)"><Input type="number" min={0} data-testid="sa-set-callback-grace" value={f.callback_grace_minutes} onChange={set("callback_grace_minutes")} /></Field>
        <div className="sm:col-span-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" data-testid="sa-set-retry-no-answer" checked={retryNoAnswer} onChange={(e) => setRetryNoAnswer(e.target.checked)} />Retry after no answer</label>
          <label className="flex items-center gap-2"><input type="checkbox" data-testid="sa-set-retry-voicemail" checked={retryVoicemail} onChange={(e) => setRetryVoicemail(e.target.checked)} />Retry after voicemail</label>
          <label className="flex items-center gap-2"><input type="checkbox" data-testid="sa-set-leave-voicemail" checked={leaveVoicemail} onChange={(e) => setLeaveVoicemail(e.target.checked)} />Leave a voicemail message</label>
        </div>
        <div className="sm:col-span-3">
          <Field label="Extra public holidays (YYYY-MM-DD, one per line)" hint="Standard South African public holidays are built in.">
            <Textarea rows={2} data-testid="sa-set-holidays" value={f.holidays} onChange={set("holidays")} />
          </Field>
        </div>
      </div>
      {s.recording_enabled && <p className="text-xs text-muted-foreground mt-2">Call recording is enabled.</p>}
      {error && <p role="alert" className="text-sm text-destructive mt-3" data-testid="sa-settings-error">{error}</p>}
      <Button className="mt-4" data-testid="sa-settings-save" disabled={busy} onClick={save}>{busy ? "Saving..." : "Save settings"}</Button>
    </SectionCard>
  );
}

function SuppressionCard() {
  const { data, loading, error, reload } = useLoad(() => salesAssistantApi.listSuppressions(100), []);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("OPT_OUT_REQUEST");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const add = async () => {
    if (!phone.trim() && !email.trim()) { setFormError("Enter a phone number or an e-mail address"); return; }
    setBusy(true); setFormError("");
    try {
      const res = await salesAssistantApi.addSuppression({
        ...(phone.trim() ? { phone: phone.trim() } : {}), ...(email.trim() ? { email: email.trim() } : {}),
        reason, ...(note.trim() ? { note: note.trim() } : {}),
      });
      toast.success(`Suppressed. ${res.leads_updated} lead(s) updated.`);
      setPhone(""); setEmail(""); setNote("");
      reload();
    } catch (e) {
      setFormError(errorMessage(e, "Could not add to the suppression list"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title="Suppression list (do not contact)" testId="sa-suppression-card">
      <p className="text-xs text-muted-foreground mb-3">Numbers and e-mail addresses are stored only as one-way hashes, so they are never shown here.</p>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
        <Field label="Phone"><Input data-testid="sa-suppress-phone" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <Field label="E-mail"><Input data-testid="sa-suppress-email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Reason">
          <NativeSelect data-testid="sa-suppress-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
            {SUPPRESSION_REASONS.map((r) => <option key={r} value={r}>{humanise(r)}</option>)}
          </NativeSelect>
        </Field>
        <Button data-testid="sa-suppress-add" disabled={busy} onClick={add}>Add to list</Button>
      </div>
      <div className="mt-2"><Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
      {formError && <p role="alert" className="text-sm text-destructive mt-2" data-testid="sa-suppress-error">{formError}</p>}
      <div className="mt-4">
        {loading && !data && <LoadingBlock rows={2} />}
        {error && <ErrorBlock message={error} onRetry={reload} />}
        {data && data.data.length === 0 && <EmptyBlock title="Nobody is suppressed yet" />}
        {data && data.data.length > 0 && (
          <table className="w-full text-sm" data-testid="sa-suppression-table">
            <thead className="text-xs text-left text-muted-foreground"><tr><th className="py-1">Reason</th><th>Covers</th><th>Note</th><th>Added (SA time)</th></tr></thead>
            <tbody>
              {data.data.map((x) => (
                <tr key={x.id} className="border-t" data-testid="sa-suppression-row">
                  <td className="py-1.5">{humanise(x.reason)}</td>
                  <td>{[x.has_phone && "Phone", x.has_email && "E-mail"].filter(Boolean).join(" and ") || "-"}</td>
                  <td className="text-muted-foreground">{x.note ?? ""}</td>
                  <td>{formatSast(x.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && <p className="text-xs text-muted-foreground mt-2">{data.total} suppressed in total.</p>}
      </div>
    </SectionCard>
  );
}

function RetentionCard() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ transcripts_purged: number; leads_erased: number } | null>(null);
  return (
    <SectionCard title="Retention" testId="sa-retention-card">
      <p className="text-sm text-muted-foreground mb-3">Deletes transcripts past their retention date, and erases leads that never gained consent and have been idle past the configured period. Call outcomes and costs stay.</p>
      <Button variant="outline" data-testid="sa-retention-purge" onClick={() => setOpen(true)}>Run retention purge</Button>
      {result && <p className="text-sm mt-3" data-testid="sa-retention-result">Purged {result.transcripts_purged} transcript(s) and erased {result.leads_erased} lead(s).</p>}
      <ActionDialog
        open={open} onOpenChange={setOpen} testId="sa-retention-dialog" title="Run the retention purge?"
        description="This permanently deletes data that is past its retention period. It cannot be undone." confirmLabel="Run purge" destructive
        onConfirm={async () => { setResult(await salesAssistantApi.purgeRetention()); }}
      />
    </SectionCard>
  );
}

function AuditCard() {
  const { data, loading, error, reload } = useLoad(() => salesAssistantApi.getAudit(100), []);
  return (
    <SectionCard title="Recent sales audit log" testId="sa-audit-card">
      {loading && !data && <LoadingBlock rows={3} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyBlock title="No audit events yet" />}
      {data && data.data.length > 0 && (
        <div className="max-h-96 overflow-y-auto">
          <table className="w-full text-sm" data-testid="sa-audit-table">
            <thead className="text-xs text-left text-muted-foreground"><tr><th className="py-1">When (SA time)</th><th>Action</th><th>Target</th><th>Admin</th></tr></thead>
            <tbody>
              {data.data.map((e) => (
                <tr key={e.id} className="border-t" data-testid="sa-audit-row">
                  <td className="py-1.5 whitespace-nowrap">{formatSast(e.created_at)}</td>
                  <td className="font-mono text-xs">{e.action}</td>
                  <td className="text-muted-foreground">{e.target_type ?? "-"}</td>
                  <td className="text-muted-foreground font-mono text-xs">{e.actor_user_id ? e.actor_user_id.slice(0, 8) : "system"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

export default function SalesAssistantCompliancePage() {
  const { data, loading, error, reload, setData } = useLoad(() => salesAssistantApi.getSettings(), []);
  return (
    <SalesAssistantShell>
      {loading && !data && <LoadingBlock rows={4} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && (
        <div className="space-y-5">
          <EmergencyStopCard s={data} onChanged={setData} />
          <CallingWindowCard key={`w-${JSON.stringify(data.calling_window)}`} s={data} onChanged={setData} />
          <LimitsCard key={`l-${data.cost_profile}-${data.daily_call_cap}-${data.monthly_budget_cap_cents}`} s={data} onChanged={setData} />
          <SuppressionCard />
          <RetentionCard />
          <AuditCard />
        </div>
      )}
    </SalesAssistantShell>
  );
}
