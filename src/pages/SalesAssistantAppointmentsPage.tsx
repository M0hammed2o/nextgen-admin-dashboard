import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { salesAssistantApi } from "@/api/salesAssistant";
import {
  APPOINTMENT_STATUSES, CONTACT_METHODS, MEETING_FORMATS, PRODUCT_KEYS, PRODUCT_LABELS, type AppointmentActionName,
  type CalendarName, type SalesAppointment,
} from "@/types/salesAssistant";
import { appointmentStatusLabel, errorMessage, formatSast, humanise, sastInputToIso, todaySast } from "@/lib/salesAssistant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  EmptyBlock, ErrorBlock, Field, LoadingBlock, NativeSelect, Pill, SalesAssistantShell, SectionCard, StatusPill, useLoad,
} from "@/components/salesAssistant/shared";
import { ActionDialog } from "@/components/salesAssistant/ActionDialog";

const ACTIONS: Record<string, AppointmentActionName[]> = {
  PENDING_REQUEST: ["confirm", "reschedule", "cancel"],
  CONFIRMED: ["reschedule", "cancel", "complete", "no_show"],
};

const CALENDARS: { value: CalendarName; label: string; disabled?: boolean }[] = [
  { value: "MOCK", label: "Mock calendar (simulation)" },
  { value: "NONE", label: "No calendar" },
  { value: "GOOGLE", label: "Google (not connected)", disabled: true },
  { value: "MICROSOFT", label: "Microsoft (not connected)", disabled: true },
];

function CalendarSelect({ value, onChange, testId }: { value: CalendarName; onChange: (v: CalendarName) => void; testId: string }) {
  return (
    <NativeSelect data-testid={testId} value={value} onChange={(e) => onChange(e.target.value as CalendarName)}>
      {CALENDARS.map((c) => <option key={c.value} value={c.value} disabled={c.disabled}>{c.label}</option>)}
    </NativeSelect>
  );
}

/** Confirm or reschedule: both talk to a calendar, so both show the server's calendar errors verbatim. */
function CalendarActionDialog({ appt, action, onClose, onDone }: {
  appt: SalesAppointment; action: "confirm" | "reschedule"; onClose: () => void; onDone: () => void;
}) {
  const [calendar, setCalendar] = useState<CalendarName>("MOCK");
  const [fails, setFails] = useState(false);
  const [at, setAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (action === "reschedule" && !at) { setError("Choose the new start time"); return; }
    setBusy(true); setError("");
    try {
      await salesAssistantApi.appointmentAction(appt.id, action, {
        calendar, calendar_fails: fails, ...(action === "reschedule" ? { new_start_at: sastInputToIso(at) } : {}),
      });
      toast.success(action === "confirm" ? "Appointment confirmed" : "Appointment rescheduled");
      onDone(); onClose();
    } catch (e) {
      setError(errorMessage(e, "The action failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent data-testid={`sa-appointment-${action}-dialog`}>
        <DialogHeader>
          <DialogTitle>{action === "confirm" ? "Confirm appointment" : "Reschedule appointment"}</DialogTitle>
          <DialogDescription>{appt.business_name} · {formatSast(appt.start_at)} (SA time)</DialogDescription>
        </DialogHeader>
        {action === "reschedule" && (
          <Field label="New start (SA time) *"><Input type="datetime-local" data-testid="sa-appointment-new-start" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
        )}
        <Field label="Calendar"><CalendarSelect value={calendar} onChange={setCalendar} testId="sa-appointment-calendar" /></Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" data-testid="sa-appointment-calendar-fails" checked={fails} onChange={(e) => setFails(e.target.checked)} />
          Calendar fails (test the error path)
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive rounded-md border border-destructive/30 bg-destructive/5 p-2" data-testid={`sa-appointment-${action}-error`}>
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button data-testid={`sa-appointment-${action}-submit`} disabled={busy} onClick={submit}>{busy ? "Working..." : action === "confirm" ? "Confirm" : "Reschedule"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NewAppointmentDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const leads = useLoad(() => salesAssistantApi.listLeads({ limit: 200 }), []);
  const [f, setF] = useState({ lead_id: "", demo_type: "POS", start: "", duration: "30", format: "VIDEO", contact: "", notes: "" });
  const [calendar, setCalendar] = useState<CalendarName>("MOCK");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async () => {
    if (!f.lead_id) { setError("Choose a lead"); return; }
    if (!f.start) { setError("Choose a start time"); return; }
    setBusy(true); setError("");
    try {
      await salesAssistantApi.createAppointment({
        lead_id: f.lead_id, demo_type: f.demo_type, start_at: sastInputToIso(f.start) as string,
        duration_minutes: Number(f.duration) || 30, meeting_format: f.format, calendar,
        ...(f.contact ? { contact_method: f.contact } : {}), ...(f.notes.trim() ? { notes: f.notes.trim() } : {}),
      });
      toast.success("Appointment created");
      onDone(); onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e, "Could not create the appointment"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto" data-testid="sa-appointment-dialog">
        <DialogHeader><DialogTitle>New appointment</DialogTitle><DialogDescription>Times are South African time.</DialogDescription></DialogHeader>
        {leads.loading && <LoadingBlock rows={1} />}
        {leads.error && <ErrorBlock message={leads.error} onRetry={leads.reload} />}
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Field label="Lead *">
              <NativeSelect data-testid="sa-appointment-lead" value={f.lead_id} onChange={set("lead_id")}>
                <option value="">Choose a lead</option>
                {(leads.data?.data ?? []).filter((l) => !l.do_not_contact).map((l) => <option key={l.id} value={l.id}>{l.business_name}</option>)}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Demo of">
            <NativeSelect data-testid="sa-appointment-demo-type" value={f.demo_type} onChange={set("demo_type")}>
              {PRODUCT_KEYS.map((p) => <option key={p} value={p}>{PRODUCT_LABELS[p]}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Start *"><Input type="datetime-local" data-testid="sa-appointment-start" value={f.start} onChange={set("start")} /></Field>
          <Field label="Duration (minutes, 15-120)"><Input type="number" min={15} max={120} value={f.duration} onChange={set("duration")} /></Field>
          <Field label="Format">
            <NativeSelect value={f.format} onChange={set("format")}>{MEETING_FORMATS.map((m) => <option key={m} value={m}>{humanise(m)}</option>)}</NativeSelect>
          </Field>
          <Field label="Contact method">
            <NativeSelect value={f.contact} onChange={set("contact")}><option value="">Not set</option>{CONTACT_METHODS.map((m) => <option key={m} value={m}>{humanise(m)}</option>)}</NativeSelect>
          </Field>
          <Field label="Calendar"><CalendarSelect value={calendar} onChange={setCalendar} testId="sa-appointment-new-calendar" /></Field>
          <div className="col-span-2"><Field label="Notes"><Textarea rows={2} value={f.notes} onChange={set("notes")} /></Field></div>
        </div>
        {error && <p role="alert" className="text-sm text-destructive" data-testid="sa-appointment-error">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button data-testid="sa-appointment-create" disabled={busy} onClick={submit}>{busy ? "Saving..." : "Create appointment"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AvailabilityView() {
  const [day, setDay] = useState(todaySast());
  const { data, loading, error, reload } = useLoad(() => salesAssistantApi.getAvailability(day), [day]);
  return (
    <SectionCard title="Availability (mock calendar)" testId="sa-availability"
      actions={<Input type="date" className="w-44" data-testid="sa-availability-day" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />}>
      {loading && !data && <LoadingBlock rows={2} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.slots.length === 0 && <EmptyBlock title="No demo slots on this day" />}
      {data && data.slots.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.slots.map((s) => (
            <span key={s.start_at} data-testid="sa-availability-slot" data-available={s.available} title={s.available ? "Free" : humanise(s.reason)}
              className={`rounded-md border px-2 py-1 text-xs tabular-nums ${s.available ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-muted text-muted-foreground line-through"}`}>
              {formatSast(s.start_at).slice(11)}
            </span>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

function CalendarBlocks() {
  const { data, loading, error, reload } = useLoad(() => salesAssistantApi.listCalendarBlocks(), []);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const add = async () => {
    if (!start || !end) { setFormError("Choose a start and an end"); return; }
    setBusy(true); setFormError("");
    try {
      await salesAssistantApi.addCalendarBlock({ start_at: sastInputToIso(start) as string, end_at: sastInputToIso(end) as string, ...(label.trim() ? { label: label.trim() } : {}) });
      setStart(""); setEnd(""); setLabel("");
      toast.success("Busy block added to the mock calendar");
      reload();
    } catch (e) {
      setFormError(errorMessage(e, "Could not add the block"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title="Mock calendar busy blocks" testId="sa-calendar-blocks" actions={<Pill tone="info">Mock, not a real calendar</Pill>}>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end mb-4">
        <Field label="Start (SA time)"><Input type="datetime-local" data-testid="sa-block-start" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="End (SA time)"><Input type="datetime-local" data-testid="sa-block-end" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        <Field label="Label"><Input data-testid="sa-block-label" value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
        <Button data-testid="sa-block-add" disabled={busy} onClick={add}>Add busy block</Button>
      </div>
      {formError && <p role="alert" className="text-sm text-destructive mb-2" data-testid="sa-block-error">{formError}</p>}
      {loading && !data && <LoadingBlock rows={1} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyBlock title="No busy blocks" />}
      {data && data.data.length > 0 && (
        <ul className="divide-y text-sm">
          {data.data.map((b) => <li key={b.id} className="py-1.5" data-testid="sa-block-row">{formatSast(b.start_at)} to {formatSast(b.end_at)} {b.label && <span className="text-muted-foreground">· {b.label}</span>}</li>)}
        </ul>
      )}
    </SectionCard>
  );
}

export default function SalesAssistantAppointmentsPage() {
  const [status, setStatus] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [dialog, setDialog] = useState<{ appt: SalesAppointment; action: AppointmentActionName } | null>(null);
  const { data, loading, error, reload } = useLoad(() => salesAssistantApi.listAppointments({ status: status || undefined }), [status]);

  return (
    <SalesAssistantShell
      actions={
        <>
          <NativeSelect data-testid="sa-appointment-status-filter" aria-label="Status" className="w-52" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {APPOINTMENT_STATUSES.map((s) => <option key={s} value={s}>{appointmentStatusLabel(s)}</option>)}
          </NativeSelect>
          <Button size="sm" className="gap-1.5" data-testid="sa-appointment-new" onClick={() => setNewOpen(true)}><Plus className="w-4 h-4" />New appointment</Button>
        </>
      }
    >
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyBlock title="No appointments" hint="Demos Mia books or that you add will appear here." />}
      {data && data.data.length > 0 && (
        <div className="rounded-xl border overflow-x-auto">
          <table className="w-full text-sm" data-testid="sa-appointment-table">
            <thead className="bg-muted/50 text-left text-xs">
              <tr><th className="p-3">When (SA time)</th><th className="p-3">Lead</th><th className="p-3">Demo</th><th className="p-3">Format</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr>
            </thead>
            <tbody>
              {data.data.map((a) => (
                <tr key={a.id} className="border-t align-top" data-testid="sa-appointment-row" data-status={a.status}>
                  <td className="p-3 whitespace-nowrap">{formatSast(a.start_at)}</td>
                  <td className="p-3 font-medium"><Link to={`/sales-assistant/leads/${a.lead_id}`} className="hover:underline">{a.business_name ?? a.lead_id}</Link></td>
                  <td className="p-3">{PRODUCT_LABELS[a.demo_type] ?? a.demo_type}</td>
                  <td className="p-3">{humanise(a.meeting_format)}</td>
                  <td className="p-3">
                    <StatusPill value={a.status} label={appointmentStatusLabel(a.status)} data-testid="sa-appointment-status" />
                    {a.status_reason && <p className="text-xs text-muted-foreground mt-1">{a.status_reason}</p>}
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(ACTIONS[a.status] ?? []).map((act) => (
                        <Button key={act} size="sm" variant="outline" data-testid={`sa-appointment-${act}`} onClick={() => setDialog({ appt: a, action: act })}>{humanise(act)}</Button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AvailabilityView />
      <CalendarBlocks />

      <NewAppointmentDialog open={newOpen} onOpenChange={setNewOpen} onDone={reload} />
      {dialog && (dialog.action === "confirm" || dialog.action === "reschedule") && (
        <CalendarActionDialog appt={dialog.appt} action={dialog.action} onClose={() => setDialog(null)} onDone={reload} />
      )}
      {dialog && (dialog.action === "cancel" || dialog.action === "complete" || dialog.action === "no_show") && (
        <ActionDialog
          open onOpenChange={(o) => { if (!o) setDialog(null); }} testId={`sa-appointment-${dialog.action}-dialog`}
          title={`${humanise(dialog.action)}: ${dialog.appt.business_name ?? "appointment"}`}
          reasonLabel="Reason (optional)" confirmLabel={humanise(dialog.action)} destructive={dialog.action === "cancel"}
          onConfirm={async (reason) => {
            await salesAssistantApi.appointmentAction(dialog.appt.id, dialog.action, reason ? { reason } : {});
            toast.success("Appointment updated"); reload();
          }}
        />
      )}
    </SalesAssistantShell>
  );
}
