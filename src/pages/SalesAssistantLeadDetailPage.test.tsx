import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import SalesAssistantLeadDetailPage from "./SalesAssistantLeadDetailPage";
import { salesAssistantApi } from "@/api/salesAssistant";
import type { LeadDetailResponse, SalesCall, SalesLead } from "@/types/salesAssistant";

vi.mock("@/api/salesAssistant", () => ({
  salesAssistantApi: {
    getLead: vi.fn(), getPersonas: vi.fn(), simulateCall: vi.fn(), verifyConsent: vi.fn(), markDoNotContact: vi.fn(),
    eraseLead: vi.fn(), addConsent: vi.fn(), withdrawConsent: vi.fn(), updateLead: vi.fn(),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const LEAD: SalesLead = {
  id: "lead-1", business_name: "Test Cafe", industry: "restaurant", city: "Cape Town", area: null, website: null,
  phone_masked: "***4567", has_email: false, contact_position: null, products_of_interest: ["POS"], source: "MANUAL",
  status: "NEW", interest_level: null, demo_requested: false, preferred_meeting_time: null, assigned_admin_user_id: null,
  next_action: null, next_action_at: null, follow_up_status: null, do_not_contact: false, do_not_contact_reason: null,
  call_attempts: 0, last_call_at: null, last_outcome: null, callback_at: null, is_synthetic: true,
  created_at: "2026-11-24T08:00:00+00:00", updated_at: "2026-11-24T08:00:00+00:00",
  phone: "+27821234567", email: null, contact_name: null, contact_provenance: null, notes: null, source_detail: null,
};

const DETAIL: LeadDetailResponse = {
  lead: LEAD,
  eligibility: { eligible: false, codes: ["NO_LAWFUL_BASIS", "OUTSIDE_CALLING_HOURS", "BRAND_NEW_CODE"], consent_id: null, next_window: "2026-11-25T07:00:00+00:00" },
  consents: [{
    id: "c1", lead_id: "lead-1", channel: "VOICE_CALL", basis: "EXPRESS_CONSENT", status: "GRANTED", evidence_type: "WEB_FORM",
    evidence_reference: "form-77", evidence_note: null, obtained_at: "2026-11-20T08:00:00+00:00", expires_at: null, verified_at: null,
    verified_by_admin_user_id: null, recorded_by_admin_user_id: null, withdrawn_at: null, withdrawn_reason: null, created_at: "2026-11-20T08:00:00+00:00",
  }],
  calls: [], appointments: [],
  messages: [
    { id: "m1", lead_id: "lead-1", appointment_id: null, channel: "EMAIL", purpose: "CONFIRMATION", status: "BLOCKED_NOT_AUTHORISED", block_reason: "Sending is not enabled", body: "Hello", created_at: null, sent: false },
    { id: "m2", lead_id: "lead-1", appointment_id: null, channel: "WHATSAPP", purpose: "REMINDER", status: "DRAFT", block_reason: null, body: "Reminder", created_at: null, sent: false },
  ],
};

const BLOCKED_CALL = {
  id: "call-1", lead_id: "lead-1", business_name: "Test Cafe", campaign_id: null, mode: "SIMULATION", provider: "SIMULATED",
  status: "BLOCKED", outcome: "BLOCKED_INELIGIBLE", answered_by: null, detected_product: null, blocked_codes: ["NO_LAWFUL_BASIS"],
  started_at: "2026-11-24T10:00:00+00:00", ended_at: null, duration_seconds: 0, billable_seconds: 0,
  cost: { total_cents: 0, basis: "ESTIMATED", profile: "p", telephony_micro_rand: 0, stt_micro_rand: 0, llm_micro_rand: 0, tts_micro_rand: 0 },
  ai_disclosed: false, recording_disclosed: false, summary: null, guard_violations: null, review_status: "NONE", review_reason: null,
  review_note: null, original_outcome: null, reviewed_at: null, transcript_purged_at: null, transcript_purge_after: null, transcript: null,
} as SalesCall;

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/sales-assistant/leads/lead-1"]}>
      <Routes>
        <Route path="/sales-assistant/leads/:id" element={<SalesAssistantLeadDetailPage />} />
        <Route path="/sales-assistant/leads" element={<p>leads list</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("SalesAssistantLeadDetailPage", () => {
  beforeEach(() => {
    Object.values(salesAssistantApi).forEach((f) => (f as ReturnType<typeof vi.fn>).mockReset());
    vi.mocked(salesAssistantApi.getLead).mockResolvedValue(DETAIL);
    vi.mocked(salesAssistantApi.getPersonas).mockResolvedValue({ personas: [{ key: "gatekeeper", label: "Gatekeeper", expect_outcome: null, product_hint: null }] });
  });

  it("lists each blocking code as a human-readable reason, and unknown codes raw", async () => {
    renderPage();
    const panel = await screen.findByTestId("sa-eligibility");
    const rows = within(panel).getAllByTestId("sa-eligibility-code");
    expect(rows.map((r) => r.getAttribute("data-code"))).toEqual(["NO_LAWFUL_BASIS", "OUTSIDE_CALLING_HOURS", "BRAND_NEW_CODE"]);
    expect(rows[0]).toHaveTextContent("no recorded consent or lawful basis");
    expect(rows[1]).toHaveTextContent("outside the permitted calling hours");
    expect(rows[2]).toHaveTextContent("BRAND_NEW_CODE");
    expect(screen.getByTestId("sa-next-window")).toHaveTextContent("2026-11-25 09:00");
  });

  it("shows consent as unverified and verifies it", async () => {
    vi.mocked(salesAssistantApi.verifyConsent).mockResolvedValue({} as never);
    renderPage();
    expect(await screen.findByTestId("sa-consent-unverified")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("sa-verify-consent"));
    await waitFor(() => expect(salesAssistantApi.verifyConsent).toHaveBeenCalledWith("c1"));
    await waitFor(() => expect(salesAssistantApi.getLead).toHaveBeenCalledTimes(2));
  });

  it("labels every prepared message 'Prepared — not sent' and explains a blocked one", async () => {
    renderPage();
    const rows = await screen.findAllByTestId("sa-message-row");
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(within(r).getByTestId("sa-message-label")).toHaveTextContent("Prepared — not sent");
    expect(within(rows[0]).getByTestId("sa-message-block-reason")).toHaveTextContent("Sending is not enabled");
    expect(within(rows[1]).queryByTestId("sa-message-block-reason")).not.toBeInTheDocument();
  });

  it("simulates a call and shows the block reasons when the call is BLOCKED", async () => {
    vi.mocked(salesAssistantApi.simulateCall).mockResolvedValue(BLOCKED_CALL);
    renderPage();
    fireEvent.click(await screen.findByTestId("sa-simulate-call"));
    const select = await screen.findByTestId("sa-persona-select");
    await waitFor(() => expect(within(select).getByRole("option", { name: "Gatekeeper" })).toBeInTheDocument());
    fireEvent.change(select, { target: { value: "gatekeeper" } });
    fireEvent.click(screen.getByTestId("sa-run-simulation"));
    await waitFor(() => expect(salesAssistantApi.simulateCall).toHaveBeenCalledWith("lead-1", { persona: "gatekeeper", calendar: "MOCK", calendar_fails: false }));
    expect(await screen.findByTestId("sa-call-outcome")).toHaveTextContent("Blocked ineligible");
    expect(screen.getByTestId("sa-call-blocked")).toBeInTheDocument();
    expect(within(screen.getByTestId("sa-call-blocked")).getByTestId("sa-blocked-code")).toHaveTextContent("no recorded consent");
  });

  it("shows the transcript when a call completes", async () => {
    vi.mocked(salesAssistantApi.simulateCall).mockResolvedValue({
      ...BLOCKED_CALL, status: "COMPLETED", outcome: "INTERESTED", blocked_codes: null, summary: "They were keen.",
      transcript: [
        { speaker: "MIA", text: "Hello, this is Mia, an AI assistant.", interrupted: true },
        { speaker: "PROSPECT", text: "Go on.", confidence: 0.93 },
      ],
    });
    renderPage();
    fireEvent.click(await screen.findByTestId("sa-simulate-call"));
    await waitFor(() => expect(screen.getByTestId("sa-run-simulation")).not.toBeDisabled());
    fireEvent.click(screen.getByTestId("sa-run-simulation"));
    const t = await screen.findByTestId("sa-transcript");
    expect(within(t).getAllByTestId("sa-transcript-turn")).toHaveLength(2);
    expect(within(t).getByTestId("sa-interrupted")).toBeInTheDocument();
    expect(t).toHaveTextContent("Confidence 93%");
    expect(screen.getByTestId("sa-call-outcome")).toHaveTextContent("Interested");
  });

  it("requires a confirm dialog before erasing, defaulting to keep-on-suppression", async () => {
    vi.mocked(salesAssistantApi.eraseLead).mockResolvedValue({ erased: true, suppression_kept: true });
    renderPage();
    fireEvent.click(await screen.findByTestId("sa-erase-lead"));
    expect(salesAssistantApi.eraseLead).not.toHaveBeenCalled();
    expect(screen.getByTestId("sa-erase-keep-suppression")).toBeChecked();
    fireEvent.click(screen.getByTestId("sa-erase-dialog-confirm"));
    await waitFor(() => expect(salesAssistantApi.eraseLead).toHaveBeenCalledWith("lead-1", true));
    expect(await screen.findByText("leads list")).toBeInTheDocument();
  });

  it("marks do not contact only after confirmation", async () => {
    vi.mocked(salesAssistantApi.markDoNotContact).mockResolvedValue(LEAD);
    renderPage();
    fireEvent.click(await screen.findByTestId("sa-mark-dnc"));
    expect(salesAssistantApi.markDoNotContact).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("sa-dnc-dialog-confirm"));
    await waitFor(() => expect(salesAssistantApi.markDoNotContact).toHaveBeenCalledWith("lead-1", { reason: "OPT_OUT_REQUEST", note: null }));
  });

  it("shows an error state with Retry when the lead cannot be loaded", async () => {
    vi.mocked(salesAssistantApi.getLead).mockReset().mockRejectedValueOnce(new Error("Lead not found")).mockResolvedValueOnce(DETAIL);
    renderPage();
    expect(await screen.findByTestId("sa-error")).toHaveTextContent("Lead not found");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByTestId("sa-eligibility")).toBeInTheDocument();
  });

  it("shows an eligible lead as eligible", async () => {
    vi.mocked(salesAssistantApi.getLead).mockResolvedValue({ ...DETAIL, eligibility: { eligible: true, codes: [], consent_id: "c1", next_window: null } });
    renderPage();
    expect(await screen.findByTestId("sa-eligible")).toBeInTheDocument();
    expect(screen.queryByTestId("sa-eligibility-code")).not.toBeInTheDocument();
  });
});
