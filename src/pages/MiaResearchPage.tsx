import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Plus, Search } from "lucide-react";
import { miaApi } from "@/api/mia";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import {
  EmptyBlock, ErrorBlock, Field, LoadingBlock, NativeSelect, Pill, SalesAssistantShell, SectionCard, StatusPill, useLoad,
} from "@/components/salesAssistant/shared";
import { NOT_CONSENT_NOTICE, confidenceTone, eligibilityLabel, regionLabel, safeHref, sectorLabel, toLines } from "@/lib/mia";
import { errorMessage, formatSast } from "@/lib/salesAssistant";
import { MIA_REGIONS, MIA_SECTORS, type ResearchCompany } from "@/types/mia";

export function NotConsentNotice() {
  return (
    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900" data-testid="mia-not-consent" role="note">
      <span className="font-semibold">Not consent.</span> {NOT_CONSENT_NOTICE}
    </div>
  );
}

function CompanyDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { data: co, loading, error, reload, setData } = useLoad(() => miaApi.getCompany(id), [id]);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto" data-testid="mia-company-dialog">
        <DialogHeader>
          <DialogTitle>{co?.name ?? "Company"}</DialogTitle>
          <DialogDescription>Researched from public sources. Review the evidence before promoting.</DialogDescription>
        </DialogHeader>
        {loading && !co && <LoadingBlock rows={3} />}
        {error && <ErrorBlock message={error} onRetry={reload} />}
        {co && (
          <div className="space-y-4 text-sm">
            <NotConsentNotice />
            <div className="flex flex-wrap gap-2 items-center">
              <Pill>{sectorLabel(co.sector)}</Pill><Pill>{regionLabel(co.region)}{co.city ? `, ${co.city}` : ""}</Pill>
              <StatusPill value={co.status} />
              <Pill tone={confidenceTone(co.confidence)} data-testid="mia-company-confidence">Confidence {co.confidence}%</Pill>
              {co.is_synthetic && <Pill tone="info">Synthetic (test data)</Pill>}
            </div>
            <div data-testid="mia-company-eligibility">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Outreach eligibility</div>
              <p>{eligibilityLabel(co.outreach_eligibility)}</p>
              {co.eligibility_note && <p className="text-muted-foreground">{co.eligibility_note}</p>}
            </div>
            {co.summary && <div><div className="text-xs uppercase tracking-wide text-muted-foreground">Summary</div><p>{co.summary}</p></div>}
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Observed signals</div>
              {toLines(co.signals).length ? <ul className="list-disc pl-5">{toLines(co.signals).map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}</ul> : <p className="text-muted-foreground">None recorded.</p>}
            </div>
            <div data-testid="mia-company-recommendations">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Recommendations</div>
              {toLines(co.recommendations).length ? <ul className="list-disc pl-5">{toLines(co.recommendations).map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}</ul> : <p className="text-muted-foreground">None recorded.</p>}
            </div>
            <div data-testid="mia-company-sources">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Sources</div>
              {co.sources.length === 0 ? <p className="text-muted-foreground">No sources recorded: treat this record as unverified.</p> : (
                <ul className="space-y-2">
                  {co.sources.map((s) => {
                    const href = safeHref(s.url);
                    return (
                      <li key={s.id} className="rounded-md border p-2" data-testid="mia-company-source">
                        <div className="flex flex-wrap items-center gap-2">
                          {href ? <a className="underline break-all" href={href} target="_blank" rel="noopener noreferrer">{s.url}</a> : <span className="break-all">{s.url}</span>}
                          <Pill tone={s.verified ? "good" : "warn"}>{s.verified ? "Verified" : "Not verified"}</Pill>
                          <Pill>{s.type}</Pill>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Fetched {formatSast(s.fetched_at)}{s.http_status ? `, HTTP ${s.http_status}` : ""}</div>
                        {s.excerpt && <p className="text-xs mt-1 italic">{s.excerpt}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div data-testid="mia-company-contacts">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Public contact details (not consent)</div>
              {co.contacts.length === 0 ? <p className="text-muted-foreground">None found.</p> : (
                <ul className="space-y-1">
                  {co.contacts.map((c) => (
                    <li key={c.id}>
                      {c.email ?? c.phone ?? "-"} <span className="text-xs text-muted-foreground">({c.kind.toLowerCase().replace(/_/g, " ")}{c.role ? `, ${c.role}` : ""}{c.is_personal ? ", personal" : ""})</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="text-xs text-muted-foreground">Researched {formatSast(co.researched_at)}; last verified {formatSast(co.last_verified_at)}.</div>
            {co.lead_id && <p>Lead: <Link className="underline" to={`/sales-assistant/leads/${co.lead_id}`}>open the lead</Link></p>}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          {co && co.status !== "PROMOTED" && co.status !== "REJECTED" && (
            <>
              <Button variant="outline" data-testid="mia-company-reject" onClick={() => setRejectOpen(true)}>Reject</Button>
              <Button data-testid="mia-company-promote" onClick={() => setPromoteOpen(true)}>Promote to lead</Button>
            </>
          )}
        </DialogFooter>
        <ActionDialog
          open={promoteOpen} onOpenChange={setPromoteOpen} testId="mia-promote-dialog" title="Promote to a lead?" confirmLabel="Promote"
          description="This creates a sales lead with no consent. It does not make the company contactable: a lawful basis or verified consent still has to be recorded on the lead."
          onConfirm={async () => { const r = await miaApi.promoteCompany(id); setData(r.company); onChanged(); toast.success("Promoted to a lead"); }}
        />
        <ActionDialog
          open={rejectOpen} onOpenChange={setRejectOpen} testId="mia-reject-dialog" title="Reject this company?" confirmLabel="Reject" destructive
          reasonLabel="Reason" reasonRequired description="Rejected companies are kept for the record and never contacted."
          onConfirm={async (reason) => { setData(await miaApi.rejectCompany(id, reason)); onChanged(); toast.success("Company rejected"); }}
        />
      </DialogContent>
    </Dialog>
  );
}

function AddByUrlDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const [name, setName] = useState(""); const [url, setUrl] = useState(""); const [sector, setSector] = useState<string>(MIA_SECTORS[0]);
  const [region, setRegion] = useState<string>("KZN"); const [city, setCity] = useState("Durban");
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [result, setResult] = useState("");

  const submit = async () => {
    setError(""); setResult("");
    if (name.trim().length < 2) { setError("Enter the company name"); return; }
    if (!/^https?:\/\/.{4,}/i.test(url.trim())) { setError("Enter a full website address starting with http:// or https://"); return; }
    setBusy(true);
    try {
      const r = await miaApi.addCompany({ name: name.trim(), url: url.trim(), sector, region, city: city.trim() || null });
      setResult(`${r.outcome}${r.note ? `: ${r.note}` : ""}`);
      onDone();
    } catch (e) { setError(errorMessage(e, "Could not research that website")); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="mia-add-dialog">
        <DialogHeader>
          <DialogTitle>Research a company by website</DialogTitle>
          <DialogDescription>Mia reads the public website only. Counts against the monthly research request budget.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Field label="Company name *"><Input data-testid="mia-add-name" value={name} onChange={(e) => setName(e.target.value)} /></Field></div>
          <div className="col-span-2"><Field label="Website *"><Input data-testid="mia-add-url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /></Field></div>
          <Field label="Sector"><NativeSelect data-testid="mia-add-sector" value={sector} onChange={(e) => setSector(e.target.value)}>{MIA_SECTORS.map((s) => <option key={s} value={s}>{sectorLabel(s)}</option>)}</NativeSelect></Field>
          <Field label="Region"><NativeSelect data-testid="mia-add-region" value={region} onChange={(e) => setRegion(e.target.value)}>{MIA_REGIONS.map((s) => <option key={s} value={s}>{regionLabel(s)}</option>)}</NativeSelect></Field>
          <Field label="City"><Input value={city} onChange={(e) => setCity(e.target.value)} /></Field>
        </div>
        {error && <p role="alert" className="text-sm text-destructive" data-testid="mia-add-error">{error}</p>}
        {result && <p className="text-sm" data-testid="mia-add-result">Result: {result}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button data-testid="mia-add-submit" disabled={busy} onClick={submit}>{busy ? "Researching..." : "Research"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CompanyRow({ c, onOpen }: { c: ResearchCompany; onOpen: () => void }) {
  return (
    <tr data-testid="mia-company-row" className="border-t hover:bg-muted/30 cursor-pointer" onClick={onOpen}>
      <td className="p-3 font-medium">{c.name}{c.is_synthetic && <Pill tone="info" className="ml-1">Test</Pill>}</td>
      <td className="p-3">{sectorLabel(c.sector)}</td>
      <td className="p-3">{c.city ? `${c.city}, ` : ""}{regionLabel(c.region)}</td>
      <td className="p-3"><Pill tone={confidenceTone(c.confidence)}>{c.confidence}%</Pill></td>
      <td className="p-3"><StatusPill value={c.status} /></td>
      <td className="p-3"><Pill tone="warn">{eligibilityLabel(c.outreach_eligibility)}</Pill></td>
      <td className="p-3 text-muted-foreground">{formatSast(c.researched_at)}</td>
    </tr>
  );
}

export default function MiaResearchPage() {
  const [sector, setSector] = useState(""); const [region, setRegion] = useState(""); const [status, setStatus] = useState("");
  const [minConf, setMinConf] = useState("0");
  const [openId, setOpenId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [runOpen, setRunOpen] = useState(false);
  const mc = Math.max(0, Math.min(100, Number(minConf) || 0));
  const list = useLoad(() => miaApi.listCompanies({ sector, region, status, min_confidence: mc, limit: 100 }), [sector, region, status, mc]);
  const runs = useLoad(() => miaApi.listRuns(10), []);

  return (
    <SalesAssistantShell actions={(
      <>
        <Button size="sm" variant="outline" className="gap-1.5" data-testid="mia-run-research" onClick={() => setRunOpen(true)}><Search className="w-4 h-4" />Run research</Button>
        <Button size="sm" className="gap-1.5" data-testid="mia-add-company" onClick={() => setAddOpen(true)}><Plus className="w-4 h-4" />Research a website</Button>
      </>
    )}>
      <NotConsentNotice />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="mia-research-filters">
        <Field label="Sector"><NativeSelect data-testid="mia-filter-sector" value={sector} onChange={(e) => setSector(e.target.value)}><option value="">All sectors</option>{MIA_SECTORS.map((s) => <option key={s} value={s}>{sectorLabel(s)}</option>)}</NativeSelect></Field>
        <Field label="Region"><NativeSelect data-testid="mia-filter-region" value={region} onChange={(e) => setRegion(e.target.value)}><option value="">All regions</option>{MIA_REGIONS.map((s) => <option key={s} value={s}>{regionLabel(s)}</option>)}</NativeSelect></Field>
        <Field label="Status"><NativeSelect data-testid="mia-filter-status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option>{["NEW", "VERIFIED", "REJECTED", "PROMOTED"].map((s) => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}</NativeSelect></Field>
        <Field label="Minimum confidence (0-100)"><Input type="number" min={0} max={100} data-testid="mia-filter-confidence" value={minConf} onChange={(e) => setMinConf(e.target.value)} /></Field>
      </div>

      {list.loading && !list.data && <LoadingBlock />}
      {list.error && <ErrorBlock message={list.error} onRetry={list.reload} />}
      {list.data && list.data.data.length === 0 && <EmptyBlock title="No researched companies match" hint="Run research or add a company by its website. Nothing is contacted by researching." />}
      {list.data && list.data.data.length > 0 && (
        <div className="rounded-xl border overflow-x-auto">
          <table className="w-full text-sm" data-testid="mia-company-table">
            <thead className="bg-muted/50 text-left text-xs"><tr><th className="p-3">Company</th><th className="p-3">Sector</th><th className="p-3">Location</th><th className="p-3">Confidence</th><th className="p-3">Status</th><th className="p-3">Contact eligibility</th><th className="p-3">Researched</th></tr></thead>
            <tbody>{list.data.data.map((c) => <CompanyRow key={c.id} c={c} onOpen={() => setOpenId(c.id)} />)}</tbody>
          </table>
          <div className="p-3 text-xs text-muted-foreground border-t">Showing {list.data.data.length} of {list.data.total}.</div>
        </div>
      )}

      <SectionCard title="Research runs and budget" testId="mia-runs-card">
        {runs.loading && !runs.data && <LoadingBlock rows={2} />}
        {runs.error && <ErrorBlock message={runs.error} onRetry={runs.reload} />}
        {runs.data && (
          <div className="space-y-3 text-sm">
            <p data-testid="mia-runs-budget">
              <Pill tone={runs.data.live ? "warn" : "info"}>{runs.data.live ? "Live research" : "Simulated research"}</Pill>{" "}
              <span data-testid="mia-runs-discovery" className="text-xs font-medium">Discovery: {runs.data.discovery ? "on" : "off"}</span>{" "}
              {runs.data.budget.used_this_month} of {runs.data.budget.monthly_requests} requests used this month ({runs.data.budget.per_run} per run).
            </p>
            {runs.data.data.length === 0 ? <EmptyBlock title="No research runs yet" /> : (
              <div className="overflow-x-auto"><table className="w-full text-xs" data-testid="mia-runs-table">
                <thead className="text-left text-muted-foreground"><tr><th className="py-1 pr-3">Started</th><th className="pr-3">Trigger</th><th className="pr-3">Status</th><th className="pr-3">Scope</th><th className="pr-3">Created</th><th className="pr-3">Duplicates</th><th className="pr-3">Errors</th><th>Note</th></tr></thead>
                <tbody>{runs.data.data.map((r) => (
                  <tr key={r.id} className="border-t"><td className="py-1 pr-3">{formatSast(r.started_at)}</td><td className="pr-3">{r.trigger}</td><td className="pr-3"><StatusPill value={r.status} /></td>
                    <td className="pr-3">{r.sector ? sectorLabel(r.sector) : "All"}{r.region ? `, ${r.region}` : ""}</td><td className="pr-3 tabular-nums">{r.created}</td><td className="pr-3 tabular-nums">{r.duplicates}</td><td className="pr-3 tabular-nums">{r.errors}</td><td>{r.note ?? ""}</td></tr>))}</tbody>
              </table></div>
            )}
          </div>
        )}
      </SectionCard>

      {openId && <CompanyDetail id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} />}
      <AddByUrlDialog open={addOpen} onOpenChange={setAddOpen} onDone={() => { list.reload(); runs.reload(); }} />
      <ActionDialog
        open={runOpen} onOpenChange={setRunOpen} testId="mia-run-dialog" title="Run research now?" confirmLabel="Run research"
        description="Uses the research request budget. Results are only recorded as researched companies; nobody is contacted."
        onConfirm={async () => { const r = await miaApi.runResearch({}); toast.success(`Research ${r.status.toLowerCase()}: ${r.created} new, ${r.duplicates} duplicates`); list.reload(); runs.reload(); }}
      />
    </SalesAssistantShell>
  );
}
