import { describe, it, expect, vi, beforeEach } from "vitest";
import { miaApi, MIA_BASE, MAIL_BASE } from "./mia";
import { SALES_BASE } from "./salesAssistant";
import { apiClient } from "./client";

vi.mock("./client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), request: vi.fn() },
}));

describe("miaApi paths and payloads", () => {
  beforeEach(() => Object.values(apiClient).forEach((f) => (f as ReturnType<typeof vi.fn>).mockReset().mockResolvedValue({})));

  it("builds on the shared sales-assistant base", () => {
    expect(MIA_BASE).toBe(`${SALES_BASE}/mia`);
    expect(MAIL_BASE).toBe(`${SALES_BASE}/mail`);
  });

  it("controls: get, patch, pause with and without a reason, resume", async () => {
    await miaApi.getControls();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${MIA_BASE}/controls`);
    await miaApi.updateControls({ auto_send_enabled: true, auto_send_categories: ["SALES_ENQUIRY"] });
    expect(apiClient.patch).toHaveBeenLastCalledWith(`${MIA_BASE}/controls`, { auto_send_enabled: true, auto_send_categories: ["SALES_ENQUIRY"] });
    await miaApi.pause("holiday");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MIA_BASE}/pause`, { reason: "holiday" });
    await miaApi.pause();
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MIA_BASE}/pause`, {});
    await miaApi.resume();
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MIA_BASE}/resume`, {});
  });

  it("research: only set filters are sent", async () => {
    await miaApi.listCompanies({ sector: "CONSTRUCTION", region: "", min_confidence: 0, limit: 100 });
    expect(apiClient.get).toHaveBeenLastCalledWith(`${MIA_BASE}/research/companies?sector=CONSTRUCTION&min_confidence=0&limit=100`);
    await miaApi.rejectCompany("c1", "not relevant");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MIA_BASE}/research/companies/c1/reject`, { reason: "not relevant" });
    await miaApi.promoteCompany("c1");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MIA_BASE}/research/companies/c1/promote`, {});
  });

  it("e-mail campaigns: create is always SIMULATION-shaped, transitions use the shared campaign route", async () => {
    await miaApi.addCampaignLeads("k1", ["a", "b"]);
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MIA_BASE}/campaigns/k1/leads`, { lead_ids: ["a", "b"] });
    await miaApi.previewCampaign("k1");
    expect(apiClient.get).toHaveBeenLastCalledWith(`${MIA_BASE}/campaigns/k1/preview`);
    await miaApi.previewCampaign("k1", "l9");
    expect(apiClient.get).toHaveBeenLastCalledWith(`${MIA_BASE}/campaigns/k1/preview?lead_id=l9`);
    await miaApi.campaignAction("k1", "start");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${SALES_BASE}/campaigns/k1/start`, {});
    await miaApi.campaignAction("k1", "cancel", "wrong list");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${SALES_BASE}/campaigns/k1/cancel`, { reason: "wrong list" });
  });

  it("drafts: approve sends the edited text only when given, and always the acknowledgement flag", async () => {
    await miaApi.approveDraft("o1");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/outbox/o1/approve`, { acknowledge_flags: false });
    await miaApi.approveDraft("o1", { body: "New text that is long enough.", acknowledgeFlags: true });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/outbox/o1/approve`, { body: "New text that is long enough.", acknowledge_flags: true });
    await miaApi.cancelDraft("o1");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/outbox/o1/cancel`, {});
  });

  it("threads and consultations", async () => {
    await miaApi.listThreads("ESCALATED", 50);
    expect(apiClient.get).toHaveBeenLastCalledWith(`${MAIL_BASE}/threads?status=ESCALATED&limit=50`);
    await miaApi.setThreadStatus("t1", "ESCALATED", "pricing question");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/threads/t1/status`, { status: "ESCALATED", reason: "pricing question" });
    await miaApi.confirmConsultation("x1", "2026-12-20T10:00:00+02:00", "video");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/consultations/x1/confirm`, { start_at: "2026-12-20T10:00:00+02:00", note: "video" });
    await miaApi.declineConsultation("x1");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/consultations/x1/decline`);
  });

  it("confirm-unsubscribe and requeue hit the right endpoints", async () => {
    await miaApi.confirmUnsubscribe("t9");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/threads/t9/confirm-unsubscribe`, {});
    await miaApi.requeueOutbox("o9", true);
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/outbox/o9/requeue`, { checked_sent_folder: true });
    await miaApi.requeueOutbox("o9", false);
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/outbox/o9/requeue`, { checked_sent_folder: false });
  });

  it("consultations: confirm/reschedule/cancel send the new flags, format and reason", async () => {
    await miaApi.confirmConsultation("x1", "2026-12-20T10:00:00+02:00", undefined, { customerConfirmed: true, ownCalendarChecked: true, meetingFormat: "IN_PERSON" });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/consultations/x1/confirm`, {
      start_at: "2026-12-20T10:00:00+02:00", customer_confirmed: true, own_calendar_checked: true, meeting_format: "IN_PERSON",
    });
    await miaApi.rescheduleConsultation("x1", "2026-12-21T09:00:00+02:00", true, true);
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/consultations/x1/reschedule`, { start_at: "2026-12-21T09:00:00+02:00", customer_confirmed: true, own_calendar_checked: true });
    await miaApi.cancelConsultation("x1", "customer unwell");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/consultations/x1/cancel`, { reason: "customer unwell" });
    await miaApi.cancelConsultation("x1");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MAIL_BASE}/consultations/x1/cancel`);
  });

  it("campaign live authorisation uses the mia campaign routes", async () => {
    await miaApi.authoriseCampaignLive("k1");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MIA_BASE}/campaigns/k1/authorise-live`, {});
    await miaApi.revokeCampaignLive("k1");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${MIA_BASE}/campaigns/k1/revoke-live`, {});
  });

  it("performance period and audit prefix are query params", async () => {
    await miaApi.getPerformance("month");
    expect(apiClient.get).toHaveBeenLastCalledWith(`${MIA_BASE}/performance?period=month`);
    await miaApi.getAudit("mail.", 50);
    expect(apiClient.get).toHaveBeenLastCalledWith(`${MIA_BASE}/audit?limit=50&action_prefix=mail.`);
    await miaApi.getAudit();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${MIA_BASE}/audit?limit=100`);
  });
});
