import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Ban, PhoneCall, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { salesAssistantApi } from "@/api/salesAssistant";
import {
  INTEREST_LEVELS, PRODUCT_LABELS, type LeadDetailResponse, type LeadUpdateBody, type SalesConsent, type SalesLead,
} from "@/types/salesAssistant";
import { appointmentStatusLabel, errorMessage, formatSast, formatTotalCents, humanise } from "@/lib/salesAssistant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CodeReasons, EmptyBlock, ErrorBlock, Field, KeyValue, LoadingBlock, NativeSelect, Pill, SalesAssistantShell, SectionCard,
  StatusPill, useLoad,
} from "@/components/salesAssistant/shared";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { AddConsentDialog, SimulateCallDialog } from "@/components/salesAssistant/LeadDetailDialogs";
import { ProductChecks } from "@/components/salesAssistant/LeadDialogs";

const EDIT_TEXT_FIELDS: { key: keyof SalesLead & keyof LeadUpdateBody; label: string }[] = [
  { key: "business_name", label: "Business name" }, { key: "industry", label: "Industry" },
  { key: "city", label: "City" }, { key: "area", label: "Area" },
  { key: "phone", label: "Phone" }, { key: "email", label: "Email" },
  { key: "website", label: "Website" }, { key: "contact_name", label: "Contact name" },
  { key: "contact_position", label: "Contact position" }, { key: "contact_provenance", label: "Contact provenance" },
  { key: "preferred_meeting_time", label: "Preferred meeting time" }, { key: "next_action", label: "Next action" },
];

function EditLeadForm({ lead, onSaved, onCancel }: { lead: SalesLead; onSaved: () => void; onCancel: () => void }) {
  const [vals, setVals] = useState<Record<string, string>>(
    () => Object.fromEntries([...EDIT_TEXT_FIELDS.map((f) => f.key), "notes", "interest_level"].map((k) => [k, String((lead as unknown as Record<string, unknown>)[k] ?? "")])),
  );
  const [products, setProducts] = useState<string[]>(lead.products_of_interest);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    const body: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(vals)) {
      const orig = String((lead as unknown as Record<string, unknown>)[k] ?? "");
      if (v.trim() !== orig) body[k] = v.trim() === "" ? null : v.trim();
    }
    if (body.business_name === null) { setError("Business name cannot be empty"); return; }
    if (JSON.stringify([...products].sort()) !== JSON.stringify([...lead.products_of_interest].sort())) body.products_of_interest = products;
    if (vals.contact_name.trim() && !vals.contact_provenance.trim()) { setError("Contact provenance is required when a contact name is given"); return; }
    if (Object.keys(body).length === 0) { onCancel(); return; }
    setBusy(true); setError("");
    try {
      await salesAssistantApi.updateLead(lead.id, body as LeadUpdateBody);
      toast.success("Lead updated");
      onSaved();
    } catch (e) {
      setError(errorMessage(e, "Could not save"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3" data-testid="sa-lead-edit-form">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {EDIT_TEXT_FIELDS.map((f) => (
          <Field key={f.key} label={f.label}>
            <Input data-testid={`sa-edit-${f.key}`} value={vals[f.key]} onChange={(e) => setVals((s) => ({ ...s, [f.key]: e.target.value }))} />
          </Field>
        ))}
        <Field label="Interest level">
          <NativeSelect data-testid="sa-edit-interest_level" value={vals.interest_level} onChange={(e) => setVals((s) => ({ ...s, interest_level: e.target.value }))}>
            <option value="">Not set</option>
            {INTEREST_LEVELS.map((i) => <option key={i} value={i}>{humanise(i)}</option>)}
          </NativeSelect>
        </Field>
      </div>
      <div><span className="text-sm font-medium block mb-1.5">Products of interest</span><ProductChecks value={products} onChange={setProducts} /></div>
      <Field label="Notes"><Textarea rows={3} data-testid="sa-edit-notes" value={vals.notes} onChange={(e) => setVals((s) => ({ ...s, notes: e.target.value }))} /></Field>
      {error && <p role="alert" className="text-sm text-destructive" data-testid="sa-edit-error">{error}</p>}
      <div className="flex gap-2">
        <Button data-testid="sa-save-lead" disabled={busy} onClick={save}>{busy ? "Saving..." : "Save changes"}</Button>
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

function ConsentRow({ c, onChanged }: { c: SalesConsent; onChanged: () => void }) {
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const verify = async () => {
    setVerifying(true);
    try {
      await salesAssistantApi.verifyConsent(c.id);
      toast.success("Consent verified");
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, "Could not verify"));
    } finally {
      setVerifying(false);
    }
  };
  const withdrawn = c.status === "WITHDRAWN";
  return (
    <li className="py-3 space-y-1.5" data-testid="sa-consent-row" data-consent-id={c.id}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{humanise(c.channel)}</span>
        <Pill>{humanise(c.basis)}</Pill>
        <StatusPill value={c.status} data-testid="sa-consent-status" />
        {!withdrawn && (c.verified_at ? <Pill tone="good" data-testid="sa-consent-verified">Verified {formatSast(c.verified_at)}</Pill> : <Pill tone="warn" data-testid="sa-consent-unverified">Not verified</Pill>)}
      </div>
      <p className="text-xs text-muted-foreground">
        {humanise(c.evidence_type)} · ref {c.evidence_reference}
        {c.obtained_at && ` · obtained ${formatSast(c.obtained_at)}`}{c.expires_at && ` · expires ${formatSast(c.expires_at)}`}
      </p>
      {c.evidence_note && <p className="text-xs">{c.evidence_note}</p>}
      {withdrawn && <p className="text-xs text-destructive">Withdrawn {formatSast(c.withdrawn_at)}: {c.withdrawn_reason ?? "no reason recorded"}</p>}
      {!withdrawn && (
        <div className="flex gap-2">
          {!c.verified_at && <Button size="sm" variant="outline" data-testid="sa-verify-consent" disabled={verifying} onClick={verify}>Verify consent</Button>}
          <Button size="sm" variant="outline" data-testid="sa-withdraw-consent" onClick={() => setWithdrawOpen(true)}>Withdraw</Button>
        </div>
      )}
      <ActionDialog
        open={withdrawOpen} onOpenChange={setWithdrawOpen} testId="sa-withdraw-dialog" title="Withdraw consent"
        description="Mia will no longer be able to call on the strength of this record." reasonLabel="Reason" reasonRequired
        confirmLabel="Withdraw consent" destructive
        onConfirm={async (reason) => { await salesAssistantApi.withdrawConsent(c.id, reason); toast.success("Consent withdrawn"); onChanged(); }}
      />
    </li>
  );
}

function Detail({ d, reload }: { d: LeadDetailResponse; reload: () => void }) {
  const navigate = useNavigate();
  const { lead, eligibility } = d;
  const [editing, setEditing] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [dncOpen, setDncOpen] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [keepSuppression, setKeepSuppression] = useState(true);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/sales-assistant/leads" className="text-xs text-muted-foreground hover:underline">&larr; All leads</Link>
          <h2 className="text-xl font-semibold" data-testid="sa-lead-name">{lead.business_name}</h2>
          <div className="flex flex-wrap gap-1.5 mt-1">
            <StatusPill value={lead.status} data-testid="sa-lead-status" />
            {lead.is_synthetic && <Pill tone="info">Synthetic</Pill>}
            {lead.do_not_contact && <Pill tone="bad" data-testid="sa-lead-dnc">Do not contact</Pill>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button data-testid="sa-simulate-call" className="gap-1.5" onClick={() => setSimOpen(true)}><PhoneCall className="w-4 h-4" />Simulate call</Button>
          {!lead.do_not_contact && (
            <Button variant="outline" data-testid="sa-mark-dnc" className="gap-1.5" onClick={() => setDncOpen(true)}><Ban className="w-4 h-4" />Mark do not contact</Button>
          )}
          <Button variant="outline" data-testid="sa-erase-lead" className="gap-1.5 text-destructive" onClick={() => setEraseOpen(true)}><Trash2 className="w-4 h-4" />Erase lead (POPIA)</Button>
        </div>
      </div>

      <SectionCard
        title="Contact" testId="sa-contact"
        actions={!editing && <Button size="sm" variant="outline" data-testid="sa-edit-lead" onClick={() => setEditing(true)}>Edit</Button>}
      >
        {editing ? (
          <EditLeadForm lead={lead} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} />
        ) : (
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KeyValue label="Phone"><span data-testid="sa-lead-phone-value">{lead.phone ?? lead.phone_masked ?? "-"}</span></KeyValue>
            <KeyValue label="Email">{lead.email ?? (lead.has_email ? "On file" : "-")}</KeyValue>
            <KeyValue label="Contact">{lead.contact_name ?? "-"}{lead.contact_position ? `, ${lead.contact_position}` : ""}</KeyValue>
            <KeyValue label="Provenance">{lead.contact_provenance ?? "-"}</KeyValue>
            <KeyValue label="Industry">{lead.industry ?? "-"}</KeyValue>
            <KeyValue label="Location">{[lead.city, lead.area].filter(Boolean).join(", ") || "-"}</KeyValue>
            <KeyValue label="Website">{lead.website ?? "-"}</KeyValue>
            <KeyValue label="Source">{humanise(lead.source)}</KeyValue>
            <KeyValue label="Products">{lead.products_of_interest.map((p) => PRODUCT_LABELS[p] ?? p).join(", ") || "-"}</KeyValue>
            <KeyValue label="Interest">{humanise(lead.interest_level)}</KeyValue>
            <KeyValue label="Preferred meeting time">{lead.preferred_meeting_time ?? "-"}</KeyValue>
            <KeyValue label="Next action">{lead.next_action ? `${humanise(lead.next_action)} (${formatSast(lead.next_action_at)})` : "-"}</KeyValue>
            <KeyValue label="Call attempts">{lead.call_attempts}</KeyValue>
            <KeyValue label="Last outcome">{humanise(lead.last_outcome)}</KeyValue>
            <KeyValue label="Callback at">{formatSast(lead.callback_at)}</KeyValue>
            {lead.do_not_contact && <KeyValue label="Do-not-contact reason">{humanise(lead.do_not_contact_reason)}</KeyValue>}
            {lead.notes && <div className="col-span-2 md:col-span-4"><KeyValue label="Notes">{lead.notes}</KeyValue></div>}
          </dl>
        )}
      </SectionCard>

      <SectionCard title="Can Mia call this lead?" testId="sa-eligibility">
        {eligibility.eligible ? (
          <p className="text-sm" data-testid="sa-eligible"><Pill tone="good">Eligible</Pill> All compliance checks pass right now.</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm"><Pill tone="bad" data-testid="sa-not-eligible">Not eligible</Pill> for these reasons:</p>
            <CodeReasons codes={eligibility.codes} />
          </div>
        )}
        {eligibility.next_window && (
          <p className="text-sm mt-3" data-testid="sa-next-window">Next permitted calling time: <strong>{formatSast(eligibility.next_window)}</strong> (SA time)</p>
        )}
      </SectionCard>

      <SectionCard
        title="Consent records"
        testId="sa-consents"
        actions={!lead.do_not_contact && <Button size="sm" variant="outline" data-testid="sa-add-consent" onClick={() => setConsentOpen(true)}>Add consent</Button>}
      >
        {d.consents.length === 0 ? (
          <EmptyBlock title="No consent records" hint="Mia cannot call a lead until consent evidence is recorded and verified." />
        ) : (
          <ul className="divide-y">{d.consents.map((c) => <ConsentRow key={c.id} c={c} onChanged={reload} />)}</ul>
        )}
      </SectionCard>

      <SectionCard title="Call history" testId="sa-lead-calls">
        {d.calls.length === 0 ? <EmptyBlock title="No calls yet" /> : (
          <table className="w-full text-sm">
            <thead className="text-xs text-left text-muted-foreground"><tr><th className="py-1">Started</th><th>Outcome</th><th>Review</th><th className="text-right">Cost (est.)</th></tr></thead>
            <tbody>
              {d.calls.map((c) => (
                <tr key={c.id} className="border-t" data-testid="sa-lead-call-row">
                  <td className="py-2"><Link className="underline" to={`/sales-assistant/calls/${c.id}`}>{formatSast(c.started_at)}</Link></td>
                  <td><StatusPill value={c.outcome ?? c.status} /></td>
                  <td>{c.review_status !== "NONE" && <StatusPill value={c.review_status} />}</td>
                  <td className="text-right tabular-nums">{formatTotalCents(c.cost.total_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

      <SectionCard title="Appointments" testId="sa-lead-appointments">
        {d.appointments.length === 0 ? <EmptyBlock title="No appointments" /> : (
          <ul className="divide-y">
            {d.appointments.map((a) => (
              <li key={a.id} className="py-2 flex flex-wrap items-center gap-2 text-sm" data-testid="sa-lead-appointment-row">
                <span>{formatSast(a.start_at)}</span><span className="text-muted-foreground">{PRODUCT_LABELS[a.demo_type] ?? a.demo_type}</span>
                <StatusPill value={a.status} label={appointmentStatusLabel(a.status)} />
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="Prepared messages" testId="sa-lead-messages">
        {d.messages.length === 0 ? <EmptyBlock title="No prepared messages" /> : (
          <ul className="divide-y">
            {d.messages.map((m) => (
              <li key={m.id} className="py-3 space-y-1.5" data-testid="sa-message-row">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Pill tone="warn" data-testid="sa-message-label">Prepared — not sent</Pill>
                  <span>{humanise(m.channel)} · {humanise(m.purpose)}</span>
                  {m.status === "BLOCKED_NOT_AUTHORISED" && <Pill tone="bad">Blocked: not authorised</Pill>}
                </div>
                {m.status === "BLOCKED_NOT_AUTHORISED" && m.block_reason && (
                  <p className="text-xs text-destructive" data-testid="sa-message-block-reason">{m.block_reason}</p>
                )}
                {m.body && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{m.body}</p>}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <AddConsentDialog open={consentOpen} onOpenChange={setConsentOpen} leadId={lead.id} onSaved={reload} />
      <SimulateCallDialog open={simOpen} onOpenChange={setSimOpen} leadId={lead.id} onDone={reload} />
      <ActionDialog
        open={dncOpen} onOpenChange={setDncOpen} testId="sa-dnc-dialog" title="Mark do not contact"
        description="This is final. The lead will never be called again, and any consent on file stops counting. Recording new consent for this lead is blocked."
        reasonLabel="Note (optional)" confirmLabel="Mark do not contact" destructive
        onConfirm={async (note) => { await salesAssistantApi.markDoNotContact(lead.id, { reason: "OPT_OUT_REQUEST", note: note || null }); toast.success("Marked do not contact"); reload(); }}
      />
      <ActionDialog
        open={eraseOpen} onOpenChange={setEraseOpen} testId="sa-erase-dialog" title="Erase lead (POPIA)"
        description="Permanently erases this lead's personal data, call transcripts, appointments and prepared messages. This cannot be undone."
        confirmLabel="Erase permanently" destructive
        onConfirm={async () => { await salesAssistantApi.eraseLead(lead.id, keepSuppression); toast.success("Lead erased"); navigate("/sales-assistant/leads"); }}
      >
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" data-testid="sa-erase-keep-suppression" className="mt-1" checked={keepSuppression} onChange={(e) => setKeepSuppression(e.target.checked)} />
          <span>Keep on suppression list. Only a one-way hash of the number is retained so this person is never contacted again. Untick only if the person asked to be fully forgotten and you accept they could be re-added later.</span>
        </label>
      </ActionDialog>
    </div>
  );
}

export default function SalesAssistantLeadDetailPage() {
  const { id = "" } = useParams();
  const { data, loading, error, reload } = useLoad(() => salesAssistantApi.getLead(id), [id]);
  return (
    <SalesAssistantShell>
      {loading && !data && <LoadingBlock rows={5} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && <Detail d={data} reload={reload} />}
    </SalesAssistantShell>
  );
}
