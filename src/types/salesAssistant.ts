// Types for NextGen's internal AI sales assistant ("Mia"). Source of truth:
// admin_api/app/api/v1/routes_sales_assistant.py (the *_out serialisers) and
// admin_api/app/schemas/sales_assistant.py (request bodies, extra="forbid").
// SIMULATION ONLY: nothing here dials a number or sends a message.

export const PRODUCT_KEYS = ["POS", "PROPERTY", "CONSTRUCTION", "FLEET", "INVENTORY"] as const;
export type ProductKey = (typeof PRODUCT_KEYS)[number];

export const PRODUCT_LABELS: Record<string, string> = {
  POS: "Restaurant POS",
  PROPERTY: "Property (Proplyst)",
  CONSTRUCTION: "Construction",
  FLEET: "Fleet",
  INVENTORY: "Inventory",
};

export const LEAD_STATUSES = [
  "NEW", "CONTACT_PERMITTED", "CONTACT_NOT_PERMITTED", "ATTEMPTED", "NO_ANSWER", "VOICEMAIL",
  "REQUESTED_CALLBACK", "INTERESTED", "DEMO_REQUESTED", "DEMO_CONFIRMED", "NOT_INTERESTED", "CUSTOMER",
  "DO_NOT_CONTACT",
] as const;

export const INTEREST_LEVELS = ["UNKNOWN", "NONE", "LOW", "MEDIUM", "HIGH"] as const;
export const CONSENT_CHANNELS = ["VOICE_CALL", "WHATSAPP", "EMAIL", "SMS"] as const;
export const CONSENT_BASES = ["EXPRESS_CONSENT", "EXISTING_CUSTOMER"] as const;
export const CONSENT_EVIDENCE_TYPES = [
  "WEB_FORM", "EMAIL", "SIGNED_FORM", "RECORDED_CALL", "WHATSAPP_MESSAGE", "CUSTOMER_CONTRACT", "OTHER",
] as const;
export const SUPPRESSION_REASONS = [
  "OPT_OUT_ON_CALL", "OPT_OUT_REQUEST", "WRONG_NUMBER", "COMPLAINT", "MANUAL", "ERASURE_REQUEST",
] as const;
export const CALL_OUTCOMES = [
  "DEMO_CONFIRMED", "DEMO_REQUESTED", "INTERESTED", "CALLBACK_REQUESTED", "HANDOVER_REQUESTED", "NOT_INTERESTED",
  "OPTED_OUT", "WRONG_NUMBER", "GATEKEEPER_NO_ACCESS", "NO_ANSWER", "BUSY", "VOICEMAIL", "DISCONNECTED", "UNCLEAR",
  "PROVIDER_ERROR", "BLOCKED_INELIGIBLE", "BLOCKED_CAP", "BLOCKED_STOPPED",
] as const;
/** Outcomes a reviewer may correct a call to: conversation outcomes only (the server rejects the blocked and provider-error ones). */
export const CORRECTABLE_OUTCOMES = CALL_OUTCOMES.filter(
  (o) => !o.startsWith("BLOCKED_") && o !== "PROVIDER_ERROR",
);
export const REVIEW_STATUSES = ["NONE", "FLAGGED", "UPHELD", "CORRECTED"] as const;
export const APPOINTMENT_STATUSES = ["PENDING_REQUEST", "CONFIRMED", "CANCELLED", "RESCHEDULED", "COMPLETED", "NO_SHOW"] as const;
export const MEETING_FORMATS = ["VIDEO", "PHONE", "IN_PERSON"] as const;
export const CONTACT_METHODS = ["EMAIL", "WHATSAPP", "PHONE"] as const;

export type CalendarName = "MOCK" | "NONE" | "GOOGLE" | "MICROSOFT";

// ── Entities ────────────────────────────────────────────────────────────────

export interface SalesLead {
  id: string;
  business_name: string;
  industry: string | null;
  city: string | null;
  area: string | null;
  website: string | null;
  phone_masked: string | null;
  has_email: boolean;
  contact_position: string | null;
  products_of_interest: string[];
  source: string;
  status: string;
  interest_level: string | null;
  demo_requested: boolean;
  preferred_meeting_time: string | null;
  assigned_admin_user_id: string | null;
  next_action: string | null;
  next_action_at: string | null;
  follow_up_status: string | null;
  do_not_contact: boolean;
  do_not_contact_reason: string | null;
  call_attempts: number;
  last_call_at: string | null;
  last_outcome: string | null;
  callback_at: string | null;
  is_synthetic: boolean;
  created_at: string | null;
  updated_at: string | null;
  // Present only on the full serialiser (detail / create / patch).
  phone?: string | null;
  email?: string | null;
  contact_name?: string | null;
  contact_provenance?: string | null;
  notes?: string | null;
  source_detail?: string | null;
}

export interface LeadListParams {
  status?: string;
  product?: string;
  q?: string;
  synthetic?: boolean;
  do_not_contact?: boolean;
  limit?: number;
  offset?: number;
}

export interface LeadListResponse {
  data: SalesLead[];
  total: number;
  limit: number;
  offset: number;
}

export interface Eligibility {
  eligible: boolean;
  codes: string[];
  consent_id: string | null;
  next_window: string | null;
}

export interface SalesConsent {
  id: string;
  lead_id: string;
  channel: string;
  basis: string;
  status: string;
  evidence_type: string;
  evidence_reference: string;
  evidence_note: string | null;
  obtained_at: string | null;
  expires_at: string | null;
  verified_at: string | null;
  verified_by_admin_user_id: string | null;
  recorded_by_admin_user_id: string | null;
  withdrawn_at: string | null;
  withdrawn_reason: string | null;
  created_at: string | null;
}

export interface TranscriptTurn {
  speaker?: string;
  role?: string;
  text?: string;
  interrupted?: boolean;
  confidence?: number | null;
  [k: string]: unknown;
}

export interface CallCost {
  total_cents: number;
  basis: string | null;
  profile: string | null;
  telephony_micro_rand: number;
  stt_micro_rand: number;
  llm_micro_rand: number;
  tts_micro_rand: number;
}

export interface SalesCall {
  id: string;
  lead_id: string;
  business_name: string | null;
  campaign_id: string | null;
  mode: string;
  provider: string;
  status: string;
  outcome: string | null;
  answered_by: string | null;
  detected_product: string | null;
  blocked_codes: string[] | null;
  started_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  billable_seconds: number | null;
  cost: CallCost;
  ai_disclosed: boolean | null;
  recording_disclosed: boolean | null;
  summary: string | null;
  guard_violations: unknown[] | Record<string, unknown> | null;
  review_status: string;
  review_reason: string | null;
  review_note: string | null;
  original_outcome: string | null;
  reviewed_at: string | null;
  transcript_purged_at: string | null;
  transcript_purge_after: string | null;
  // Detail / simulate only.
  transcript?: TranscriptTurn[] | { turns?: TranscriptTurn[] } | null;
  usage?: Record<string, unknown> | null;
}

export interface SalesAppointment {
  id: string;
  lead_id: string;
  business_name: string | null;
  call_id: string | null;
  demo_type: string;
  start_at: string | null;
  end_at: string | null;
  timezone: string | null;
  meeting_format: string | null;
  contact_method: string | null;
  assigned_admin_user_id: string | null;
  status: string;
  calendar_provider: string | null;
  calendar_event_id: string | null;
  status_reason: string | null;
  rescheduled_from_id: string | null;
  reminder_at: string | null;
  notes: string | null;
  created_at: string | null;
}

export interface SalesMessage {
  id: string;
  lead_id: string;
  appointment_id: string | null;
  channel: string;
  purpose: string;
  status: string;
  block_reason: string | null;
  body: string | null;
  created_at: string | null;
  sent: boolean;
}

export interface LeadDetailResponse {
  lead: SalesLead;
  eligibility: Eligibility;
  consents: SalesConsent[];
  calls: SalesCall[];
  appointments: SalesAppointment[];
  messages: SalesMessage[];
}

export interface SalesCampaign {
  id: string;
  name: string;
  product_focus: string | null;
  mode: string;
  status: string;
  max_attempts_per_lead: number;
  min_hours_between_attempts: number;
  daily_call_cap: number;
  budget_cap_cents: number;
  spent_cents: number;
  paused_reason: string | null;
  created_at: string | null;
  lead_counts: Record<string, number>;
  /** "EMAIL" for Mia e-mail campaigns (managed under /sales-assistant/mia/email-campaigns); absent or other for call campaigns. */
  channel?: string | null;
}

export interface CampaignLeadRow {
  lead_id: string;
  business_name: string | null;
  status: string;
  attempts: number;
  last_attempt_at: string | null;
  last_eligibility_codes: string[] | null;
}

export interface CampaignDetailResponse {
  campaign: SalesCampaign;
  leads: CampaignLeadRow[];
  calls: SalesCall[];
}

export interface CampaignLeadsResult {
  added: number;
  skipped: { lead_id: string; codes: string[] }[];
}

export interface CampaignRunResult {
  processed: number;
  called: number;
  blocked: number;
  skipped: number;
  calls: { lead_id: string; call_id: string; status: string; outcome: string | null; codes: string[] | null }[];
  campaign: SalesCampaign;
}

export interface CallListResponse {
  data: SalesCall[];
  total: number;
}

export interface CallListParams {
  lead_id?: string;
  campaign_id?: string;
  review_status?: string;
  outcome?: string;
  limit?: number;
  offset?: number;
}

export interface CalendarWindow {
  weekday: [string, string] | null;
  saturday: [string, string] | null;
  sunday: [string, string] | null;
}

export interface FollowUpRules {
  max_attempts_total: number;
  min_hours_between_attempts: number;
  retry_no_answer: boolean;
  retry_voicemail: boolean;
  callback_grace_minutes: number;
}

export interface SalesSettings {
  emergency_stop: boolean;
  emergency_stop_at: string | null;
  emergency_stop_reason: string | null;
  calling_window: CalendarWindow;
  legal_window: Record<string, [string, string] | null>;
  public_holidays: string[];
  daily_call_cap: number;
  monthly_budget_cap_cents: number;
  max_call_seconds: number;
  transcript_retention_days: number;
  unconsented_lead_retention_days: number;
  recording_enabled: boolean;
  leave_voicemail: boolean;
  follow_up_rules: FollowUpRules;
  cost_profile: string;
  mode: string;
  live_calling_available: boolean;
  calendars: Record<string, boolean>;
  messaging_send_available: boolean;
}

export interface SalesSuppression {
  id: string;
  reason: string;
  note: string | null;
  has_phone: boolean;
  has_email: boolean;
  created_at: string | null;
  source_call_id: string | null;
}

export interface SalesAuditEvent {
  id: string;
  action: string;
  actor_user_id: string | null;
  target_type: string | null;
  target_id: string | null;
  detail: unknown;
  created_at: string | null;
}

export interface Persona {
  key: string;
  label: string;
  expect_outcome: string | null;
  product_hint: string | null;
}

export interface CostProfile {
  key: string;
  [k: string]: unknown;
}

export interface CostProfilesResponse {
  usd_to_zar: number;
  profiles: CostProfile[];
  basis: string;
}

export interface Capability {
  key: string;
  label: string;
  status: string;
  say: string;
  caveat: string;
}

export interface KnowledgeProduct {
  key: string;
  name: string;
  one_liner: string;
  stage: string;
  brand_note: string;
  approved_price: string | null;
  pricing_note: string;
  limitations: string[];
  discovery_questions: string[];
  capabilities: Capability[];
}

export interface KnowledgeBaseResponse {
  version: string;
  products: KnowledgeProduct[];
}

export interface DashboardResponse {
  generated_at: string;
  filters: { product: string | null; since: string | null };
  cost_basis: string;
  totals: {
    leads: number;
    eligible_leads: number;
    calls_attempted: number;
    calls_blocked: number;
    conversations: number;
    interested: number;
    demos_requested: number;
    demos_confirmed: number;
    flagged_for_review: number;
  };
  rates: { connect_rate: number | null; interest_rate: number | null; demo_conversion: number | null };
  costs: {
    total_cents: number;
    per_call_cents: number | null;
    per_interested_cents: number | null;
    per_confirmed_demo_cents: number | null;
  };
  usage: {
    calls_today: number;
    daily_call_cap: number;
    month_cost_cents: number;
    monthly_budget_cap_cents: number;
    emergency_stop: boolean;
  };
  by_product: Record<string, { leads: number; interested: number; demos: number }>;
  by_industry: Record<string, { leads: number; interested: number; demos: number }>;
  outcomes: Record<string, number>;
  lead_statuses: Record<string, number>;
  follow_up_queue: {
    lead_id: string;
    business_name: string;
    status: string;
    next_action: string | null;
    next_action_at: string | null;
  }[];
}

export interface ImportRow {
  row: number;
  business_name: string;
  status: "VALID" | "DUPLICATE" | "REJECTED";
  reason: string | null;
}

export interface ImportResult {
  dry_run: boolean;
  mapping: Record<string, string>;
  total: number;
  created: number;
  valid: number;
  duplicates: number;
  rejected: number;
  rows: ImportRow[];
  note: string;
}

export interface CalendarBlock {
  id: string;
  start_at: string | null;
  end_at: string | null;
  label: string | null;
  admin_user_id: string | null;
}

export interface AvailabilitySlot {
  start_at: string;
  available: boolean;
  reason: string | null;
}

export interface AvailabilityResponse {
  day: string;
  rep: string;
  calendar: string;
  slots: AvailabilitySlot[];
}

// ── Request bodies (extra fields are rejected with 422) ─────────────────────

export interface LeadCreateBody {
  business_name: string;
  industry?: string | null;
  city?: string | null;
  area?: string | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  contact_name?: string | null;
  contact_position?: string | null;
  contact_provenance?: string | null;
  products_of_interest?: string[];
  source?: string;
  source_detail?: string | null;
  notes?: string | null;
  is_synthetic?: boolean;
}

export type LeadUpdateBody = Partial<{
  business_name: string;
  industry: string | null;
  city: string | null;
  area: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  contact_name: string | null;
  contact_position: string | null;
  contact_provenance: string | null;
  products_of_interest: string[];
  interest_level: string | null;
  preferred_meeting_time: string | null;
  next_action: string | null;
  next_action_at: string | null;
  follow_up_status: string | null;
  status: string;
  notes: string | null;
  source_detail: string | null;
}>;

export interface ConsentCreateBody {
  channel: string;
  basis: string;
  evidence_type: string;
  evidence_reference: string;
  evidence_note?: string | null;
  obtained_at?: string | null;
  expires_at?: string | null;
}

export interface SimulateCallBody {
  persona?: string | null;
  calendar?: string;
  calendar_fails?: boolean;
  simulated_at?: string | null;
}

export interface SettingsUpdateBody {
  calling_window?: Partial<CalendarWindow>;
  public_holidays?: string[];
  daily_call_cap?: number;
  monthly_budget_cap_cents?: number;
  max_call_seconds?: number;
  transcript_retention_days?: number;
  unconsented_lead_retention_days?: number;
  leave_voicemail?: boolean;
  follow_up_rules?: Partial<FollowUpRules>;
  cost_profile?: string;
}

export interface CampaignCreateBody {
  name: string;
  product_focus?: string | null;
  mode?: "SIMULATION";
  max_attempts_per_lead: number;
  min_hours_between_attempts: number;
  daily_call_cap: number;
  budget_cap_cents: number;
}

export interface CampaignRunBody {
  limit?: number;
  simulated_at?: string | null;
}

export interface ReviewBody {
  decision: "UPHOLD" | "CORRECT";
  corrected_outcome?: string | null;
  note?: string | null;
}

export interface AppointmentCreateBody {
  lead_id: string;
  demo_type: string;
  start_at: string;
  duration_minutes?: number;
  meeting_format?: string;
  contact_method?: string | null;
  calendar?: string;
  notes?: string | null;
}

export type AppointmentActionName = "confirm" | "reschedule" | "cancel" | "complete" | "no_show";
export type CampaignActionName = "start" | "pause" | "resume" | "complete" | "cancel";

export interface AppointmentActionBody {
  new_start_at?: string | null;
  reason?: string | null;
  calendar?: string;
  calendar_fails?: boolean;
}

export interface CalendarBlockBody {
  start_at: string;
  end_at: string;
  label?: string | null;
}

export interface SuppressionBody {
  phone?: string | null;
  email?: string | null;
  reason: string;
  note?: string | null;
}
