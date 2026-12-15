import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { miaApi } from "@/api/mia";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyBlock, ErrorBlock, Field, LoadingBlock, NativeSelect, Pill, SalesAssistantShell, StatusPill, useLoad } from "@/components/salesAssistant/shared";
import { SimulationEmailBanner } from "@/components/mia/parts";
import { percent, sectorLabel } from "@/lib/mia";
import { errorMessage, formatSast } from "@/lib/salesAssistant";
import { MIA_SECTORS } from "@/types/mia";

function NewEmailCampaignDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (id: string) => void }) {
  const portfolio = useLoad(() => miaApi.getPortfolio(), []);
  const [name, setName] = useState(""); const [sector, setSector] = useState("");
  const [subject, setSubject] = useState(""); const [intro, setIntro] = useState("");
  const [city, setCity] = useState(""); const [industry, setIndustry] = useState(""); const [syntheticOnly, setSyntheticOnly] = useState(true);
  const [followUps, setFollowUps] = useState("1"); const [followDays, setFollowDays] = useState("5"); const [cap, setCap] = useState("25");
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const offerings = portfolio.data?.offerings ?? [];
  const chosen = offerings.find((o) => o.sector === sector);

  const submit = async () => {
    setError("");
    const f = Number(followUps), d = Number(followDays), c = Number(cap);
    if (name.trim().length < 2) { setError("Give the campaign a name"); return; }
    if (!sector) { setError("Choose a sector"); return; }
    if (chosen && !chosen.campaign_ready) { setError(chosen.hold_reason ?? "This sector is not ready for a campaign"); return; }
    if (intro.length > 1200) { setError("Keep the opening under 1,200 characters"); return; }
    if (!Number.isInteger(f) || f < 0 || f > 2) { setError("Follow-ups must be 0, 1 or 2"); return; }
    if (!Number.isInteger(d) || d < 2 || d > 30) { setError("Days between follow-ups must be 2 to 30"); return; }
    if (!Number.isInteger(c) || c < 0 || c > 500) { setError("Daily send cap must be 0 to 500"); return; }
    setBusy(true);
    try {
      const created = await miaApi.createEmailCampaign({
        name: name.trim(), sector, subject: subject.trim() || null, intro: intro.trim() || null,
        audience: { synthetic_only: syntheticOnly, ...(city.trim() ? { city: city.trim() } : {}), ...(industry.trim() ? { industry: industry.trim() } : {}) },
        max_follow_ups: f, follow_up_days: d, daily_send_cap: c, mode: "SIMULATION",
      });
      onCreated(created.id); onOpenChange(false);
    } catch (e) { setError(errorMessage(e, "Could not create the campaign")); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto" data-testid="mia-ecampaign-dialog">
        <DialogHeader><DialogTitle>New e-mail campaign</DialogTitle><DialogDescription>Mode is fixed to SIMULATION. Nothing is delivered to a real person.</DialogDescription></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Field label="Name *"><Input data-testid="mia-ec-name" value={name} onChange={(e) => setName(e.target.value)} /></Field></div>
          <div className="col-span-2">
            <Field label="Sector *" hint={chosen && !chosen.campaign_ready ? `On hold: ${chosen.hold_reason ?? "not ready"}` : chosen?.headline}>
              <NativeSelect data-testid="mia-ec-sector" value={sector} onChange={(e) => setSector(e.target.value)}>
                <option value="">Choose a sector</option>
                {(offerings.length ? offerings.map((o) => o.sector) : [...MIA_SECTORS]).map((s) => {
                  const o = offerings.find((x) => x.sector === s);
                  return <option key={s} value={s} disabled={!!o && !o.campaign_ready}>{sectorLabel(s)}{o && !o.campaign_ready ? " (on hold)" : ""}</option>;
                })}
              </NativeSelect>
            </Field>
          </div>
          <div className="col-span-2"><Field label="Subject" hint="Leave blank for the approved default."><Input data-testid="mia-ec-subject" maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field></div>
          <div className="col-span-2"><Field label="Opening paragraph" hint={`${intro.length} / 1,200. Pricing, links and unverified claims are refused.`}><Textarea data-testid="mia-ec-intro" rows={4} value={intro} onChange={(e) => setIntro(e.target.value)} /></Field></div>
          <Field label="Audience city"><Input value={city} onChange={(e) => setCity(e.target.value)} /></Field>
          <Field label="Audience industry"><Input value={industry} onChange={(e) => setIndustry(e.target.value)} /></Field>
          <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" data-testid="mia-ec-synthetic" checked={syntheticOnly} onChange={(e) => setSyntheticOnly(e.target.checked)} />Only synthetic (test) leads. Real leads cannot be used in a simulation.</label>
          <Field label="Follow-ups (0-2)"><Input type="number" min={0} max={2} data-testid="mia-ec-followups" value={followUps} onChange={(e) => setFollowUps(e.target.value)} /></Field>
          <Field label="Days between follow-ups (2-30)"><Input type="number" min={2} max={30} value={followDays} onChange={(e) => setFollowDays(e.target.value)} /></Field>
          <Field label="Daily send cap (0-500)"><Input type="number" min={0} max={500} data-testid="mia-ec-cap" value={cap} onChange={(e) => setCap(e.target.value)} /></Field>
        </div>
        {portfolio.error && <p className="text-xs text-destructive">Could not load sector readiness ({portfolio.error}). The server still checks it.</p>}
        {error && <p role="alert" className="text-sm text-destructive" data-testid="mia-ec-error">{error}</p>}
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button data-testid="mia-ec-create" disabled={busy} onClick={submit}>{busy ? "Creating..." : "Create campaign"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function MiaEmailCampaignsPage() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data, loading, error, reload } = useLoad(() => miaApi.listEmailCampaigns(), []);
  return (
    <SalesAssistantShell actions={<Button size="sm" className="gap-1.5" data-testid="mia-ec-new" onClick={() => setOpen(true)}><Plus className="w-4 h-4" />New e-mail campaign</Button>}>
      <SimulationEmailBanner />
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyBlock title="No e-mail campaigns yet" hint="Create a simulation campaign, preview each e-mail, add leads, then start it." />}
      {data && data.data.length > 0 && (
        <div className="rounded-xl border overflow-x-auto">
          <table className="w-full text-sm" data-testid="mia-ec-table">
            <thead className="bg-muted/50 text-left text-xs"><tr><th className="p-3">Name</th><th className="p-3">Sector</th><th className="p-3">Status</th><th className="p-3">Sent</th><th className="p-3">Replies</th><th className="p-3">Unsubscribes</th><th className="p-3">Bounces</th><th className="p-3">Reply rate</th><th className="p-3">Created</th></tr></thead>
            <tbody>{data.data.map((c) => (
              <tr key={c.id} data-testid="mia-ec-row" className="border-t hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/sales-assistant/mia/email-campaigns/${c.id}`)}>
                <td className="p-3 font-medium"><Link to={`/sales-assistant/mia/email-campaigns/${c.id}`} onClick={(e) => e.stopPropagation()}>{c.name}</Link> <Pill tone="info" className="ml-1">{c.mode}</Pill></td>
                <td className="p-3">{sectorLabel(c.sector)}</td>
                <td className="p-3"><StatusPill value={c.status} /></td>
                <td className="p-3 tabular-nums">{c.report?.sent ?? 0}</td><td className="p-3 tabular-nums">{c.report?.replies ?? 0}</td>
                <td className="p-3 tabular-nums">{c.report?.unsubscribes ?? 0}</td><td className="p-3 tabular-nums">{c.report?.bounces ?? 0}</td>
                <td className="p-3 tabular-nums">{percent(c.report?.reply_rate)}</td><td className="p-3 text-muted-foreground">{formatSast(c.created_at)}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      <NewEmailCampaignDialog open={open} onOpenChange={setOpen} onCreated={(id) => navigate(`/sales-assistant/mia/email-campaigns/${id}`)} />
    </SalesAssistantShell>
  );
}
