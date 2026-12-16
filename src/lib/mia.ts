// Display helpers for the Mia dashboard. Pure functions so they can be unit-tested without rendering.
import { eligibilityMessage, humanise } from "@/lib/salesAssistant";
import type { MiaControls, MiaControlsPatch } from "@/types/mia";

export const SIMULATION_EMAIL_NOTICE =
  "Every e-mail campaign is a SIMULATION. Nothing is delivered to a real person; emails are queued, shown and counted only.";

export const NOT_CONSENT_NOTICE =
  "Public contact details found on a company's website are NOT consent. Mia may not contact any researched company " +
  "until it has been promoted to a lead and a lawful basis or verified consent is recorded.";

export const ALWAYS_TO_A_PERSON_NOTICE =
  "Pricing and quotations, legal or contractual questions, complaints, support issues, partnership requests, " +
  "reschedules and anything unclassified always go to a person. They can never be switched to automatic.";

export function sectorLabel(sector: string | null | undefined): string {
  if (!sector) return "-";
  const special: Record<string, string> = {
    AI_CAMERAS_SECURITY: "AI cameras and security", RESTAURANT_RETAIL_POS: "Restaurant and retail POS",
    GYMS_PRIVATE_ESTABLISHMENTS: "Gyms and private establishments", CUSTOM_SOFTWARE_AI: "Custom software and AI",
  };
  return special[sector] ?? humanise(sector);
}

export function regionLabel(region: string | null | undefined): string {
  if (!region) return "-";
  return region === "KZN" ? "KwaZulu-Natal (KZN)" : humanise(region);
}

export function categoryLabel(category: string | null | undefined): string {
  if (!category) return "Unclassified";
  const special: Record<string, string> = {
    SALES_ENQUIRY: "Sales enquiry", CONSULTATION_REQUEST: "Consultation request", MEETING_RESCHEDULE: "Meeting reschedule",
    AUTO_REPLY: "Automatic reply",
  };
  return special[category] ?? humanise(category);
}

const GUARD_FLAG_LABELS: Record<string, string> = {
  EXTERNAL_LINK: "Contains a link",
  FOREIGN_EMAIL_ADDRESS: "Contains an e-mail address that is not ours",
  SECRET_LIKE_STRING: "Contains something that looks like a secret or key",
  PRICE_NOT_APPROVED: "Mentions a price that has not been approved",
  NO_AI_DISCLOSURE: "Does not say it was written by an AI assistant",
};

export function guardFlagLabel(flag: string): string {
  return GUARD_FLAG_LABELS[flag] ?? humanise(flag);
}

export function emailCodeMessage(code: string): string {
  if (code === "NO_EMAIL") return "No e-mail address is recorded for this lead.";
  return eligibilityMessage(code);
}

/** Threads whose inbound content must be shown as untrusted. */
export function isUntrusted(direction: string): boolean {
  return direction === "IN";
}

export function percent(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return "-";
  return `${Math.round(rate * 1000) / 10}%`;
}

/** Autonomy toggle state the owner sees: the categories that will really be automatic right now. */
export function autonomySummary(c: Pick<MiaControls, "paused" | "auto_send_enabled" | "effective_auto_send_categories" | "env_auto_send_ceiling">): string {
  if (c.paused) return "Mia is paused: nothing is sent automatically.";
  if (!c.auto_send_enabled) return "Automatic replies are switched off: every reply waits for a person.";
  if (c.env_auto_send_ceiling.length === 0) return "The deployment ceiling is empty, so nothing can be automatic even though the switch is on.";
  if (c.effective_auto_send_categories.length === 0) return "Switched on, but no category is allowed by both your choice and the deployment ceiling.";
  return `Automatic for: ${c.effective_auto_send_categories.map(categoryLabel).join(", ")}.`;
}

/** Build the PATCH body from edited form values; only routine categories can ever be sent. */
export function buildControlsPatch(
  current: MiaControls,
  edit: { autoSend: boolean; categories: string[]; dailyCap: string; minConfidence: string },
): { patch: MiaControlsPatch; error: string | null } {
  const cap = Number(edit.dailyCap);
  const conf = Number(edit.minConfidence);
  if (!Number.isInteger(cap) || cap < 0 || cap > 200) return { patch: {}, error: "Daily automatic-reply cap must be a whole number from 0 to 200" };
  if (!Number.isInteger(conf) || conf < 50 || conf > 100) return { patch: {}, error: "Confidence threshold must be a whole number from 50 to 100" };
  const cats = edit.categories.filter((c) => current.routine_categories.includes(c)).sort();
  return {
    patch: { auto_send_enabled: edit.autoSend, auto_send_categories: cats, auto_send_daily_cap: cap, auto_send_min_confidence: conf },
    error: null,
  };
}

/** True when the thread/message mix contains at least one injection signal. */
export function hasInjection(flags: string[] | null | undefined): boolean {
  return !!flags && flags.length > 0;
}

/** Signals/recommendations arrive as free JSON (list, object or text). Flatten to readable lines. */
export function toLines(v: unknown): string[] {
  if (v === null || v === undefined || v === "") return [];
  if (typeof v === "string") return [v];
  if (typeof v === "number" || typeof v === "boolean") return [String(v)];
  if (Array.isArray(v)) return v.flatMap((x) => (typeof x === "object" && x !== null ? [JSON.stringify(x)] : toLines(x)));
  if (typeof v === "object") {
    return Object.entries(v as Record<string, unknown>).map(([k, val]) =>
      `${humanise(k)}: ${typeof val === "object" && val !== null ? JSON.stringify(val) : String(val)}`);
  }
  return [String(v)];
}

/** Only http(s) URLs become clickable; anything else is shown as plain text. */
export function safeHref(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch { return null; }
}

export function confidenceTone(c: number): "good" | "warn" | "bad" {
  return c >= 75 ? "good" : c >= 50 ? "warn" : "bad";
}

export function eligibilityLabel(code: string | null | undefined): string {
  if (!code) return "Not eligible to contact";
  const m: Record<string, string> = {
    NO_CONSENT: "No consent: may not be contacted",
    SUPPRESSED: "On the do-not-contact list",
    PROMOTED_CHECK_LEAD: "Promoted: check the lead's consent before any contact",
  };
  return m[code] ?? humanise(code);
}

/** Mia escalates an unsubscribe e-mail it cannot verify; a person must confirm it (backend engine.py). */
export function isUnverifiedUnsubscribe(status: string, reason: string | null | undefined): boolean {
  return status === "ESCALATED" && !!reason && reason.startsWith("Unverified unsubscribe request");
}

/** A FAILED send whose delivery is unknown: the e-mail may already be in the Sent folder. */
export function isDeliveryUncertain(lastError: string | null | undefined): boolean {
  return !!lastError && lastError.startsWith("delivery uncertain");
}
