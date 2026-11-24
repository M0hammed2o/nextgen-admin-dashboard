import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { salesAssistantApi } from "@/api/salesAssistant";
import { CALL_OUTCOMES, REVIEW_STATUSES } from "@/types/salesAssistant";
import { formatSast, formatTotalCents, humanise } from "@/lib/salesAssistant";
import { Button } from "@/components/ui/button";
import { EmptyBlock, ErrorBlock, LoadingBlock, NativeSelect, SalesAssistantShell, StatusPill, useLoad } from "@/components/salesAssistant/shared";

const PAGE = 50;

export default function SalesAssistantCallsPage() {
  const navigate = useNavigate();
  const [outcome, setOutcome] = useState("");
  const [review, setReview] = useState("");
  const [offset, setOffset] = useState(0);
  const { data, loading, error, reload } = useLoad(
    () => salesAssistantApi.listCalls({ outcome: outcome || undefined, review_status: review || undefined, limit: PAGE, offset }),
    [outcome, review, offset],
  );

  return (
    <SalesAssistantShell
      actions={
        <>
          <NativeSelect data-testid="sa-call-outcome-filter" aria-label="Outcome" className="w-52" value={outcome} onChange={(e) => { setOffset(0); setOutcome(e.target.value); }}>
            <option value="">All outcomes</option>
            {CALL_OUTCOMES.map((o) => <option key={o} value={o}>{humanise(o)}</option>)}
          </NativeSelect>
          <NativeSelect data-testid="sa-call-review-filter" aria-label="Review status" className="w-44" value={review} onChange={(e) => { setOffset(0); setReview(e.target.value); }}>
            <option value="">Any review status</option>
            {REVIEW_STATUSES.map((o) => <option key={o} value={o}>{humanise(o)}</option>)}
          </NativeSelect>
        </>
      }
    >
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyBlock title="No calls match" hint="Simulate a call from a lead's page, or clear the filters." />}
      {data && data.data.length > 0 && (
        <div className="rounded-xl border overflow-x-auto">
          <table className="w-full text-sm" data-testid="sa-call-table">
            <thead className="bg-muted/50 text-left text-xs">
              <tr><th className="p-3">Lead</th><th className="p-3">Started</th><th className="p-3">Outcome</th><th className="p-3">Review</th><th className="p-3">Duration</th><th className="p-3 text-right">Cost (est.)</th></tr>
            </thead>
            <tbody>
              {data.data.map((c) => (
                <tr key={c.id} data-testid="sa-call-row" className="border-t hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/sales-assistant/calls/${c.id}`)}>
                  <td className="p-3 font-medium"><Link to={`/sales-assistant/calls/${c.id}`} onClick={(e) => e.stopPropagation()}>{c.business_name ?? c.lead_id}</Link></td>
                  <td className="p-3 text-muted-foreground">{formatSast(c.started_at)}</td>
                  <td className="p-3"><StatusPill value={c.outcome ?? c.status} /></td>
                  <td className="p-3">{c.review_status !== "NONE" ? <StatusPill value={c.review_status} /> : <span className="text-muted-foreground">-</span>}</td>
                  <td className="p-3 tabular-nums">{c.duration_seconds != null ? `${c.duration_seconds}s` : "-"}</td>
                  <td className="p-3 text-right tabular-nums">{formatTotalCents(c.cost.total_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between px-3 py-2 border-t text-sm">
            <span className="text-muted-foreground">{offset + 1}-{Math.min(offset + PAGE, data.total)} of {data.total}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
              <Button variant="outline" size="sm" disabled={offset + PAGE >= data.total} onClick={() => setOffset(offset + PAGE)}>Next</Button>
            </div>
          </div>
        </div>
      )}
    </SalesAssistantShell>
  );
}
