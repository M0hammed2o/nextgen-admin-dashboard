import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { miaApi } from "@/api/mia";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";
import { EmptyBlock, ErrorBlock, KeyValue, LoadingBlock, Pill, SalesAssistantShell, SectionCard, StatusPill, useLoad } from "@/components/salesAssistant/shared";
import { GuardFlags, SimulationEmailBanner, Stat } from "@/components/mia/parts";
import { emailCodeMessage, percent, sectorLabel } from "@/lib/mia";
import { errorMessage, formatSast, humanise } from "@/lib/salesAssistant";
import type { AudienceRow, CampaignPreview } from "@/types/mia";

type Action = "start" | "pause" | "resume" | "cancel";
const ACTION_TEXT: Record<Action, { title: string; confirm: string; desc: string; destructive?: boolean }> = {
  start: { title: "Start this campaign?", confirm: "Start", desc: "The campaign becomes active and simulated e-mails are queued for the leads in it, within the daily caps and business hours." },
  pause: { title: "Pause this campaign?", confirm: "Pause", desc: "No further e-mails are queued until you resume." },
  resume: { title: "Resume this campaign?", confirm: "Resume", desc: "Queuing continues within the daily caps." },
  cancel: { title: "Cancel this campaign?", confirm: "Cancel campaign", desc: "This cannot be undone. Nothing further is queued for this campaign.", destructive: true },
};

export default function MiaEmailCampaignDetailPage() {
  const { id = "" } = useParams();
  const { data, loading, error, reload } = useLoad(() => miaApi.getEmailCampaign(id), [id]);
  const [action, setAction] = useState<Action | null>(null);
  const [runOpen, setRunOpen] = useState(false);
  const [preview, setPreview] = useState<CampaignPreview | null>(null);
  const [previewErr, setPreviewErr] = useState(""); const [previewBusy, setPreviewBusy] = useState(false);
  const [audience, setAudience] = useState<AudienceRow[] | null>(null);
  const [audErr, setAudErr] = useState(""); const [audBusy, setAudBusy] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [addMsg, setAddMsg] = useState("");

  const loadPreview = async (leadId?: string) => {
    setPreviewBusy(true); setPreviewErr("");
    try { setPreview(await miaApi.previewCampaign(id, leadId)); } catch (e) { setPreviewErr(errorMessage(e, "Could not build the preview")); } finally { setPreviewBusy(false); }
  };
  const loadAudience = async () => {
    setAudBusy(true); setAudErr("");
    try { setAudience((await miaApi.getAudience(id)).data); setPicked(new Set()); } catch (e) { setAudErr(errorMessage(e, "Could not load the audience")); } finally { setAudBusy(false); }
  };
  const addPicked = async () => {
    setAddMsg("");
    try {
      const r = await miaApi.addCampaignLeads(id, [...picked]);
      setAddMsg(`Added ${r.added}. Skipped ${r.skipped.length}${r.skipped.length ? `: ${r.skipped.map((s) => s.codes.map(emailCodeMessage).join(" ")).join(" | ")}` : ""}`);
      reload(); loadAudience();
    } catch (e) { setAddMsg(errorMessage(e, "Could not add the leads")); }
  };

  const c = data?.campaign; const r = data?.report;
  const inList = new Set((data?.leads ?? []).map((l) => l.lead_id));

  return (
    <SalesAssistantShell actions={<Link className="text-sm underline" to="/sales-assistant/mia/email-campaigns">Back to e-mail campaigns</Link>}>
      <SimulationEmailBanner />
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {c && r && (
        <>
          <SectionCard
            title={c.name} testId="mia-ec-header"
            actions={(
              <div className="flex flex-wrap gap-2">
                {(c.status === "DRAFT" || c.status === "PAUSED") && <Button size="sm" data-testid="mia-ec-start" onClick={() => setAction(c.status === "PAUSED" ? "resume" : "start")}>{c.status === "PAUSED" ? "Resume" : "Start"}</Button>}
                {c.status === "ACTIVE" && <Button size="sm" variant="outline" data-testid="mia-ec-pause" onClick={() => setAction("pause")}>Pause</Button>}
                {c.status === "ACTIVE" && <Button size="sm" variant="outline" data-testid="mia-ec-run" onClick={() => setRunOpen(true)}>Queue due e-mails now</Button>}
                {["DRAFT", "ACTIVE", "PAUSED"].includes(c.status) && <Button size="sm" variant="destructive" data-testid="mia-ec-cancel" onClick={() => setAction("cancel")}>Cancel</Button>}
              </div>
            )}
          >
            <dl className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KeyValue label="Status"><StatusPill value={c.status} /></KeyValue>
              <KeyValue label="Mode"><Pill tone="info" data-testid="mia-ec-mode">{c.mode}</Pill></KeyValue>
              <KeyValue label="Sector">{sectorLabel(c.sector)}</KeyValue>
              <KeyValue label="Created">{formatSast(c.created_at)}</KeyValue>
              <KeyValue label="Follow-ups">{c.max_follow_ups}, every {c.follow_up_days} days</KeyValue>
              <KeyValue label="Daily send cap">{c.daily_send_cap}</KeyValue>
              <KeyValue label="Audience">{c.audience && Object.keys(c.audience).length ? Object.entries(c.audience).map(([k, v]) => `${humanise(k)}: ${String(v)}`).join(", ") : "No filters"}</KeyValue>
              {c.paused_reason && <KeyValue label="Paused because">{c.paused_reason}</KeyValue>}
              <div className="col-span-2 md:col-span-4"><KeyValue label="Subject">{c.subject ?? "Approved default"}</KeyValue></div>
              <div className="col-span-2 md:col-span-4"><KeyValue label="Opening">{c.intro ?? "Approved default"}</KeyValue></div>
            </dl>
            <p className="text-xs text-muted-foreground mt-3">The subject, opening and caps are fixed once the campaign is created. To change them, cancel this campaign and create a new one.</p>
          </SectionCard>

          <SectionCard title="Report" testId="mia-ec-report">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <Stat label="Sent (simulated)" value={r.sent} testId="mia-ec-sent" />
              <Stat label="Replies" value={r.replies} testId="mia-ec-replies" />
              <Stat label="Unsubscribes" value={r.unsubscribes} testId="mia-ec-unsubs" />
              <Stat label="Bounces" value={r.bounces} testId="mia-ec-bounces" />
              <Stat label="Reply rate" value={percent(r.reply_rate)} testId="mia-ec-rate" />
            </div>
            <p className="text-xs text-muted-foreground mt-2">Leads by status: {Object.entries(r.leads).map(([k, v]) => `${humanise(k)} ${v}`).join(", ") || "none yet"}.</p>
          </SectionCard>

          <SectionCard title="Preview every e-mail" testId="mia-ec-preview-card" actions={<Button size="sm" variant="outline" data-testid="mia-ec-preview" disabled={previewBusy} onClick={() => loadPreview()}>{previewBusy ? "Building..." : "Preview with an example business"}</Button>}>
            {previewErr && <ErrorBlock message={previewErr} onRetry={() => loadPreview()} />}
            {!preview && !previewErr && <p className="text-sm text-muted-foreground">Shows the first e-mail and each follow-up exactly as it would be written, with its guard flags.</p>}
            {preview && (
              <div className="space-y-3" data-testid="mia-ec-previews">
                <p className="text-xs text-muted-foreground">Previewed for: {preview.lead}</p>
                {preview.emails.map((e) => (
                  <div key={e.stage} className="rounded-lg border p-3 space-y-2" data-testid="mia-ec-preview-email">
                    <div className="text-xs font-semibold">{e.stage === 0 ? "First e-mail" : `Follow-up ${e.stage}`}</div>
                    <div className="text-sm"><span className="text-muted-foreground">Subject:</span> {e.subject}</div>
                    <GuardFlags flags={e.guard_flags} />
                    <pre className="whitespace-pre-wrap text-sm font-sans bg-muted/40 rounded-md p-3">{e.body}</pre>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Audience and eligibility" testId="mia-ec-audience-card" actions={<Button size="sm" variant="outline" data-testid="mia-ec-load-audience" disabled={audBusy} onClick={loadAudience}>{audBusy ? "Loading..." : audience ? "Refresh" : "Show matching leads"}</Button>}>
            {audErr && <ErrorBlock message={audErr} onRetry={loadAudience} />}
            {!audience && !audErr && <p className="text-sm text-muted-foreground">Lists leads that match the audience filters with their e-mail eligibility. Nothing is added until you choose leads.</p>}
            {audience && audience.length === 0 && <EmptyBlock title="No leads match the audience filters" />}
            {audience && audience.length > 0 && (
              <div className="space-y-3">
                <div className="overflow-x-auto"><table className="w-full text-sm" data-testid="mia-ec-audience-table">
                  <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2 pr-2" /><th className="pr-3">Business</th><th className="pr-3">City</th><th className="pr-3">Eligible</th><th>Reasons</th></tr></thead>
                  <tbody>{audience.map((a) => (
                    <tr key={a.lead_id} className="border-t align-top" data-testid="mia-ec-audience-row">
                      <td className="py-2 pr-2"><input type="checkbox" aria-label={`Select ${a.business_name ?? a.lead_id}`} disabled={inList.has(a.lead_id)} checked={picked.has(a.lead_id)}
                        onChange={(e) => setPicked((p) => { const n = new Set(p); if (e.target.checked) n.add(a.lead_id); else n.delete(a.lead_id); return n; })} /></td>
                      <td className="pr-3">{a.business_name ?? "-"} {a.is_synthetic && <Pill tone="info">Test</Pill>} {inList.has(a.lead_id) && <Pill>In campaign</Pill>}</td>
                      <td className="pr-3">{a.city ?? "-"}</td>
                      <td className="pr-3"><Pill tone={a.eligible ? "good" : "bad"}>{a.eligible ? "Eligible" : "Blocked"}</Pill></td>
                      <td>{a.codes.length === 0 ? <span className="text-muted-foreground">-</span> : <ul className="space-y-0.5">{a.codes.map((code) => <li key={code} data-testid="mia-ec-code" data-code={code} className="text-xs">{emailCodeMessage(code)} <span className="font-mono text-muted-foreground">{code}</span></li>)}</ul>}</td>
                    </tr>))}</tbody>
                </table></div>
                <div className="flex items-center gap-3">
                  <Button size="sm" data-testid="mia-ec-add" disabled={picked.size === 0} onClick={addPicked}>Add {picked.size} selected lead{picked.size === 1 ? "" : "s"}</Button>
                  {addMsg && <span className="text-sm" data-testid="mia-ec-add-result">{addMsg}</span>}
                </div>
                <p className="text-xs text-muted-foreground">Permanently blocked leads (no e-mail, do not contact, real lead in a simulation) are refused when you add them. Other reasons are re-checked before every send.</p>
              </div>
            )}
          </SectionCard>

          <SectionCard title={`Leads in this campaign (${data.leads.length})`} testId="mia-ec-leads-card">
            {data.leads.length === 0 ? <EmptyBlock title="No leads added yet" hint="Show the matching leads above and add the ones you want." /> : (
              <div className="overflow-x-auto"><table className="w-full text-sm" data-testid="mia-ec-leads-table">
                <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Business</th><th className="pr-3">Status</th><th className="pr-3">Stage</th><th className="pr-3">Next send</th><th className="pr-3">Replied</th><th className="pr-3">Notes</th><th /></tr></thead>
                <tbody>{data.leads.map((l) => (
                  <tr key={l.lead_id} className="border-t align-top">
                    <td className="py-2 pr-3"><Link className="underline" to={`/sales-assistant/leads/${l.lead_id}`}>{l.business_name ?? l.lead_id}</Link></td>
                    <td className="pr-3"><StatusPill value={l.status} /></td><td className="pr-3">{l.stage ?? "-"}</td>
                    <td className="pr-3">{formatSast(l.next_send_at)}</td><td className="pr-3">{formatSast(l.replied_at)}</td>
                    <td className="pr-3 text-xs">{l.suspended_reason ?? ""}{(l.codes ?? []).map((code) => <div key={code}>{emailCodeMessage(code)}</div>)}</td>
                    <td>{l.thread_id && <Link className="underline text-xs" to={`/sales-assistant/mia/inbox/${l.thread_id}`}>Conversation</Link>}</td>
                  </tr>))}</tbody>
              </table></div>
            )}
          </SectionCard>

          {action && (
            <ActionDialog
              open onOpenChange={(o) => { if (!o) setAction(null); }} testId="mia-ec-action-dialog" title={ACTION_TEXT[action].title}
              confirmLabel={ACTION_TEXT[action].confirm} destructive={ACTION_TEXT[action].destructive} description={ACTION_TEXT[action].desc}
              reasonLabel={action === "pause" || action === "cancel" ? "Reason (optional)" : undefined}
              onConfirm={async (reason) => { await miaApi.campaignAction(id, action, reason || undefined); toast.success("Campaign updated"); reload(); }}
            />
          )}
          <ActionDialog
            open={runOpen} onOpenChange={setRunOpen} testId="mia-ec-run-dialog" title="Queue due e-mails now?" confirmLabel="Queue"
            description="Queues the simulated e-mails that are due, within business hours and the daily caps. Nothing is delivered to a real person."
            onConfirm={async () => {
              const o = await miaApi.runEmailCampaign(id);
              toast.success(o.reason ? `Nothing queued: ${o.reason}` : `Queued ${o.queued}, held for review ${o.held_for_review}, skipped ${o.skipped}, deferred ${o.deferred}`);
              reload();
            }}
          />
        </>
      )}
    </SalesAssistantShell>
  );
}
