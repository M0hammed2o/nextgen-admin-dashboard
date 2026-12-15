import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { salesAssistantApi } from "@/api/salesAssistant";
import { PRODUCT_KEYS, PRODUCT_LABELS } from "@/types/salesAssistant";
import { errorMessage, formatSast, formatTotalCents } from "@/lib/salesAssistant";
import { randsToCents } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  EmptyBlock, ErrorBlock, Field, LoadingBlock, NativeSelect, Pill, SalesAssistantShell, StatusPill, useLoad,
} from "@/components/salesAssistant/shared";

function NewCampaignDialog({ open, onOpenChange, onCreated }: {
  open: boolean; onOpenChange: (o: boolean) => void; onCreated: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [product, setProduct] = useState("");
  const [attempts, setAttempts] = useState("2");
  const [gap, setGap] = useState("72");
  const [cap, setCap] = useState("50");
  const [budget, setBudget] = useState("500.00");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    if (!name.trim()) { setError("Give the campaign a name"); return; }
    const a = Number(attempts), g = Number(gap), c = Number(cap);
    if (!Number.isInteger(a) || a < 1 || a > 3) { setError("Attempts per lead must be 1 to 3"); return; }
    if (!Number.isInteger(g) || g < 24) { setError("The gap between attempts must be at least 24 hours"); return; }
    if (!Number.isInteger(c) || c < 0) { setError("Daily cap must be a whole number, 0 or more"); return; }
    let cents: number;
    try { cents = randsToCents(budget); } catch (e) { setError(errorMessage(e, "Invalid budget")); return; }
    setBusy(true);
    try {
      const created = await salesAssistantApi.createCampaign({
        name: name.trim(), ...(product ? { product_focus: product } : {}), mode: "SIMULATION",
        max_attempts_per_lead: a, min_hours_between_attempts: g, daily_call_cap: c, budget_cap_cents: cents,
      });
      onCreated(created.id);
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e, "Could not create the campaign"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="sa-campaign-dialog">
        <DialogHeader>
          <DialogTitle>New campaign</DialogTitle>
          <DialogDescription>Mode is fixed to SIMULATION. No real calls are placed.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Field label="Name *"><Input data-testid="sa-campaign-name" value={name} onChange={(e) => setName(e.target.value)} /></Field></div>
          <div className="col-span-2">
            <Field label="Product focus">
              <NativeSelect data-testid="sa-campaign-product" value={product} onChange={(e) => setProduct(e.target.value)}>
                <option value="">Any product</option>
                {PRODUCT_KEYS.map((p) => <option key={p} value={p}>{PRODUCT_LABELS[p]}</option>)}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Attempts per lead (1-3)"><Input type="number" min={1} max={3} data-testid="sa-campaign-attempts" value={attempts} onChange={(e) => setAttempts(e.target.value)} /></Field>
          <Field label="Hours between attempts (24+)"><Input type="number" min={24} data-testid="sa-campaign-gap" value={gap} onChange={(e) => setGap(e.target.value)} /></Field>
          <Field label="Daily call cap"><Input type="number" min={0} data-testid="sa-campaign-cap" value={cap} onChange={(e) => setCap(e.target.value)} /></Field>
          <Field label="Budget (rand)"><Input inputMode="decimal" data-testid="sa-campaign-budget" value={budget} onChange={(e) => setBudget(e.target.value)} /></Field>
        </div>
        {error && <p role="alert" className="text-sm text-destructive" data-testid="sa-campaign-error">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button data-testid="sa-campaign-create" disabled={busy} onClick={submit}>{busy ? "Creating..." : "Create campaign"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function SalesAssistantCampaignsPage() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  // The shared list endpoint also returns Mia's e-mail campaigns; those have their own pages.
  const { data, loading, error, reload } = useLoad(
    async () => { const r = await salesAssistantApi.listCampaigns(); return { ...r, data: r.data.filter((c) => c.channel !== "EMAIL") }; }, []);

  return (
    <SalesAssistantShell
      actions={<Button size="sm" className="gap-1.5" data-testid="sa-campaign-new" onClick={() => setOpen(true)}><Plus className="w-4 h-4" />New campaign</Button>}
    >
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyBlock title="No campaigns yet" hint="Create a simulation campaign, add leads, then run a batch." />}
      {data && data.data.length > 0 && (
        <div className="rounded-xl border overflow-x-auto">
          <table className="w-full text-sm" data-testid="sa-campaign-table">
            <thead className="bg-muted/50 text-left text-xs">
              <tr><th className="p-3">Name</th><th className="p-3">Product</th><th className="p-3">Status</th><th className="p-3">Leads</th><th className="p-3">Daily cap</th><th className="p-3">Spent / budget (est.)</th><th className="p-3">Created</th></tr>
            </thead>
            <tbody>
              {data.data.map((c) => (
                <tr key={c.id} data-testid="sa-campaign-row" className="border-t hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/sales-assistant/campaigns/${c.id}`)}>
                  <td className="p-3 font-medium"><Link to={`/sales-assistant/campaigns/${c.id}`} onClick={(e) => e.stopPropagation()}>{c.name}</Link> <Pill tone="info" className="ml-1">{c.mode}</Pill></td>
                  <td className="p-3">{c.product_focus ? PRODUCT_LABELS[c.product_focus] ?? c.product_focus : "Any"}</td>
                  <td className="p-3"><StatusPill value={c.status} /></td>
                  <td className="p-3 tabular-nums">{Object.values(c.lead_counts).reduce((a, b) => a + b, 0)}</td>
                  <td className="p-3 tabular-nums">{c.daily_call_cap}</td>
                  <td className="p-3 tabular-nums">{formatTotalCents(c.spent_cents)} / {formatTotalCents(c.budget_cap_cents)}</td>
                  <td className="p-3 text-muted-foreground">{formatSast(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <NewCampaignDialog open={open} onOpenChange={setOpen} onCreated={(id) => navigate(`/sales-assistant/campaigns/${id}`)} />
    </SalesAssistantShell>
  );
}
