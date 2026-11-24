import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SalesAssistantDashboardPage from "./SalesAssistantDashboardPage";
import { salesAssistantApi } from "@/api/salesAssistant";
import type { DashboardResponse } from "@/types/salesAssistant";

vi.mock("@/api/salesAssistant", () => ({
  salesAssistantApi: { getDashboard: vi.fn() },
}));

const DASH: DashboardResponse = {
  generated_at: "2026-11-24T10:00:00+00:00",
  filters: { product: null, since: null },
  cost_basis: "ESTIMATED",
  totals: { leads: 12, eligible_leads: 5, calls_attempted: 8, calls_blocked: 2, conversations: 6, interested: 3, demos_requested: 2, demos_confirmed: 1, flagged_for_review: 4 },
  rates: { connect_rate: 0.75, interest_rate: 0.5, demo_conversion: null },
  costs: { total_cents: 12345, per_call_cents: 0.4, per_interested_cents: 4115, per_confirmed_demo_cents: null },
  usage: { calls_today: 3, daily_call_cap: 20, month_cost_cents: 5000, monthly_budget_cap_cents: 100000, emergency_stop: false },
  by_product: { POS: { leads: 7, interested: 2, demos: 1 }, PROPERTY: { leads: 0, interested: 0, demos: 0 } },
  by_industry: { Restaurant: { leads: 7, interested: 2, demos: 1 } },
  outcomes: { INTERESTED: 2, NO_ANSWER: 3 },
  lead_statuses: { NEW: 4 },
  follow_up_queue: [{ lead_id: "lead-9", business_name: "Burger Barn", status: "REQUESTED_CALLBACK", next_action: "CALL_BACK", next_action_at: "2026-11-25T08:00:00+00:00" }],
};

function renderPage() {
  return render(<MemoryRouter><SalesAssistantDashboardPage /></MemoryRouter>);
}

describe("SalesAssistantDashboardPage", () => {
  beforeEach(() => vi.mocked(salesAssistantApi.getDashboard).mockReset());

  it("always shows the simulation badge and renders every KPI tile with its value", async () => {
    vi.mocked(salesAssistantApi.getDashboard).mockResolvedValue(DASH);
    renderPage();
    expect(screen.getByTestId("sa-sim-badge")).toHaveTextContent("SIMULATION MODE: no real calls or messages");
    await waitFor(() => expect(screen.getByTestId("sa-kpi-leads")).toBeInTheDocument());
    const expected: Record<string, string> = {
      leads: "12", eligible_leads: "5", calls_attempted: "8", conversations: "6", interested: "3",
      demos_requested: "2", demos_confirmed: "1", flagged_for_review: "4",
    };
    for (const [k, v] of Object.entries(expected)) {
      expect(within(screen.getByTestId(`sa-kpi-${k}`)).getByTestId(`sa-kpi-${k}-value`)).toHaveTextContent(v);
    }
  });

  it("shows rates, labelled estimated costs, and caps usage", async () => {
    vi.mocked(salesAssistantApi.getDashboard).mockResolvedValue(DASH);
    renderPage();
    await waitFor(() => expect(screen.getByTestId("sa-rates")).toBeInTheDocument());
    expect(screen.getByTestId("sa-rate-connect")).toHaveTextContent("75%");
    expect(screen.getByTestId("sa-rate-demo")).toHaveTextContent("-");
    expect(screen.getByTestId("sa-cost-label")).toHaveTextContent("Estimated (vendor list prices), simulation");
    expect(screen.getByTestId("sa-cost-total")).toHaveTextContent("R 123.45");
    expect(screen.getByTestId("sa-cost-per-call")).toHaveTextContent("R 0.0040");
    expect(screen.getByTestId("sa-usage-calls")).toHaveTextContent("3 / 20");
    expect(screen.getByTestId("sa-usage-budget")).toHaveTextContent("R 50.00 / R 1 000.00");
    expect(screen.queryByTestId("sa-emergency-banner")).not.toBeInTheDocument();
  });

  it("links the follow-up queue to the lead", async () => {
    vi.mocked(salesAssistantApi.getDashboard).mockResolvedValue(DASH);
    renderPage();
    const row = await screen.findByTestId("sa-follow-up-row");
    expect(within(row).getByRole("link", { name: "Burger Barn" })).toHaveAttribute("href", "/sales-assistant/leads/lead-9");
  });

  it("shows the emergency-stop banner when active", async () => {
    vi.mocked(salesAssistantApi.getDashboard).mockResolvedValue({ ...DASH, usage: { ...DASH.usage, emergency_stop: true } });
    renderPage();
    expect(await screen.findByTestId("sa-emergency-banner")).toHaveTextContent("EMERGENCY STOP is active");
  });

  it("re-queries with the product and day filters", async () => {
    vi.mocked(salesAssistantApi.getDashboard).mockResolvedValue(DASH);
    renderPage();
    await waitFor(() => expect(salesAssistantApi.getDashboard).toHaveBeenLastCalledWith({ product: undefined, days: 30 }));
    fireEvent.change(screen.getByTestId("sa-product-filter"), { target: { value: "FLEET" } });
    await waitFor(() => expect(salesAssistantApi.getDashboard).toHaveBeenLastCalledWith({ product: "FLEET", days: 30 }));
    fireEvent.change(screen.getByTestId("sa-days-filter"), { target: { value: "" } });
    await waitFor(() => expect(salesAssistantApi.getDashboard).toHaveBeenLastCalledWith({ product: "FLEET", days: undefined }));
  });

  it("shows empty states for a brand-new system", async () => {
    vi.mocked(salesAssistantApi.getDashboard).mockResolvedValue({
      ...DASH, by_industry: {}, outcomes: {}, follow_up_queue: [],
      totals: { ...DASH.totals, leads: 0 },
    });
    renderPage();
    await waitFor(() => expect(screen.getByText("No leads yet")).toBeInTheDocument());
    expect(screen.getByText("No calls in this range")).toBeInTheDocument();
    expect(screen.getByText("Nothing to follow up")).toBeInTheDocument();
  });

  it("shows a distinct error state with Retry", async () => {
    vi.mocked(salesAssistantApi.getDashboard).mockRejectedValueOnce(new Error("Not found"));
    renderPage();
    await waitFor(() => expect(screen.getByTestId("sa-error")).toHaveTextContent("Not found"));
    expect(screen.queryByTestId("sa-kpi-leads")).not.toBeInTheDocument();
    vi.mocked(salesAssistantApi.getDashboard).mockResolvedValueOnce(DASH);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByTestId("sa-kpi-leads")).toBeInTheDocument());
  });
});
