import { Link } from "react-router-dom";
import type { SalesCall } from "@/types/salesAssistant";
import {
  formatMicroRands, formatSast, formatTotalCents, guardViolationList, humanise, transcriptTurns,
} from "@/lib/salesAssistant";
import { cn } from "@/lib/utils";
import { CodeReasons, KeyValue, Pill, StatusPill } from "./shared";

export function Transcript({ call }: { call: SalesCall }) {
  const turns = transcriptTurns(call.transcript);
  if (turns.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="sa-transcript-empty">
        {call.transcript_purged_at
          ? `Transcript deleted under the retention policy on ${formatSast(call.transcript_purged_at)}.`
          : "No transcript was recorded for this call."}
      </p>
    );
  }
  return (
    <div className="space-y-2" data-testid="sa-transcript">
      {turns.map((t, i) => {
        const speaker = String(t.speaker ?? t.role ?? "").toUpperCase();
        const system = speaker === "SYSTEM";
        const mia = speaker === "MIA";
        return (
          <div key={i} data-testid="sa-transcript-turn" data-speaker={speaker}
            className={cn("flex", mia ? "justify-start" : system ? "justify-center" : "justify-end")}>
            <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm",
              mia ? "bg-muted" : system ? "bg-transparent text-muted-foreground italic text-xs" : "bg-primary text-primary-foreground")}>
              {!system && <p className="text-[10px] uppercase tracking-wide opacity-70 mb-0.5">{mia ? "Mia" : humanise(speaker)}</p>}
              <p>{t.text}</p>
              {(t.interrupted || typeof t.confidence === "number") && (
                <p className="text-[10px] opacity-70 mt-1 flex gap-2">
                  {t.interrupted && <span data-testid="sa-interrupted">Interrupted</span>}
                  {typeof t.confidence === "number" && <span>Confidence {Math.round(t.confidence * 100)}%</span>}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CostBreakdown({ call }: { call: SalesCall }) {
  const c = call.cost;
  const rows: [string, number][] = [
    ["Telephony", c.telephony_micro_rand], ["Speech to text", c.stt_micro_rand],
    ["Language model", c.llm_micro_rand], ["Text to speech", c.tts_micro_rand],
  ];
  return (
    <div data-testid="sa-cost-breakdown">
      <p className="text-xs text-amber-800 mb-2">Estimated (vendor list prices), simulation{c.profile ? ` · profile ${c.profile}` : ""}</p>
      <table className="w-full text-sm">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k} className="border-b"><td className="py-1">{k}</td><td className="py-1 text-right tabular-nums">{formatMicroRands(v)}</td></tr>
          ))}
          <tr className="font-semibold"><td className="py-1">Total (rounded up to cents)</td>
            <td className="py-1 text-right tabular-nums" data-testid="sa-cost-total-call">{formatTotalCents(c.total_cents)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

/** Outcome, block reasons and transcript of one call: used by the simulate dialog and the call detail page. */
export function CallResult({ call, showLead = false }: { call: SalesCall; showLead?: boolean }) {
  const blocked = call.status === "BLOCKED";
  return (
    <div className="space-y-4" data-testid="sa-call-result">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Outcome</span>
        <StatusPill value={call.outcome ?? call.status} data-testid="sa-call-outcome" />
        <StatusPill value={call.status} />
        <Pill tone="info">{call.mode}</Pill>
        {showLead && call.business_name && (
          <Link to={`/sales-assistant/leads/${call.lead_id}`} className="text-sm underline">{call.business_name}</Link>
        )}
      </div>
      {blocked && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3" data-testid="sa-call-blocked">
          <p className="text-sm font-medium mb-2">No call was placed. Reasons:</p>
          <CodeReasons codes={call.blocked_codes} testId="sa-blocked-code" />
        </div>
      )}
      {!blocked && (
        <>
          {call.summary && <p className="text-sm" data-testid="sa-call-summary">{call.summary}</p>}
          <Transcript call={call} />
        </>
      )}
    </div>
  );
}

export function GuardViolations({ call }: { call: SalesCall }) {
  const v = guardViolationList(call.guard_violations);
  if (v.length === 0) return <p className="text-sm text-muted-foreground" data-testid="sa-no-guard-violations">No guard violations.</p>;
  return (
    <ul className="space-y-1" data-testid="sa-guard-violations">
      {v.map((x, i) => <li key={i} className="text-sm"><Pill tone="warn">{x}</Pill></li>)}
    </ul>
  );
}

export function CallMeta({ call }: { call: SalesCall }) {
  return (
    <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <KeyValue label="Started">{formatSast(call.started_at)}</KeyValue>
      <KeyValue label="Duration">{call.duration_seconds != null ? `${call.duration_seconds}s` : "-"}</KeyValue>
      <KeyValue label="Billable">{call.billable_seconds != null ? `${call.billable_seconds}s` : "-"}</KeyValue>
      <KeyValue label="Answered by">{humanise(call.answered_by)}</KeyValue>
      <KeyValue label="Detected product">{humanise(call.detected_product)}</KeyValue>
      <KeyValue label="AI disclosed"><span data-testid="sa-flag-ai-disclosed">{call.ai_disclosed ? "Yes" : "No"}</span></KeyValue>
      <KeyValue label="Recording disclosed"><span data-testid="sa-flag-recording-disclosed">{call.recording_disclosed ? "Yes" : "No"}</span></KeyValue>
      <KeyValue label="Provider">{call.provider}</KeyValue>
    </dl>
  );
}
