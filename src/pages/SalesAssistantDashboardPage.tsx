import { useState } from "react";
import { Link } from "react-router-dom";
import { OctagonAlert } from "lucide-react";
import { salesAssistantApi } from "@/api/salesAssistant";
import { PRODUCT_KEYS, PRODUCT_LABELS } from "@/types/salesAssistant";
import {
  formatCentsPrecise, formatRate, formatSast, formatTotalCents, humanise,
} from "@/lib/salesAssistant";
import {
  EmptyBlock, ErrorBlock, LoadingBlock, NativeSelect, SalesAssistantShell, SectionCard, StatusPill, useLoad,
} from "@/components/salesAssistant/shared";
import { Progress } from "@/components/ui/progress";

const KPI_TILES: { key: string; label: string }[] = [
  { key: "leads", label: "Total leads" },
  { key: "eligible_leads", label: "Eligible leads" },
  { key: "calls_attempted", label: "Calls attempted" },
  { key: "conversations", label: "Conversations" },
  { key: "interested", label: "Interested" },
  { key: "demos_requested", label: "Demos requested" },
  { key: "demos_confirmed", label: "Demos confirmed" },
  { key: "flagged_for_review", label: "Flagged for review" },
];

const DAY_RANGES = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "", label: "All time" },
];

function pct(used: number, cap: number): number {
  return cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;
}

function CountTable({ rows, empty }: { rows: [string, string | number, ...(string | number)[]][]; empty: string }) {
  if (rows.length === 0) return <EmptyBlock title={empty} />;
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map(([k, ...vals]) => (
          <tr key={k} className="border-b last:border-0">
            <td className="py-1.5 pr-2">{k}</td>
            {vals.map((v, i) => <td key={i} className="py-1.5 px-2 text-right tabular-nums">{v}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function SalesAssistantDashboardPage() {
  const [product, setProduct] = useState("");
  const [days, setDays] = useState("30");
  const { data, loading, error, reload } = useLoad(
    () => salesAssistantApi.getDashboard({ product: product || undefined, days: days ? Number(days) : undefined }),
    [product, days],
  );

  const filters = (
    <>
      <NativeSelect
        data-testid="sa-product-filter" aria-label="Product filter" className="w-48"
        value={product} onChange={(e) => setProduct(e.target.value)}
      >
        <option value="">All products</option>
        {PRODUCT_KEYS.map((p) => <option key={p} value={p}>{PRODUCT_LABELS[p]}</option>)}
      </NativeSelect>
      <NativeSelect
        data-testid="sa-days-filter" aria-label="Day range" className="w-40"
        value={days} onChange={(e) => setDays(e.target.value)}
      >
        {DAY_RANGES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
      </NativeSelect>
    </>
  );

  return (
    <SalesAssistantShell actions={filters}>
      {loading && !data && <LoadingBlock rows={5} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && (
        <div className="space-y-5">
          {data.usage.emergency_stop && (
            <div role="alert" data-testid="sa-emergency-banner"
              className="flex items-center gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-red-900">
              <OctagonAlert className="w-5 h-5 shrink-0" />
              <p className="text-sm font-medium flex-1">
                EMERGENCY STOP is active. Mia cannot place any call.{" "}
                <Link to="/sales-assistant/compliance" className="underline">Manage on Compliance &amp; settings</Link>
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {KPI_TILES.map((t) => (
              <div key={t.key} data-testid={`sa-kpi-${t.key}`} className="rounded-xl border bg-card px-4 py-3">
                <p className="text-xs text-muted-foreground">{t.label}</p>
                <p className="text-2xl font-semibold tabular-nums" data-testid={`sa-kpi-${t.key}-value`}>
                  {(data.totals as unknown as Record<string, number>)[t.key] ?? 0}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard title="Rates" testId="sa-rates">
              <dl className="grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-xs text-muted-foreground">Connect rate</dt><dd className="text-lg font-semibold" data-testid="sa-rate-connect">{formatRate(data.rates.connect_rate)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Interest rate</dt><dd className="text-lg font-semibold" data-testid="sa-rate-interest">{formatRate(data.rates.interest_rate)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Demo conversion</dt><dd className="text-lg font-semibold" data-testid="sa-rate-demo">{formatRate(data.rates.demo_conversion)}</dd></div>
              </dl>
            </SectionCard>

            <SectionCard title="Costs" testId="sa-costs">
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 mb-3" data-testid="sa-cost-label">
                Estimated (vendor list prices), simulation
              </p>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-xs text-muted-foreground">Total</dt><dd className="font-semibold" data-testid="sa-cost-total">{formatTotalCents(data.costs.total_cents)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Per call</dt><dd className="font-semibold" data-testid="sa-cost-per-call">{formatCentsPrecise(data.costs.per_call_cents)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Per interested prospect</dt><dd className="font-semibold" data-testid="sa-cost-per-interested">{formatCentsPrecise(data.costs.per_interested_cents)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Per confirmed demo</dt><dd className="font-semibold" data-testid="sa-cost-per-demo">{formatCentsPrecise(data.costs.per_confirmed_demo_cents)}</dd></div>
              </dl>
            </SectionCard>
          </div>

          <SectionCard title="Usage vs caps" testId="sa-usage">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
              <div className="space-y-1.5">
                <div className="flex justify-between"><span>Calls today</span>
                  <span className="tabular-nums" data-testid="sa-usage-calls">{data.usage.calls_today} / {data.usage.daily_call_cap}</span></div>
                <Progress value={pct(data.usage.calls_today, data.usage.daily_call_cap)} />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between"><span>Month cost (estimated)</span>
                  <span className="tabular-nums" data-testid="sa-usage-budget">{formatTotalCents(data.usage.month_cost_cents)} / {formatTotalCents(data.usage.monthly_budget_cap_cents)}</span></div>
                <Progress value={pct(data.usage.month_cost_cents, data.usage.monthly_budget_cap_cents)} />
              </div>
            </div>
          </SectionCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard title="Pipeline by product" testId="sa-by-product">
              <table className="w-full text-sm">
                <thead><tr className="text-xs text-muted-foreground text-right"><th className="text-left font-medium">Product</th><th className="font-medium px-2">Leads</th><th className="font-medium px-2">Interested</th><th className="font-medium px-2">Demos</th></tr></thead>
                <tbody>
                  {Object.entries(data.by_product).map(([k, v]) => (
                    <tr key={k} className="border-b last:border-0">
                      <td className="py-1.5">{PRODUCT_LABELS[k] ?? k}</td>
                      <td className="px-2 text-right tabular-nums">{v.leads}</td>
                      <td className="px-2 text-right tabular-nums">{v.interested}</td>
                      <td className="px-2 text-right tabular-nums">{v.demos}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SectionCard>
            <SectionCard title="Pipeline by industry" testId="sa-by-industry">
              <CountTable
                empty="No leads yet"
                rows={Object.entries(data.by_industry).map(([k, v]) => [k, `${v.leads} leads`, `${v.interested} interested`, `${v.demos} demos`])}
              />
            </SectionCard>
            <SectionCard title="Call outcomes" testId="sa-outcomes">
              <CountTable
                empty="No calls in this range"
                rows={Object.entries(data.outcomes).map(([k, v]) => [humanise(k), v])}
              />
            </SectionCard>
            <SectionCard title="Follow-up queue" testId="sa-follow-up">
              {data.follow_up_queue.length === 0 ? (
                <EmptyBlock title="Nothing to follow up" />
              ) : (
                <ul className="divide-y">
                  {data.follow_up_queue.map((f) => (
                    <li key={f.lead_id} className="py-2 flex items-center justify-between gap-3 text-sm" data-testid="sa-follow-up-row">
                      <div className="min-w-0">
                        <Link to={`/sales-assistant/leads/${f.lead_id}`} className="font-medium hover:underline truncate block">{f.business_name}</Link>
                        <p className="text-xs text-muted-foreground">{humanise(f.next_action)} · {formatSast(f.next_action_at)}</p>
                      </div>
                      <StatusPill value={f.status} />
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </div>
          <p className="text-xs text-muted-foreground">Generated {formatSast(data.generated_at)} (South African time).</p>
        </div>
      )}
    </SalesAssistantShell>
  );
}
