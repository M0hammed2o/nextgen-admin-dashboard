import { apiClient } from "./client";
import { ADMIN_API_BASE, TOKEN_KEY } from "@/lib/constants";
import type {
  AppointmentActionBody, AppointmentActionName, AppointmentCreateBody, AvailabilityResponse, CalendarBlock,
  CalendarBlockBody, CallListParams, CallListResponse, CampaignActionName, CampaignCreateBody,
  CampaignDetailResponse, CampaignLeadsResult, CampaignRunBody, CampaignRunResult, ConsentCreateBody,
  CostProfilesResponse, DashboardResponse, ImportResult, KnowledgeBaseResponse, LeadCreateBody,
  LeadDetailResponse, LeadListParams, LeadListResponse, LeadUpdateBody, Persona, ReviewBody, SalesAppointment,
  SalesAuditEvent, SalesCall, SalesCampaign, SalesConsent, SalesLead, SalesMessage, SalesSettings,
  SalesSuppression, SettingsUpdateBody, SimulateCallBody, SuppressionBody,
} from "@/types/salesAssistant";

// SUPER_ADMIN only. SIMULATION ONLY: nothing here dials a number or sends a message.
// The router declares prefix "/admin/sales-assistant" and the deployed admin API
// sets API_V1_PREFIX=/v1/admin (.env.admin.example), so the real path is
// /v1/admin/admin/sales-assistant, same doubling as every sibling module
// (aiEmails, organisations, adminUsers). The backend integration tests run with
// the default prefix "/v1" and so call /v1/admin/sales-assistant.
export const SALES_BASE = "/v1/admin/admin/sales-assistant";

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const salesAssistantApi = {
  // Reference data
  getKnowledgeBase: () => apiClient.get<KnowledgeBaseResponse>(`${SALES_BASE}/knowledge-base`),
  getPersonas: () => apiClient.get<{ personas: Persona[] }>(`${SALES_BASE}/personas`),
  getCostProfiles: () => apiClient.get<CostProfilesResponse>(`${SALES_BASE}/cost-profiles`),

  // Settings / emergency stop
  getSettings: () => apiClient.get<SalesSettings>(`${SALES_BASE}/settings`),
  updateSettings: (body: SettingsUpdateBody) => apiClient.patch<SalesSettings>(`${SALES_BASE}/settings`, body),
  setEmergencyStop: (active: boolean, reason?: string) =>
    apiClient.post<SalesSettings>(`${SALES_BASE}/emergency-stop`, active ? { active, reason } : { active }),

  // Dashboard
  getDashboard: (params: { product?: string; days?: number } = {}) =>
    apiClient.get<DashboardResponse>(`${SALES_BASE}/dashboard${qs(params)}`),

  // Leads
  listLeads: (params: LeadListParams = {}) =>
    apiClient.get<LeadListResponse>(`${SALES_BASE}/leads${qs({ ...params })}`),
  createLead: (body: LeadCreateBody) => apiClient.post<SalesLead>(`${SALES_BASE}/leads`, body),
  getLead: (id: string) => apiClient.get<LeadDetailResponse>(`${SALES_BASE}/leads/${id}`),
  updateLead: (id: string, body: LeadUpdateBody) => apiClient.patch<SalesLead>(`${SALES_BASE}/leads/${id}`, body),
  eraseLead: (id: string, keepSuppression: boolean) =>
    apiClient.request<{ erased: boolean; suppression_kept: boolean }>(
      `${SALES_BASE}/leads/${id}?keep_suppression=${keepSuppression}`, { method: "DELETE" }),
  markDoNotContact: (id: string, body: { reason?: string; note?: string | null } = {}) =>
    apiClient.post<SalesLead>(`${SALES_BASE}/leads/${id}/do-not-contact`, body),
  simulateCall: (id: string, body: SimulateCallBody) =>
    apiClient.post<SalesCall>(`${SALES_BASE}/leads/${id}/simulate-call`, body),

  // CSV import: multipart (apiClient always JSON-stringifies), so a bespoke fetch like aiEmailsApi.
  async importLeads(file: File, opts: { dryRun: boolean; synthetic: boolean }): Promise<ImportResult> {
    const token = localStorage.getItem(TOKEN_KEY);
    const form = new FormData();
    form.append("file", file);
    form.append("dry_run", String(opts.dryRun));
    form.append("synthetic", String(opts.synthetic));
    const res = await fetch(`${ADMIN_API_BASE}${SALES_BASE}/leads/import`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.error?.message || body?.detail || `Import failed: ${res.status}`);
    }
    return res.json();
  },

  // Consents
  addConsent: (leadId: string, body: ConsentCreateBody) =>
    apiClient.post<SalesConsent>(`${SALES_BASE}/leads/${leadId}/consents`, body),
  verifyConsent: (consentId: string) => apiClient.post<SalesConsent>(`${SALES_BASE}/consents/${consentId}/verify`),
  withdrawConsent: (consentId: string, reason: string) =>
    apiClient.post<SalesConsent>(`${SALES_BASE}/consents/${consentId}/withdraw`, { reason }),

  // Suppression / retention / audit / messages
  listSuppressions: (limit = 50) =>
    apiClient.get<{ total: number; data: SalesSuppression[] }>(`${SALES_BASE}/suppressions${qs({ limit })}`),
  addSuppression: (body: SuppressionBody) =>
    apiClient.post<{ suppressed: boolean; leads_updated: number }>(`${SALES_BASE}/suppressions`, body),
  purgeRetention: () =>
    apiClient.post<{ transcripts_purged: number; leads_erased: number }>(`${SALES_BASE}/retention/purge`, {}),
  getAudit: (limit = 100) => apiClient.get<{ data: SalesAuditEvent[] }>(`${SALES_BASE}/audit${qs({ limit })}`),
  listMessages: (leadId?: string) =>
    apiClient.get<{ data: SalesMessage[]; sending_available: boolean }>(`${SALES_BASE}/messages${qs({ lead_id: leadId })}`),

  // Campaigns
  listCampaigns: () => apiClient.get<{ data: SalesCampaign[] }>(`${SALES_BASE}/campaigns`),
  createCampaign: (body: CampaignCreateBody) => apiClient.post<SalesCampaign>(`${SALES_BASE}/campaigns`, body),
  getCampaign: (id: string) => apiClient.get<CampaignDetailResponse>(`${SALES_BASE}/campaigns/${id}`),
  addCampaignLeads: (id: string, leadIds: string[]) =>
    apiClient.post<CampaignLeadsResult>(`${SALES_BASE}/campaigns/${id}/leads`, { lead_ids: leadIds }),
  runCampaign: (id: string, body: CampaignRunBody = {}) =>
    apiClient.post<CampaignRunResult>(`${SALES_BASE}/campaigns/${id}/run`, body),
  // The server requires a JSON body (ReasonBody) even when there is no reason.
  campaignAction: (id: string, action: CampaignActionName, reason?: string) =>
    apiClient.post<SalesCampaign>(`${SALES_BASE}/campaigns/${id}/${action}`, reason ? { reason } : {}),

  // Calls / review
  listCalls: (params: CallListParams = {}) =>
    apiClient.get<CallListResponse>(`${SALES_BASE}/calls${qs({ ...params })}`),
  getCall: (id: string) => apiClient.get<SalesCall>(`${SALES_BASE}/calls/${id}`),
  flagCall: (id: string, reason: string) => apiClient.post<SalesCall>(`${SALES_BASE}/calls/${id}/flag`, { reason }),
  reviewCall: (id: string, body: ReviewBody) => apiClient.post<SalesCall>(`${SALES_BASE}/calls/${id}/review`, body),

  // Appointments / calendar
  listAppointments: (params: { status?: string; start?: string; end?: string } = {}) =>
    apiClient.get<{ data: SalesAppointment[] }>(`${SALES_BASE}/appointments${qs(params)}`),
  createAppointment: (body: AppointmentCreateBody) =>
    apiClient.post<SalesAppointment>(`${SALES_BASE}/appointments`, body),
  appointmentAction: (id: string, action: AppointmentActionName, body: AppointmentActionBody = {}) =>
    apiClient.post<SalesAppointment>(`${SALES_BASE}/appointments/${id}/${action}`, body),
  getAvailability: (day: string) => apiClient.get<AvailabilityResponse>(`${SALES_BASE}/availability${qs({ day })}`),
  listCalendarBlocks: () => apiClient.get<{ data: CalendarBlock[] }>(`${SALES_BASE}/calendar/blocks`),
  addCalendarBlock: (body: CalendarBlockBody) =>
    apiClient.post<{ id: string }>(`${SALES_BASE}/calendar/blocks`, body),
};
