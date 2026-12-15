import { useCallback, useEffect, useRef, useState, type ReactNode, type SelectHTMLAttributes } from "react";
import { NavLink } from "react-router-dom";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { errorMessage, eligibilityMessage, humanise } from "@/lib/salesAssistant";

// ── Data loading (loading / error / retry), same shape the other admin pages use ──

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const reload = useCallback(() => {
    const mine = ++seq.current;
    setLoading(true);
    setError("");
    fnRef.current()
      .then((d) => { if (mine === seq.current) setData(d); })
      .catch((e: unknown) => { if (mine === seq.current) setError(errorMessage(e, "Failed to load")); })
      .finally(() => { if (mine === seq.current) setLoading(false); });
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, deps);
  return { data, loading, error, reload, setData };
}

export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" data-testid="sa-loading">
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="text-center py-10" role="alert" data-testid="sa-error">
      <p className="text-destructive mb-3 text-sm">{message}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Retry</Button>}
    </div>
  );
}

export function EmptyBlock({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="text-center py-10 text-sm" data-testid="sa-empty">
      <p className="font-medium">{title}</p>
      {hint && <p className="text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

// ── Shell: persistent simulation badge + section tabs ──

export const SALES_ASSISTANT_TABS = [
  { to: "/sales-assistant", label: "Dashboard", end: true },
  { to: "/sales-assistant/mia", label: "Mia overview", end: true },
  { to: "/sales-assistant/mia/research", label: "Research" },
  { to: "/sales-assistant/leads", label: "Leads" },
  { to: "/sales-assistant/mia/inbox", label: "Conversations" },
  { to: "/sales-assistant/mia/drafts", label: "Drafts & follow-ups" },
  { to: "/sales-assistant/mia/email-campaigns", label: "E-mail campaigns" },
  { to: "/sales-assistant/mia/consultations", label: "Consultations" },
  { to: "/sales-assistant/appointments", label: "Meetings" },
  { to: "/sales-assistant/compliance", label: "Consent, suppression & audit" },
  { to: "/sales-assistant/mia/controls", label: "Autonomy & controls" },
  { to: "/sales-assistant/mia/operations", label: "Costs, failures & activity" },
  { to: "/sales-assistant/campaigns", label: "Call campaigns" },
  { to: "/sales-assistant/calls", label: "Calls" },
  { to: "/sales-assistant/knowledge", label: "Knowledge base" },
];

export function SimulationBadge() {
  return (
    <span
      data-testid="sa-sim-badge"
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900"
    >
      <ShieldAlert className="w-3.5 h-3.5" />
      SIMULATION MODE: no real calls or messages
    </span>
  );
}

export function SalesAssistantShell({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SimulationBadge />
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <nav className="flex flex-wrap gap-1 border-b" aria-label="AI Sales sections">
        {SALES_ASSISTANT_TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              cn("px-3 py-2 text-sm font-medium -mb-px border-b-2 transition-colors",
                isActive ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      {children}
    </div>
  );
}

// ── Small form/UI atoms ──

export function NativeSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn("h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring", className)}
    />
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Pill({ children, tone = "neutral", className, ...rest }: {
  children: ReactNode; tone?: "neutral" | "good" | "warn" | "bad" | "info"; className?: string; "data-testid"?: string;
}) {
  const tones = {
    neutral: "bg-muted text-foreground border-border",
    good: "bg-emerald-100 text-emerald-800 border-emerald-200",
    warn: "bg-amber-100 text-amber-800 border-amber-200",
    bad: "bg-red-100 text-red-800 border-red-200",
    info: "bg-sky-100 text-sky-800 border-sky-200",
  };
  return (
    <span {...rest} className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", tones[tone], className)}>
      {children}
    </span>
  );
}

const GOOD = new Set(["DEMO_CONFIRMED", "CUSTOMER", "CONFIRMED", "COMPLETED", "ACTIVE", "GRANTED", "UPHELD", "DONE"]);
const WARN = new Set(["DEMO_REQUESTED", "INTERESTED", "REQUESTED_CALLBACK", "CALLBACK_REQUESTED", "PENDING_REQUEST", "FLAGGED", "PAUSED", "DRAFT", "HANDOVER_REQUESTED", "CORRECTED", "RESCHEDULED", "QUEUED"]);
const BAD = new Set(["DO_NOT_CONTACT", "OPTED_OUT", "WRONG_NUMBER", "NOT_INTERESTED", "CANCELLED", "NO_SHOW", "WITHDRAWN", "PROVIDER_ERROR", "FAILED", "CONTACT_NOT_PERMITTED", "BLOCKED", "SKIPPED_INELIGIBLE"]);

export function toneFor(value: string | null | undefined): "neutral" | "good" | "warn" | "bad" {
  if (!value) return "neutral";
  if (GOOD.has(value)) return "good";
  if (WARN.has(value)) return "warn";
  if (BAD.has(value) || value.startsWith("BLOCKED_")) return "bad";
  return "neutral";
}

export function StatusPill({ value, label, ...rest }: { value: string | null | undefined; label?: string; "data-testid"?: string }) {
  return <Pill tone={toneFor(value)} {...rest}>{label ?? humanise(value)}</Pill>;
}

/** A list of blocking codes, each rendered as a human-readable reason (unknown codes shown raw). */
export function CodeReasons({ codes, testId = "sa-eligibility-code" }: { codes: string[] | null | undefined; testId?: string }) {
  if (!codes || codes.length === 0) return null;
  return (
    <ul className="space-y-1.5">
      {codes.map((c) => (
        <li key={c} className="flex items-start gap-2 text-sm" data-testid={testId} data-code={c}>
          <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
          <span>{eligibilityMessage(c)}{eligibilityMessage(c) !== c && <span className="ml-1.5 text-xs text-muted-foreground font-mono">{c}</span>}</span>
        </li>
      ))}
    </ul>
  );
}

export function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words">{children ?? "-"}</dd>
    </div>
  );
}

export function SectionCard({ title, children, actions, testId }: { title: string; children: ReactNode; actions?: ReactNode; testId?: string }) {
  return (
    <section className="rounded-xl border bg-card" data-testid={testId}>
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b">
        <h3 className="text-sm font-semibold">{title}</h3>
        {actions}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
