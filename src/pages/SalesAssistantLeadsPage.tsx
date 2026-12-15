import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Upload } from "lucide-react";
import { salesAssistantApi } from "@/api/salesAssistant";
import { LEAD_STATUSES, PRODUCT_KEYS, PRODUCT_LABELS } from "@/types/salesAssistant";
import { formatSast, humanise } from "@/lib/salesAssistant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EmptyBlock, ErrorBlock, LoadingBlock, NativeSelect, Pill, SalesAssistantShell, StatusPill, useLoad,
} from "@/components/salesAssistant/shared";
import { ImportLeadsDialog, NewLeadDialog } from "@/components/salesAssistant/LeadDialogs";

const PAGE = 50;

export default function SalesAssistantLeadsPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("");
  const [product, setProduct] = useState("");
  const [synthetic, setSynthetic] = useState("");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [newOpen, setNewOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const { data, loading, error, reload } = useLoad(
    () => salesAssistantApi.listLeads({
      status: status || undefined, product: product || undefined, q: search || undefined,
      synthetic: synthetic === "" ? undefined : synthetic === "true", limit: PAGE, offset,
    }),
    [status, product, synthetic, search, offset],
  );

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => { setOffset(0); set(v); };

  return (
    <SalesAssistantShell
      actions={
        <>
          <Button variant="outline" size="sm" className="gap-1.5" data-testid="sa-import-leads" onClick={() => setImportOpen(true)}>
            <Upload className="w-4 h-4" />Import CSV
          </Button>
          <Button size="sm" className="gap-1.5" data-testid="sa-new-lead" onClick={() => setNewOpen(true)}>
            <Plus className="w-4 h-4" />New lead
          </Button>
        </>
      }
    >
      <form
        className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setOffset(0); setSearch(q.trim()); }}
      >
        <Input data-testid="sa-lead-search" className="w-64" placeholder="Search business or city" value={q} onChange={(e) => setQ(e.target.value)} />
        <NativeSelect data-testid="sa-lead-status-filter" aria-label="Status" className="w-48" value={status} onChange={(e) => resetPage(setStatus)(e.target.value)}>
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((s) => <option key={s} value={s}>{humanise(s)}</option>)}
        </NativeSelect>
        <NativeSelect data-testid="sa-lead-product-filter" aria-label="Product" className="w-48" value={product} onChange={(e) => resetPage(setProduct)(e.target.value)}>
          <option value="">All products</option>
          {PRODUCT_KEYS.map((p) => <option key={p} value={p}>{PRODUCT_LABELS[p]}</option>)}
        </NativeSelect>
        <NativeSelect data-testid="sa-lead-synthetic-filter" aria-label="Synthetic" className="w-44" value={synthetic} onChange={(e) => resetPage(setSynthetic)(e.target.value)}>
          <option value="">Real and synthetic</option>
          <option value="true">Synthetic only</option>
          <option value="false">Real only</option>
        </NativeSelect>
        <Button type="submit" variant="outline">Search</Button>
      </form>

      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && (
        <EmptyBlock title="No leads match" hint="Add a lead, import a CSV, or clear the filters." />
      )}
      {data && data.data.length > 0 && (
        <div className="rounded-xl border overflow-x-auto">
          <table className="w-full text-sm" data-testid="sa-lead-table">
            <thead className="bg-muted/50 text-left text-xs">
              <tr>
                <th className="p-3">Business</th><th className="p-3">Location</th><th className="p-3">Phone</th>
                <th className="p-3">Products</th><th className="p-3">Status</th><th className="p-3">Attempts</th><th className="p-3">Last call</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((l) => (
                <tr
                  key={l.id} data-testid="sa-lead-row" data-lead-id={l.id}
                  className="border-t hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/sales-assistant/leads/${l.id}`)}
                >
                  <td className="p-3 font-medium">
                    {l.business_name}
                    {l.is_synthetic && <Pill tone="info" className="ml-2">Synthetic</Pill>}
                    {l.do_not_contact && <Pill tone="bad" className="ml-2">Do not contact</Pill>}
                  </td>
                  <td className="p-3 text-muted-foreground">{[l.city, l.area].filter(Boolean).join(", ") || "-"}</td>
                  <td className="p-3 font-mono text-xs">{l.phone_masked ?? "-"}</td>
                  <td className="p-3 text-muted-foreground">{l.products_of_interest.map((p) => PRODUCT_LABELS[p] ?? p).join(", ") || "-"}</td>
                  <td className="p-3"><StatusPill value={l.status} /></td>
                  <td className="p-3 tabular-nums">{l.call_attempts}</td>
                  <td className="p-3 text-muted-foreground">{formatSast(l.last_call_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between px-3 py-2 border-t text-sm">
            <span className="text-muted-foreground" data-testid="sa-lead-count">
              {offset + 1}-{Math.min(offset + PAGE, data.total)} of {data.total}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
              <Button variant="outline" size="sm" disabled={offset + PAGE >= data.total} onClick={() => setOffset(offset + PAGE)}>Next</Button>
            </div>
          </div>
        </div>
      )}

      <NewLeadDialog open={newOpen} onOpenChange={setNewOpen} onCreated={(l) => navigate(`/sales-assistant/leads/${l.id}`)} />
      <ImportLeadsDialog open={importOpen} onOpenChange={setImportOpen} onImported={reload} />
    </SalesAssistantShell>
  );
}
