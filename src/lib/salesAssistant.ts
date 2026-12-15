// Display helpers for the AI sales assistant (Mia) admin pages.
// Pure functions only, so they can be unit-tested without rendering.

import { formatCentsAsRands } from "@/lib/money";
import type { TranscriptTurn } from "@/types/salesAssistant";

export const SALES_TZ = "Africa/Johannesburg";
// South Africa has no daylight saving; the offset is fixed at +02:00.
const SAST_OFFSET = "+02:00";

// ── Eligibility / blocking codes -> human-readable reasons ─────────────────
// Covers every code the server can put in `codes`, `blocked_codes` or
// `last_eligibility_codes` (admin_api/app/sales/compliance.py and
// service.py PERMANENT_CODES / campaign skip codes). Unknown codes are shown raw.
export const ELIGIBILITY_MESSAGES: Record<string, string> = {
  EMERGENCY_STOP: "The emergency stop is active. No calls may be placed.",
  CAMPAIGN_NOT_ACTIVE: "The campaign is not active (start or resume it first).",
  LIVE_MODE_NOT_AVAILABLE: "Live calling is not available. Only simulation is possible.",
  REAL_LEAD_IN_SIMULATION: "This is a real (non-synthetic) lead and simulation mode may only call synthetic leads.",
  NO_PHONE: "No telephone number is recorded for this lead.",
  DO_NOT_CONTACT: "The lead is marked do not contact.",
  NO_LAWFUL_BASIS: "There is no recorded consent or lawful basis for a voice call.",
  CONSENT_UNVERIFIED: "Consent is recorded but has not been verified by a person yet.",
  OUTSIDE_CALLING_HOURS: "It is outside the permitted calling hours (or a public holiday).",
  CALLBACK_NOT_DUE: "The lead asked for a callback at a later time that is not due yet.",
  MAX_ATTEMPTS_REACHED: "The maximum number of call attempts for this lead has been reached.",
  TOO_SOON_SINCE_LAST_ATTEMPT: "Too soon since the last attempt (minimum gap between attempts not met).",
  NO_RETRY_AFTER_NO_ANSWER: "Retrying after a no-answer is switched off in the follow-up rules.",
  NO_RETRY_AFTER_VOICEMAIL: "Retrying after a voicemail is switched off in the follow-up rules.",
  CALL_IN_PROGRESS: "A call to this lead is already in progress.",
  DAILY_CALL_CAP_REACHED: "The daily call cap has been reached.",
  MONTHLY_BUDGET_REACHED: "The monthly cost budget has been reached.",
  CAMPAIGN_BUDGET_REACHED: "The campaign budget has been reached.",
  CAMPAIGN_DAILY_CAP_REACHED: "The campaign's daily call cap has been reached.",
  CAMPAIGN_MAX_ATTEMPTS_REACHED: "The campaign's maximum attempts for this lead has been reached.",
  SUPPRESSED: "The number or e-mail is on the suppression (do-not-contact) list.",
  SUPPRESSED_OTHER_CHANNEL: "The number opted out in the AI e-mail outreach tool.",
  LEAD_NOT_INTERESTED: "The lead said they are not interested.",
  CONTACT_NOT_PERMITTED: "Contacting this lead is not permitted.",
  ALREADY_CUSTOMER: "The lead is already a customer.",
  DEMO_ALREADY_CONFIRMED: "A demo is already confirmed for this lead.",
  // Campaign "add leads" skip codes.
  NOT_FOUND: "Lead not found.",
  ALREADY_IN_CAMPAIGN: "Already in this campaign.",
};

export function eligibilityMessage(code: string): string {
  return ELIGIBILITY_MESSAGES[code] ?? code;
}

// ── Labels ─────────────────────────────────────────────────────────────────

/** "DEMO_REQUESTED" -> "Demo requested". Unknown/empty values pass through. */
export function humanise(value: string | null | undefined): string {
  if (!value) return "-";
  const s = value.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function appointmentStatusLabel(status: string): string {
  if (status === "PENDING_REQUEST") return "Requested — not confirmed";
  return humanise(status);
}

// ── Money ──────────────────────────────────────────────────────────────────

/**
 * Micro-rand (1 rand = 1,000,000 micro-rand) -> "R 0.0123", rounded to 4
 * decimals. Integer arithmetic only. Costs are ESTIMATES from vendor list prices.
 */
export function formatMicroRands(micro: number): string {
  const units = Math.round(Math.abs(Math.round(micro)) / 100); // 1 unit = 0.0001 rand
  const sign = micro < 0 && units > 0 ? "-" : "";
  const whole = Math.floor(units / 10000);
  const frac = String(units % 10000).padStart(4, "0");
  const wholeSep = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}R ${wholeSep}.${frac}`;
}

/** A per-unit cost in (possibly fractional) cents, e.g. cost per call. null -> "-". */
export function formatCentsPrecise(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "-";
  return formatMicroRands(cents * 10_000);
}

/** Whole-cent totals. null -> "-". */
export function formatTotalCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "-";
  return formatCentsAsRands(cents);
}

/** 0.5 -> "50%". Rates arrive as 0-1 fractions; null (no denominator) -> "-". */
export function formatRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return "-";
  return `${Math.round(rate * 1000) / 10}%`;
}

// ── Dates (Africa/Johannesburg) ────────────────────────────────────────────

function sastParts(d: Date): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: SALES_TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d);
  const out: Record<string, string> = {};
  for (const p of parts) out[p.type] = p.value;
  return out;
}

/** ISO instant -> "2026-11-24 14:30" in South African time. */
export function formatSast(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = sastParts(d);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

/** ISO instant -> value for <input type="datetime-local"> in SAST. */
export function isoToSastInput(iso: string): string {
  const d = new Date(iso);
  const p = sastParts(d);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** "YYYY-MM-DDTHH:mm" typed in SAST -> ISO string with explicit +02:00 offset. "" -> null. */
export function sastInputToIso(value: string): string | null {
  if (!value) return null;
  const v = value.length === 16 ? `${value}:00` : value;
  return `${v}${SAST_OFFSET}`;
}

/** Today's date (YYYY-MM-DD) in SAST. */
export function todaySast(now: Date = new Date()): string {
  const p = sastParts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

// ── Misc ───────────────────────────────────────────────────────────────────

export function transcriptTurns(t: unknown): TranscriptTurn[] {
  if (Array.isArray(t)) return t as TranscriptTurn[];
  if (t && typeof t === "object" && Array.isArray((t as { turns?: unknown }).turns)) {
    return (t as { turns: TranscriptTurn[] }).turns;
  }
  return [];
}

export function guardViolationList(v: unknown): string[] {
  if (!v) return [];
  if (Array.isArray(v)) return v.map((x) => (typeof x === "string" ? x : JSON.stringify(x)));
  if (typeof v === "object") return Object.entries(v as Record<string, unknown>).map(([k, val]) => `${k}: ${JSON.stringify(val)}`);
  return [String(v)];
}

export function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

/** Capability status -> chip classes (LIVE green, built/in-dev amber, planned/not found grey). */
export function capabilityChipClass(status: string): string {
  if (status === "LIVE") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (status === "BUILT_NOT_RELEASED" || status === "IN_DEVELOPMENT") return "bg-amber-100 text-amber-800 border-amber-200";
  return "bg-muted text-muted-foreground border-border";
}
