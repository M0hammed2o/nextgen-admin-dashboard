import { useState } from "react";
import { salesAssistantApi } from "@/api/salesAssistant";
import {
  CONSENT_BASES, CONSENT_CHANNELS, CONSENT_EVIDENCE_TYPES, type CalendarName, type ConsentCreateBody, type Persona, type SalesCall,
} from "@/types/salesAssistant";
import { errorMessage, humanise, sastInputToIso } from "@/lib/salesAssistant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorBlock, Field, LoadingBlock, NativeSelect, useLoad } from "./shared";
import { CallResult } from "./CallParts";

export function AddConsentDialog({ open, onOpenChange, leadId, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; leadId: string; onSaved: () => void;
}) {
  const [f, setF] = useState({
    channel: "VOICE_CALL", basis: "EXPRESS_CONSENT", evidence_type: "WEB_FORM",
    evidence_reference: "", evidence_note: "", obtained_at: "", expires_at: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async () => {
    if (!f.evidence_reference.trim()) { setError("An evidence reference is required (form id, e-mail id, recording id ...)"); return; }
    const body: ConsentCreateBody = {
      channel: f.channel, basis: f.basis, evidence_type: f.evidence_type, evidence_reference: f.evidence_reference.trim(),
    };
    if (f.evidence_note.trim()) body.evidence_note = f.evidence_note.trim();
    const obtained = sastInputToIso(f.obtained_at); if (obtained) body.obtained_at = obtained;
    const expires = sastInputToIso(f.expires_at); if (expires) body.expires_at = expires;
    setBusy(true); setError("");
    try {
      await salesAssistantApi.addConsent(leadId, body);
      onSaved();
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e, "Could not save the consent record"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto" data-testid="sa-consent-dialog">
        <DialogHeader>
          <DialogTitle>Add consent record</DialogTitle>
          <DialogDescription>Record the evidence that lets NextGen contact this lead. A person must still verify it before Mia can call.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Channel">
            <NativeSelect data-testid="sa-consent-channel" value={f.channel} onChange={set("channel")}>
              {CONSENT_CHANNELS.map((c) => <option key={c} value={c}>{humanise(c)}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Basis">
            <NativeSelect data-testid="sa-consent-basis" value={f.basis} onChange={set("basis")}>
              {CONSENT_BASES.map((c) => <option key={c} value={c}>{humanise(c)}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Evidence type">
            <NativeSelect data-testid="sa-consent-evidence-type" value={f.evidence_type} onChange={set("evidence_type")}>
              {CONSENT_EVIDENCE_TYPES.map((c) => <option key={c} value={c}>{humanise(c)}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Evidence reference *">
            <Input data-testid="sa-consent-reference" value={f.evidence_reference} onChange={set("evidence_reference")} />
          </Field>
          <Field label="Obtained (SA time)"><Input type="datetime-local" data-testid="sa-consent-obtained" value={f.obtained_at} onChange={set("obtained_at")} /></Field>
          <Field label="Expires (SA time)"><Input type="datetime-local" data-testid="sa-consent-expires" value={f.expires_at} onChange={set("expires_at")} /></Field>
          <div className="sm:col-span-2">
            <Field label="Note"><Textarea rows={2} data-testid="sa-consent-note" value={f.evidence_note} onChange={set("evidence_note")} /></Field>
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-destructive" data-testid="sa-consent-error">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button data-testid="sa-consent-submit" disabled={busy} onClick={submit}>{busy ? "Saving..." : "Save consent"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const CALENDAR_OPTIONS: { value: CalendarName; label: string; disabled?: boolean }[] = [
  { value: "MOCK", label: "Mock calendar (simulation)" },
  { value: "NONE", label: "No calendar" },
  { value: "GOOGLE", label: "Google (not connected)", disabled: true },
  { value: "MICROSOFT", label: "Microsoft (not connected)", disabled: true },
];

export function SimulateCallDialog({ open, onOpenChange, leadId, onDone }: {
  open: boolean; onOpenChange: (o: boolean) => void; leadId: string; onDone: () => void;
}) {
  const personas = useLoad(() => salesAssistantApi.getPersonas(), []);
  const [persona, setPersona] = useState("");
  const [calendar, setCalendar] = useState<CalendarName>("MOCK");
  const [calendarFails, setCalendarFails] = useState(false);
  const [at, setAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SalesCall | null>(null);

  const list: Persona[] = personas.data?.personas ?? [];

  const run = async () => {
    setBusy(true); setError(""); setResult(null);
    try {
      const call = await salesAssistantApi.simulateCall(leadId, {
        ...(persona ? { persona } : {}),
        calendar, calendar_fails: calendarFails,
        ...(at ? { simulated_at: sastInputToIso(at) } : {}),
      });
      setResult(call);
      onDone();
    } catch (e) {
      setError(errorMessage(e, "The simulation could not be run"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setResult(null); setError(""); } onOpenChange(o); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="sa-simulate-dialog">
        <DialogHeader>
          <DialogTitle>Simulate a call</DialogTitle>
          <DialogDescription>Runs Mia against a scripted prospect persona. No real number is dialled and nothing is sent. Eligibility is checked first.</DialogDescription>
        </DialogHeader>
        {personas.loading && <LoadingBlock rows={1} />}
        {personas.error && <ErrorBlock message={personas.error} onRetry={personas.reload} />}
        {!personas.loading && !personas.error && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Prospect persona">
              <NativeSelect data-testid="sa-persona-select" value={persona} onChange={(e) => setPersona(e.target.value)}>
                <option value="">Default persona</option>
                {list.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Calendar">
              <NativeSelect data-testid="sa-calendar-select" value={calendar} onChange={(e) => setCalendar(e.target.value as CalendarName)}>
                {CALENDAR_OPTIONS.map((c) => <option key={c.value} value={c.value} disabled={c.disabled}>{c.label}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Simulated date and time (SA time, optional)" hint="Eligibility, including calling hours, is checked against this time.">
              <Input type="datetime-local" data-testid="sa-simulated-at" value={at} onChange={(e) => setAt(e.target.value)} />
            </Field>
            <label className="flex items-center gap-2 text-sm self-end pb-2">
              <input type="checkbox" data-testid="sa-calendar-fails" checked={calendarFails} onChange={(e) => setCalendarFails(e.target.checked)} />
              Calendar fails (test the error path)
            </label>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive" data-testid="sa-simulate-error">{error}</p>}
        {result && <CallResult call={result} />}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button data-testid="sa-run-simulation" disabled={busy || personas.loading} onClick={run}>
            {busy ? "Running..." : result ? "Run again" : "Run simulation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
