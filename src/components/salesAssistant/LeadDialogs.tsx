import { useState } from "react";
import { Link } from "react-router-dom";
import { salesAssistantApi } from "@/api/salesAssistant";
import { PRODUCT_KEYS, PRODUCT_LABELS, type ImportResult, type LeadCreateBody, type SalesLead } from "@/types/salesAssistant";
import { errorMessage } from "@/lib/salesAssistant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Pill } from "./shared";

type ApiError = Error & { code?: string; details?: { existing_lead_id?: string } };

const EMPTY = {
  business_name: "", industry: "", city: "", area: "", phone: "", email: "", website: "",
  contact_name: "", contact_position: "", contact_provenance: "", notes: "",
};

export function ProductChecks({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5" role="group" aria-label="Products of interest">
      {PRODUCT_KEYS.map((p) => (
        <label key={p} className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox" data-testid={`sa-lead-product-${p}`} checked={value.includes(p)}
            onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))}
          />
          {PRODUCT_LABELS[p]}
        </label>
      ))}
    </div>
  );
}

export function NewLeadDialog({ open, onOpenChange, onCreated }: {
  open: boolean; onOpenChange: (o: boolean) => void; onCreated: (l: SalesLead) => void;
}) {
  const [f, setF] = useState(EMPTY);
  const [products, setProducts] = useState<string[]>([]);
  const [synthetic, setSynthetic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [duplicateId, setDuplicateId] = useState<string | null>(null);

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async () => {
    setError(""); setDuplicateId(null);
    if (!f.business_name.trim()) { setError("Business name is required"); return; }
    if (f.contact_name.trim() && !f.contact_provenance.trim()) {
      setError("Where did you get the contact's name? Provenance is required when a contact name is given."); return;
    }
    const body: LeadCreateBody = { business_name: f.business_name.trim(), products_of_interest: products, is_synthetic: synthetic };
    for (const k of Object.keys(EMPTY) as (keyof typeof EMPTY)[]) {
      if (k !== "business_name" && f[k].trim()) (body as unknown as Record<string, unknown>)[k] = f[k].trim();
    }
    setBusy(true);
    try {
      const lead = await salesAssistantApi.createLead(body);
      setF(EMPTY); setProducts([]); setSynthetic(false);
      onCreated(lead);
      onOpenChange(false);
    } catch (e) {
      const err = e as ApiError;
      if (err.code === "DUPLICATE_LEAD") {
        setDuplicateId(err.details?.existing_lead_id ?? null);
        setError("A lead like this already exists.");
      } else {
        setError(errorMessage(e, "Could not create the lead"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="sa-new-lead-dialog">
        <DialogHeader>
          <DialogTitle>New lead</DialogTitle>
          <DialogDescription>A new lead cannot be called until a verified consent record exists.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Business name *"><Input data-testid="sa-lead-business" value={f.business_name} onChange={set("business_name")} /></Field>
          <Field label="Industry"><Input data-testid="sa-lead-industry" value={f.industry} onChange={set("industry")} /></Field>
          <Field label="City"><Input data-testid="sa-lead-city" value={f.city} onChange={set("city")} /></Field>
          <Field label="Area"><Input data-testid="sa-lead-area" value={f.area} onChange={set("area")} /></Field>
          <Field label="Phone"><Input data-testid="sa-lead-phone" value={f.phone} onChange={set("phone")} /></Field>
          <Field label="Email"><Input data-testid="sa-lead-email" value={f.email} onChange={set("email")} /></Field>
          <Field label="Contact name"><Input data-testid="sa-lead-contact-name" value={f.contact_name} onChange={set("contact_name")} /></Field>
          <Field label="Contact position"><Input data-testid="sa-lead-contact-position" value={f.contact_position} onChange={set("contact_position")} /></Field>
          <div className="sm:col-span-2">
            <Field label={f.contact_name.trim() ? "Contact provenance * (how do we know this person's name?)" : "Contact provenance"}>
              <Input data-testid="sa-lead-provenance" value={f.contact_provenance} onChange={set("contact_provenance")} />
            </Field>
          </div>
          <div className="sm:col-span-2"><Field label="Website"><Input value={f.website} onChange={set("website")} /></Field></div>
          <div className="sm:col-span-2">
            <span className="text-sm font-medium block mb-1.5">Products of interest</span>
            <ProductChecks value={products} onChange={setProducts} />
          </div>
          <div className="sm:col-span-2"><Field label="Notes"><Textarea value={f.notes} onChange={set("notes")} rows={2} /></Field></div>
          <label className="sm:col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" data-testid="sa-lead-synthetic" checked={synthetic} onChange={(e) => setSynthetic(e.target.checked)} />
            Synthetic (test) lead. Simulation may only call synthetic leads.
          </label>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive" data-testid="sa-new-lead-error">
            {error}{" "}
            {duplicateId && (
              <Link to={`/sales-assistant/leads/${duplicateId}`} className="underline" data-testid="sa-duplicate-link" onClick={() => onOpenChange(false)}>
                Open the existing lead
              </Link>
            )}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button data-testid="sa-create-lead-submit" disabled={busy} onClick={submit}>{busy ? "Saving..." : "Create lead"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ImportLeadsDialog({ open, onOpenChange, onImported }: {
  open: boolean; onOpenChange: (o: boolean) => void; onImported: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [synthetic, setSynthetic] = useState(false);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => { setFile(null); setPreview(null); setDone(null); setError(""); setSynthetic(false); };

  const run = async (dryRun: boolean) => {
    if (!file) { setError("Choose a CSV file first"); return; }
    setBusy(true); setError("");
    try {
      const res = await salesAssistantApi.importLeads(file, { dryRun, synthetic });
      if (dryRun) setPreview(res);
      else { setDone(res); setPreview(null); onImported(); }
    } catch (e) {
      setError(errorMessage(e, "Import failed"));
    } finally {
      setBusy(false);
    }
  };

  const rows = (preview ?? done)?.rows ?? [];
  const tone = { VALID: "good", DUPLICATE: "warn", REJECTED: "bad" } as const;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="sa-import-dialog">
        <DialogHeader>
          <DialogTitle>Import leads from CSV</DialogTitle>
          <DialogDescription>
            Upload, review the dry-run preview, then confirm. Imported leads start as NEW and cannot be called until a verified consent record exists. Maximum 2 MB.
          </DialogDescription>
        </DialogHeader>
        {!done && (
          <div className="space-y-3">
            <input
              type="file" accept=".csv,text/csv" data-testid="sa-import-file"
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); }}
            />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" data-testid="sa-import-synthetic" checked={synthetic}
                onChange={(e) => { setSynthetic(e.target.checked); setPreview(null); }} />
              Mark every imported lead as synthetic (test data)
            </label>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive" data-testid="sa-import-error">{error}</p>}
        {(preview || done) && (
          <div className="space-y-2" data-testid={done ? "sa-import-done" : "sa-import-preview"}>
            <p className="text-sm">
              {done ? `Imported ${done.created} lead(s). ` : "Preview (nothing saved yet). "}
              <Pill tone="good">{(preview ?? done)!.valid} valid</Pill>{" "}
              <Pill tone="warn">{(preview ?? done)!.duplicates} duplicate</Pill>{" "}
              <Pill tone="bad">{(preview ?? done)!.rejected} rejected</Pill>
            </p>
            <div className="max-h-72 overflow-y-auto border rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs text-left"><tr><th className="p-2">Row</th><th className="p-2">Business</th><th className="p-2">Result</th><th className="p-2">Reason</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.row} className="border-t" data-testid="sa-import-row" data-status={r.status}>
                      <td className="p-2">{r.row}</td><td className="p-2">{r.business_name || "-"}</td>
                      <td className="p-2"><Pill tone={tone[r.status]}>{r.status}</Pill></td>
                      <td className="p-2 text-muted-foreground">{r.reason ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{done ? "Close" : "Cancel"}</Button>
          {!done && (
            <Button variant="outline" data-testid="sa-import-preview-btn" disabled={busy || !file} onClick={() => run(true)}>
              {busy && !preview ? "Checking..." : "Preview (dry run)"}
            </Button>
          )}
          {preview && (
            <Button data-testid="sa-import-confirm" disabled={busy || preview.valid === 0} onClick={() => run(false)}>
              Confirm import of {preview.valid} lead(s)
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
