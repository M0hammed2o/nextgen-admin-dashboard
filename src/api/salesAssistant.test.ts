import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { salesAssistantApi, SALES_BASE } from "./salesAssistant";
import { apiClient } from "./client";

vi.mock("./client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), request: vi.fn() },
}));

const B = SALES_BASE;

describe("salesAssistantApi paths and payloads", () => {
  beforeEach(() => Object.values(apiClient).forEach((f) => (f as ReturnType<typeof vi.fn>).mockReset().mockResolvedValue({})));

  it("uses the sibling-module path convention", () => {
    expect(B).toBe("/v1/admin/admin/sales-assistant");
  });

  it("reference data", async () => {
    await salesAssistantApi.getKnowledgeBase();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/knowledge-base`);
    await salesAssistantApi.getPersonas();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/personas`);
    await salesAssistantApi.getCostProfiles();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/cost-profiles`);
  });

  it("dashboard sends only the filters that are set", async () => {
    await salesAssistantApi.getDashboard();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/dashboard`);
    await salesAssistantApi.getDashboard({ product: "POS", days: 30 });
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/dashboard?product=POS&days=30`);
    await salesAssistantApi.getDashboard({ product: undefined, days: 7 });
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/dashboard?days=7`);
  });

  it("lead list filters, including an explicit synthetic=false", async () => {
    await salesAssistantApi.listLeads({ status: "NEW", product: "FLEET", q: "cafe", synthetic: false, limit: 50, offset: 0 });
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/leads?status=NEW&product=FLEET&q=cafe&synthetic=false&limit=50&offset=0`);
    await salesAssistantApi.listLeads();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/leads`);
  });

  it("lead CRUD, do-not-contact, erase and simulate", async () => {
    await salesAssistantApi.createLead({ business_name: "Acme", products_of_interest: ["POS"], is_synthetic: true });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/leads`, { business_name: "Acme", products_of_interest: ["POS"], is_synthetic: true });
    await salesAssistantApi.getLead("l1");
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/leads/l1`);
    await salesAssistantApi.updateLead("l1", { city: "Cape Town" });
    expect(apiClient.patch).toHaveBeenLastCalledWith(`${B}/leads/l1`, { city: "Cape Town" });
    await salesAssistantApi.markDoNotContact("l1", { reason: "OPT_OUT_REQUEST", note: null });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/leads/l1/do-not-contact`, { reason: "OPT_OUT_REQUEST", note: null });
    await salesAssistantApi.eraseLead("l1", true);
    expect(apiClient.request).toHaveBeenLastCalledWith(`${B}/leads/l1?keep_suppression=true`, { method: "DELETE" });
    await salesAssistantApi.eraseLead("l1", false);
    expect(apiClient.request).toHaveBeenLastCalledWith(`${B}/leads/l1?keep_suppression=false`, { method: "DELETE" });
    await salesAssistantApi.simulateCall("l1", { persona: "p", calendar: "MOCK", calendar_fails: false, simulated_at: "2026-11-24T10:00:00+02:00" });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/leads/l1/simulate-call`, {
      persona: "p", calendar: "MOCK", calendar_fails: false, simulated_at: "2026-11-24T10:00:00+02:00",
    });
  });

  it("consents", async () => {
    const body = { channel: "VOICE_CALL", basis: "EXPRESS_CONSENT", evidence_type: "WEB_FORM", evidence_reference: "form-1" };
    await salesAssistantApi.addConsent("l1", body);
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/leads/l1/consents`, body);
    await salesAssistantApi.verifyConsent("c1");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/consents/c1/verify`);
    await salesAssistantApi.withdrawConsent("c1", "asked");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/consents/c1/withdraw`, { reason: "asked" });
  });

  it("settings and emergency stop (reason only when activating)", async () => {
    await salesAssistantApi.getSettings();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/settings`);
    await salesAssistantApi.updateSettings({ daily_call_cap: 20 });
    expect(apiClient.patch).toHaveBeenLastCalledWith(`${B}/settings`, { daily_call_cap: 20 });
    await salesAssistantApi.setEmergencyStop(true, "bad call");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/emergency-stop`, { active: true, reason: "bad call" });
    await salesAssistantApi.setEmergencyStop(false);
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/emergency-stop`, { active: false });
  });

  it("suppressions, retention, audit", async () => {
    await salesAssistantApi.listSuppressions();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/suppressions?limit=50`);
    await salesAssistantApi.addSuppression({ phone: "0821234567", reason: "OPT_OUT_REQUEST" });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/suppressions`, { phone: "0821234567", reason: "OPT_OUT_REQUEST" });
    await salesAssistantApi.purgeRetention();
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/retention/purge`, {});
    await salesAssistantApi.getAudit();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/audit?limit=100`);
  });

  it("campaigns: actions always send a JSON body", async () => {
    await salesAssistantApi.listCampaigns();
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/campaigns`);
    const create = { name: "C", mode: "SIMULATION" as const, max_attempts_per_lead: 2, min_hours_between_attempts: 72, daily_call_cap: 50, budget_cap_cents: 50000 };
    await salesAssistantApi.createCampaign(create);
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/campaigns`, create);
    await salesAssistantApi.addCampaignLeads("k1", ["l1", "l2"]);
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/campaigns/k1/leads`, { lead_ids: ["l1", "l2"] });
    await salesAssistantApi.runCampaign("k1", { limit: 5, simulated_at: "2026-11-24T10:00:00+02:00" });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/campaigns/k1/run`, { limit: 5, simulated_at: "2026-11-24T10:00:00+02:00" });
    await salesAssistantApi.campaignAction("k1", "start");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/campaigns/k1/start`, {});
    await salesAssistantApi.campaignAction("k1", "cancel", "why");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/campaigns/k1/cancel`, { reason: "why" });
  });

  it("calls and review", async () => {
    await salesAssistantApi.listCalls({ outcome: "INTERESTED", review_status: "FLAGGED", limit: 50, offset: 50 });
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/calls?outcome=INTERESTED&review_status=FLAGGED&limit=50&offset=50`);
    await salesAssistantApi.getCall("x1");
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/calls/x1`);
    await salesAssistantApi.flagCall("x1", "odd");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/calls/x1/flag`, { reason: "odd" });
    await salesAssistantApi.reviewCall("x1", { decision: "CORRECT", corrected_outcome: "NOT_INTERESTED", note: "n" });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/calls/x1/review`, { decision: "CORRECT", corrected_outcome: "NOT_INTERESTED", note: "n" });
  });

  it("appointments, availability and calendar blocks", async () => {
    await salesAssistantApi.listAppointments({ status: "PENDING_REQUEST" });
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/appointments?status=PENDING_REQUEST`);
    await salesAssistantApi.appointmentAction("a1", "no_show");
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/appointments/a1/no_show`, {});
    await salesAssistantApi.appointmentAction("a1", "reschedule", { new_start_at: "2026-11-25T10:00:00+02:00", calendar: "MOCK" });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/appointments/a1/reschedule`, { new_start_at: "2026-11-25T10:00:00+02:00", calendar: "MOCK" });
    await salesAssistantApi.createAppointment({ lead_id: "l1", demo_type: "POS", start_at: "2026-11-25T10:00:00+02:00" });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/appointments`, { lead_id: "l1", demo_type: "POS", start_at: "2026-11-25T10:00:00+02:00" });
    await salesAssistantApi.getAvailability("2026-11-25");
    expect(apiClient.get).toHaveBeenLastCalledWith(`${B}/availability?day=2026-11-25`);
    await salesAssistantApi.addCalendarBlock({ start_at: "a", end_at: "b", label: "Lunch" });
    expect(apiClient.post).toHaveBeenLastCalledWith(`${B}/calendar/blocks`, { start_at: "a", end_at: "b", label: "Lunch" });
  });
});

describe("salesAssistantApi.importLeads (multipart)", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = realFetch; localStorage.clear(); });

  it("posts file, dry_run and synthetic as form fields with the bearer token and no JSON content type", async () => {
    localStorage.setItem("nextgen_admin_token", "tok");
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ dry_run: true }) });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const file = new File(["business_name\nAcme"], "leads.csv", { type: "text/csv" });
    await salesAssistantApi.importLeads(file, { dryRun: true, synthetic: false });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url).endsWith(`${B}/leads/import`)).toBe(true);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ Authorization: "Bearer tok" });
    const form = init.body as FormData;
    expect((form.get("file") as File).name).toBe("leads.csv");
    expect(form.get("dry_run")).toBe("true");
    expect(form.get("synthetic")).toBe("false");
  });

  it("surfaces the server's error message", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 422, json: async () => ({ error: { message: "CSV needs a business name column" } }) }) as unknown as typeof fetch;
    await expect(salesAssistantApi.importLeads(new File(["x"], "a.csv"), { dryRun: false, synthetic: true }))
      .rejects.toThrow("CSV needs a business name column");
  });
});
