// Types for the Mia business-development dashboard (admin_api routes_mia_growth.py and routes_mia_mail.py).
// Shapes were read from the route handlers, not guessed. SIMULATION ONLY: nothing here sends a real message.

export const MIA_SECTORS = [
  "CONSTRUCTION", "AI_CAMERAS_SECURITY", "PROPERTY_MANAGEMENT", "INVENTORY", "RESTAURANT_RETAIL_POS",
  "FLEET_GOVERNANCE", "GYMS_PRIVATE_ESTABLISHMENTS", "CUSTOM_SOFTWARE_AI",
] as const;

export const MIA_REGIONS = [
  "KZN", "GAUTENG", "WESTERN_CAPE", "EASTERN_CAPE", "FREE_STATE", "LIMPOPO", "MPUMALANGA", "NORTH_WEST", "NORTHERN_CAPE",
] as const;

/** Categories Mia may ever answer alone. Everything else always goes to a person. */
export const ROUTINE_CATEGORIES = ["SALES_ENQUIRY", "CONSULTATION_REQUEST"] as const;

export interface MiaControls {
  paused: boolean;
  paused_reason: string | null;
  paused_at: string | null;
  auto_send_enabled: boolean;
  auto_send_categories: string[];
  auto_send_daily_cap: number;
  auto_send_min_confidence: number;
  research_enabled: boolean;
  research_monthly_requests: number;
  research_per_run: number;
  research_sectors: string[];
  research_regions: string[];
  ai_monthly_budget_cents: number;
  ai_calls_per_minute: number;
  campaign_daily_email_cap: number;
  routine_categories: string[];
  env_auto_send_ceiling: string[];
  effective_auto_send_categories: string[];
  sectors: string[];
  regions: string[];
}

export type MiaControlsPatch = Partial<Pick<MiaControls,
  "auto_send_enabled" | "auto_send_categories" | "auto_send_daily_cap" | "auto_send_min_confidence" |
  "research_enabled" | "research_monthly_requests" | "research_per_run" | "research_sectors" | "research_regions" |
  "ai_monthly_budget_cents" | "ai_calls_per_minute" | "campaign_daily_email_cap">>;

export interface PortfolioOffering {
  sector: string; campaign_ready: boolean; kb_product: string | null; headline: string; references: string[]; hold_reason: string | null;
}
export interface Portfolio {
  source: string; consultation: string; offerings: PortfolioOffering[];
  references: { client: string; project: string; statement: string; status: string; source: string }[];
}

// ── Research ──
export interface ResearchSource {
  id: string; url: string; type: string; fetched_at: string; http_status: number | null; verified: boolean; excerpt: string | null;
}
export interface ResearchContact {
  id: string; kind: string; role: string | null; is_personal: boolean; email: string | null; phone: string | null;
}
export interface ResearchCompany {
  id: string; name: string; sector: string; region: string; city: string | null; website: string | null;
  summary: string | null; signals: unknown; recommendations: unknown; confidence: number;
  status: string; outreach_eligibility: string | null; eligibility_note: string | null;
  lead_id: string | null; researched_at: string | null; last_verified_at: string | null; is_synthetic: boolean;
  sources: ResearchSource[]; contacts: ResearchContact[];
}
export interface ResearchCompanyList { data: ResearchCompany[]; total: number }
export interface ResearchCompanyParams {
  sector?: string; region?: string; status?: string; min_confidence?: number; limit?: number; offset?: number;
}
export interface ResearchUrlBody { name: string; url: string; sector: string; region: string; city?: string | null }
export interface ResearchAddResult { outcome: string; note: string | null; company: ResearchCompany | null }
export interface ResearchRun {
  id: string; started_at: string; status: string; trigger: string; provider: string | null; sector: string | null; region: string | null;
  requests_used: number; found: number; created: number; duplicates: number; rejected: number; errors: number; note: string | null;
}
export interface ResearchRunsResponse {
  data: ResearchRun[];
  discovery?: boolean;
  budget: { monthly_requests: number; used_this_month: number; per_run: number };
  live: boolean;
}
export interface ResearchRunResult { id: string; status: string; created: number; duplicates: number; requests_used: number; note: string | null }

// ── E-mail campaigns ──
export interface EmailCampaignReport {
  leads: Record<string, number>; emails: Record<string, number>;
  sent: number; replies: number; unsubscribes: number; bounces: number; reply_rate: number; simulated: boolean;
}
export interface EmailCampaign {
  id: string; name: string; channel: string; sector: string | null; mode: string; status: string;
  subject: string | null; intro: string | null; audience: Record<string, unknown> | null;
  max_follow_ups: number; follow_up_days: number; daily_send_cap: number; paused_reason: string | null; created_at: string | null;
  report?: EmailCampaignReport;
  live_authorised_by_admin_user_id?: string | null; live_authorised_at?: string | null; live_copy_sha256?: string | null;
}
export interface EmailCampaignCreateBody {
  name: string; sector: string; subject?: string | null; intro?: string | null; audience: Record<string, unknown>;
  max_follow_ups: number; follow_up_days: number; daily_send_cap: number; mode: "SIMULATION";
}
export interface EmailCampaignLead {
  lead_id: string; business_name: string | null; status: string; stage: number | null; next_send_at: string | null;
  replied_at: string | null; suspended_reason: string | null; thread_id: string | null; codes: string[] | null;
}
export interface EmailCampaignDetail { campaign: EmailCampaign; report: EmailCampaignReport; leads: EmailCampaignLead[] }
export interface AudienceRow { lead_id: string; business_name: string | null; city: string | null; is_synthetic: boolean; eligible: boolean; codes: string[] }
export interface CampaignPreview { campaign_id: string; lead: string; emails: { stage: number; subject: string; body: string; guard_flags: string[] }[] }
export interface CampaignAddResult { added: number; skipped: { lead_id: string; codes: string[] }[] }
export interface CampaignRunOutcome { queued: number; held_for_review: number; skipped: number; deferred: number; reason: string | null }

// ── Mail ──
export interface MailStatus { enabled: boolean; live: boolean; auto_send_categories: string; last_polled_at: string | null }
export interface MailThread {
  id: string; status: string; category: string | null; escalation_reason: string | null; lead_id: string | null; enquiry_id: string | null;
  last_message_at: string; subject: string | null; counterpart: string | null;
}
export interface MailMessage {
  id: string; direction: "IN" | "OUT" | string; received_at: string; classification: string | null; confidence: number | null;
  injection_flags: string[]; attachments: unknown[]; from: string | null; subject: string | null; body: string | null; untrusted: boolean;
}
export interface MailOutbox {
  id: string; kind: string; status: string; requires_approval: boolean; guard_flags: string[]; due_at: string | null; sent_at: string | null;
  bounce_detail: string | null; simulated: boolean; attempts: number; last_error: string | null;
  to: string | null; subject: string | null; body: string | null; thread_id?: string | null;
}
export interface MailThreadDetail { thread: MailThread; messages: MailMessage[]; outbox: MailOutbox[] }
export interface Consultation {
  id: string; thread_id: string; lead_id: string | null; status: string; proposed_slots: unknown[]; confirmed_start_at: string | null;
  appointment_id?: string | null;
}
export type MeetingFormat = "VIDEO" | "PHONE" | "IN_PERSON";
export interface ConsultationActionResult { id: string; status: string; appointment_id?: string | null; confirmed_start_at?: string | null }
export interface ConsultationConfirmOptions { customerConfirmed: boolean; ownCalendarChecked: boolean; meetingFormat: MeetingFormat }
export interface SimulateInboundBody { from_address: string; from_name: string; subject: string; body: string; in_reply_to?: string }
export interface RunCycleResult { live: boolean; [k: string]: unknown }

// ── Operations ──
export interface AiUsageSummary {
  month_start: string; calls: Record<string, number>; spent_cents: number; budget_cents: number; calls_per_minute_limit: number;
}
export interface AiUsageResponse {
  provider: string; configured: boolean; summary: AiUsageSummary;
  recent: { at: string; provider: string; model: string | null; purpose: string; outcome: string; input_tokens: number; output_tokens: number; cost_cents: number; latency_ms: number | null }[];
}
export type PerformancePeriod = "day" | "month";
export interface Performance {
  period: PerformancePeriod; since: string; researched_companies: number; promoted_to_leads: number; new_leads: number;
  inbound_conversations: number; replies_sent: number; campaign_emails_sent: number; campaign_replies: number;
  consultations_requested: number; consultations_confirmed: number; escalations_open: number; drafts_awaiting_review: number;
  follow_ups_due_7d: number;
}
export interface MiaCosts {
  month_start: string; ai: AiUsageSummary;
  research: { requests_used: number; monthly_budget: number; cost_cents: number; note: string };
  email: { cost_cents: number; note: string }; voice: { cost_cents: number; note: string }; estimate_disclaimer: string;
}
export interface MiaFailures {
  email: { id: string; kind: string; status: string; attempts: number; last_error: string | null; bounce_detail: string | null; updated_at: string }[];
  research: { id: string; status: string; errors: number; note: string | null; started_at: string }[];
  ai: { at: string; outcome: string; purpose: string; provider: string }[];
}
export interface MiaAuditEvent {
  id: string; at: string; action: string; target_type: string | null; target_id: string | null; actor_user_id: string | null; detail: unknown;
}
