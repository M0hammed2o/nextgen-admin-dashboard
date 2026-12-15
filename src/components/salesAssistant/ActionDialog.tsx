import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage } from "@/lib/salesAssistant";

interface ActionDialogProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: ReactNode;
  /** When set, shows a reason box. */
  reasonLabel?: string;
  reasonRequired?: boolean;
  confirmLabel: string;
  destructive?: boolean;
  /** Keeps the confirm button disabled (e.g. until required tick-boxes are ticked). */
  confirmDisabled?: boolean;
  /** Extra form controls rendered above the reason box. */
  children?: ReactNode;
  onConfirm: (reason: string) => Promise<unknown>;
  testId: string; // dialog root; the confirm button is `${testId}-confirm`, the reason box `${testId}-reason`
}

/** One confirm dialog for every "are you sure" action (reason optional/required, shows the server's error). */
export function ActionDialog({
  open, onOpenChange, title, description, reasonLabel, reasonRequired, confirmLabel, destructive, confirmDisabled, children, onConfirm, testId,
}: ActionDialogProps) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const close = (o: boolean) => { if (!o) { setReason(""); setError(""); } onOpenChange(o); };

  const confirm = async () => {
    if (reasonRequired && !reason.trim()) { setError("A reason is required"); return; }
    setBusy(true); setError("");
    try {
      await onConfirm(reason.trim());
      setReason("");
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e, "Action failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent data-testid={testId}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        {reasonLabel && (
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">{reasonLabel}{reasonRequired ? " *" : ""}</span>
            <Textarea data-testid={`${testId}-reason`} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
        )}
        {error && <p role="alert" className="text-sm text-destructive" data-testid={`${testId}-error`}>{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>Cancel</Button>
          <Button variant={destructive ? "destructive" : "default"} data-testid={`${testId}-confirm`} disabled={busy || !!confirmDisabled} onClick={confirm}>
            {busy ? "Working..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
