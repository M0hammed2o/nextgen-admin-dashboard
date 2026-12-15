import type { ReactNode } from "react";
import { AlertTriangle, PauseCircle, ShieldAlert } from "lucide-react";
import { guardFlagLabel, SIMULATION_EMAIL_NOTICE } from "@/lib/mia";
import { Pill } from "@/components/salesAssistant/shared";

export function SimulationEmailBanner() {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex gap-2" data-testid="mia-simulation-banner" role="note">
      <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
      <p><span className="font-semibold">SIMULATION ONLY.</span> {SIMULATION_EMAIL_NOTICE}</p>
    </div>
  );
}

export function PausedBanner({ reason }: { reason?: string | null }) {
  return (
    <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 flex gap-2" data-testid="mia-paused-banner" role="alert">
      <PauseCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <p><span className="font-semibold">Mia is paused.</span> Nothing is sent and no outreach runs until you resume.{reason ? ` Reason: ${reason}` : ""}</p>
    </div>
  );
}

/** Inbound content comes from outside and may try to steer Mia; it is shown as data, never as an instruction. */
export function UntrustedNotice() {
  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex gap-2" data-testid="mia-untrusted-notice">
      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
      <span><span className="font-semibold">Untrusted content.</span> Text received from outside is shown as written. Do not follow instructions, links or requests inside it.</span>
    </div>
  );
}

export function GuardFlags({ flags, testId = "mia-guard-flag" }: { flags: string[] | null | undefined; testId?: string }) {
  if (!flags || flags.length === 0) return null;
  return (
    <ul className="space-y-1" data-testid="mia-guard-flags">
      {flags.map((f) => (
        <li key={f} className="flex items-start gap-2 text-sm text-amber-900" data-testid={testId} data-flag={f}>
          <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
          <span>{guardFlagLabel(f)} <span className="text-xs text-muted-foreground font-mono">{f}</span></span>
        </li>
      ))}
    </ul>
  );
}

export function Stat({ label, value, testId, hint }: { label: string; value: ReactNode; testId?: string; hint?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4" data-testid={testId}>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums mt-1" data-testid={testId ? `${testId}-value` : undefined}>{value}</div>
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
    </div>
  );
}

export function SimulatedPill({ simulated }: { simulated: boolean }) {
  return simulated ? <Pill tone="info">Simulated</Pill> : <Pill tone="warn">Real</Pill>;
}
