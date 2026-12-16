import { apiClient } from "./client";
import { SALES_BASE } from "./salesAssistant";
import type {
  AiUsageResponse, AudienceRow, ConsultationActionResult, ConsultationConfirmOptions, CampaignAddResult, CampaignPreview, CampaignRunOutcome, Consultation, EmailCampaign,
  EmailCampaignCreateBody, EmailCampaignDetail, MailOutbox, MailStatus, MailThread, MailThreadDetail, MiaAuditEvent,
  MiaControls, MiaControlsPatch, MiaCosts, MiaFailures, Performance, PerformancePeriod, Portfolio, ResearchAddResult,
  ResearchCompany, ResearchCompanyList, ResearchCompanyParams, ResearchRunResult, ResearchRunsResponse,
  RunCycleResult, SimulateInboundBody, ResearchUrlBody,
} from "@/types/mia";

// SUPER_ADMIN only. Same path doubling as the rest of Mia (SALES_BASE already carries it).
// Everything is SIMULATION unless the owner flips the documented backend flags; this client holds no secrets.
export const MIA_BASE = `${SALES_BASE}/mia`;
export const MAIL_BASE = `${SALES_BASE}/mail`;

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const miaApi = {
  // Controls
  getControls: () => apiClient.get<MiaControls>(`${MIA_BASE}/controls`),
  updateControls: (body: MiaControlsPatch) => apiClient.patch<MiaControls>(`${MIA_BASE}/controls`, body),
  pause: (reason?: string) => apiClient.post<MiaControls>(`${MIA_BASE}/pause`, reason ? { reason } : {}),
  resume: () => apiClient.post<MiaControls>(`${MIA_BASE}/resume`, {}),
  getPortfolio: () => apiClient.get<Portfolio>(`${MIA_BASE}/portfolio`),

  // Research
  listCompanies: (p: ResearchCompanyParams = {}) =>
    apiClient.get<ResearchCompanyList>(`${MIA_BASE}/research/companies${qs({ ...p })}`),
  getCompany: (id: string) => apiClient.get<ResearchCompany>(`${MIA_BASE}/research/companies/${id}`),
  addCompany: (body: ResearchUrlBody) => apiClient.post<ResearchAddResult>(`${MIA_BASE}/research/companies`, body),
  promoteCompany: (id: string) =>
    apiClient.post<{ lead_id: string; company: ResearchCompany }>(`${MIA_BASE}/research/companies/${id}/promote`, {}),
  rejectCompany: (id: string, reason: string) =>
    apiClient.post<ResearchCompany>(`${MIA_BASE}/research/companies/${id}/reject`, { reason }),
  listRuns: (limit = 30) => apiClient.get<ResearchRunsResponse>(`${MIA_BASE}/research/runs${qs({ limit })}`),
  runResearch: (body: { sector?: string; region?: string } = {}) =>
    apiClient.post<ResearchRunResult>(`${MIA_BASE}/research/run`, body),

  // E-mail campaigns (the start/pause/resume/cancel transitions live on the shared sales campaign route)
  listEmailCampaigns: () => apiClient.get<{ data: EmailCampaign[] }>(`${MIA_BASE}/campaigns`),
  createEmailCampaign: (body: EmailCampaignCreateBody) => apiClient.post<EmailCampaign>(`${MIA_BASE}/campaigns`, body),
  getEmailCampaign: (id: string) => apiClient.get<EmailCampaignDetail>(`${MIA_BASE}/campaigns/${id}`),
  getAudience: (id: string) => apiClient.get<{ data: AudienceRow[] }>(`${MIA_BASE}/campaigns/${id}/audience`),
  addCampaignLeads: (id: string, leadIds: string[]) =>
    apiClient.post<CampaignAddResult>(`${MIA_BASE}/campaigns/${id}/leads`, { lead_ids: leadIds }),
  previewCampaign: (id: string, leadId?: string) =>
    apiClient.get<CampaignPreview>(`${MIA_BASE}/campaigns/${id}/preview${qs({ lead_id: leadId })}`),
  // Live sending needs the owner's explicit authorisation of this campaign's exact copy; the backend refuses unless
  // MIA_CAMPAIGNS_LIVE and MIA_EMAIL_LIVE are on, and every e-mail still passes a final pre-send check.
  authoriseCampaignLive: (id: string) => apiClient.post<EmailCampaign>(`${MIA_BASE}/campaigns/${id}/authorise-live`, {}),
  revokeCampaignLive: (id: string) => apiClient.post<EmailCampaign>(`${MIA_BASE}/campaigns/${id}/revoke-live`, {}),
  runEmailCampaign: (id: string) => apiClient.post<CampaignRunOutcome>(`${MIA_BASE}/campaigns/${id}/run`, {}),
  campaignAction: (id: string, action: "start" | "pause" | "resume" | "cancel", reason?: string) =>
    apiClient.post<EmailCampaign>(`${SALES_BASE}/campaigns/${id}/${action}`, reason ? { reason } : {}),

  // Operations
  getAiUsage: (limit = 50) => apiClient.get<AiUsageResponse>(`${MIA_BASE}/ai/usage${qs({ limit })}`),
  getPerformance: (period: PerformancePeriod) => apiClient.get<Performance>(`${MIA_BASE}/performance${qs({ period })}`),
  getCosts: () => apiClient.get<MiaCosts>(`${MIA_BASE}/costs`),
  getFailures: (limit = 50) => apiClient.get<MiaFailures>(`${MIA_BASE}/failures${qs({ limit })}`),
  getAudit: (actionPrefix?: string, limit = 100) =>
    apiClient.get<{ data: MiaAuditEvent[] }>(`${MIA_BASE}/audit${qs({ limit, action_prefix: actionPrefix })}`),

  // Mail
  getMailStatus: () => apiClient.get<MailStatus>(`${MAIL_BASE}/status`),
  listThreads: (status?: string, limit = 100) =>
    apiClient.get<{ data: MailThread[] }>(`${MAIL_BASE}/threads${qs({ status, limit })}`),
  getThread: (id: string) => apiClient.get<MailThreadDetail>(`${MAIL_BASE}/threads/${id}`),
  listDrafts: () => apiClient.get<{ data: MailOutbox[] }>(`${MAIL_BASE}/drafts`),
  approveDraft: (id: string, opts: { body?: string; acknowledgeFlags?: boolean } = {}) =>
    apiClient.post<MailOutbox>(`${MAIL_BASE}/outbox/${id}/approve`, {
      ...(opts.body !== undefined ? { body: opts.body } : {}), acknowledge_flags: !!opts.acknowledgeFlags,
    }),
  cancelDraft: (id: string) => apiClient.post<MailOutbox>(`${MAIL_BASE}/outbox/${id}/cancel`, {}),
  setThreadStatus: (id: string, status: "OPEN" | "ESCALATED" | "CLOSED", reason?: string) =>
    apiClient.post<MailThread>(`${MAIL_BASE}/threads/${id}/status`, { status, ...(reason ? { reason } : {}) }),
  confirmUnsubscribe: (id: string) => apiClient.post<MailThread>(`${MAIL_BASE}/threads/${id}/confirm-unsubscribe`, {}),
  requeueOutbox: (id: string, checkedSentFolder: boolean) =>
    apiClient.post<MailOutbox>(`${MAIL_BASE}/outbox/${id}/requeue`, { checked_sent_folder: checkedSentFolder }),
  listConsultations: () => apiClient.get<{ data: Consultation[] }>(`${MAIL_BASE}/consultations`),
  // confirm/reschedule need start_at; both need the customer's agreement. Confirm also needs the own-calendar check
  // while no calendar is connected (the backend enforces all of this and returns CUSTOMER_CONFIRMATION_REQUIRED etc.).
  confirmConsultation: (id: string, startAtIso: string, note?: string, opts?: ConsultationConfirmOptions) =>
    apiClient.post<ConsultationActionResult>(`${MAIL_BASE}/consultations/${id}/confirm`, {
      start_at: startAtIso, ...(note ? { note } : {}),
      ...(opts ? { customer_confirmed: opts.customerConfirmed, own_calendar_checked: opts.ownCalendarChecked, meeting_format: opts.meetingFormat } : {}),
    }),
  rescheduleConsultation: (id: string, startAtIso: string, customerConfirmed: boolean, ownCalendarChecked = false) =>
    apiClient.post<ConsultationActionResult>(`${MAIL_BASE}/consultations/${id}/reschedule`, {
      start_at: startAtIso, customer_confirmed: customerConfirmed, own_calendar_checked: ownCalendarChecked,
    }),
  declineConsultation: (id: string) => apiClient.post<ConsultationActionResult>(`${MAIL_BASE}/consultations/${id}/decline`),
  cancelConsultation: (id: string, reason?: string) =>
    reason ? apiClient.post<ConsultationActionResult>(`${MAIL_BASE}/consultations/${id}/cancel`, { reason })
      : apiClient.post<ConsultationActionResult>(`${MAIL_BASE}/consultations/${id}/cancel`),
  simulateInbound: (body: SimulateInboundBody) =>
    apiClient.post<{ queued_uid: string; simulated: boolean }>(`${MAIL_BASE}/simulate-inbound`, body),
  runCycle: () => apiClient.post<RunCycleResult>(`${MAIL_BASE}/run-cycle`, {}),
  getDailySummary: () => apiClient.get<{ lines: string[] }>(`${MAIL_BASE}/daily-summary`),
};
