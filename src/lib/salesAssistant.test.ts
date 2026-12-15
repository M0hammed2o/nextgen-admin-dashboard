import { describe, it, expect } from "vitest";
import {
  ELIGIBILITY_MESSAGES, appointmentStatusLabel, capabilityChipClass, eligibilityMessage, formatCentsPrecise, formatMicroRands,
  formatRate, formatSast, formatTotalCents, guardViolationList, humanise, isoToSastInput, sastInputToIso, todaySast, transcriptTurns,
} from "./salesAssistant";

// Every code compliance.py / service.py can emit (eligibility, campaign skip codes).
const SERVER_CODES = [
  "EMERGENCY_STOP", "CAMPAIGN_NOT_ACTIVE", "LIVE_MODE_NOT_AVAILABLE", "REAL_LEAD_IN_SIMULATION", "NO_PHONE", "DO_NOT_CONTACT",
  "NO_LAWFUL_BASIS", "CONSENT_UNVERIFIED", "OUTSIDE_CALLING_HOURS", "CALLBACK_NOT_DUE", "MAX_ATTEMPTS_REACHED",
  "TOO_SOON_SINCE_LAST_ATTEMPT", "NO_RETRY_AFTER_NO_ANSWER", "NO_RETRY_AFTER_VOICEMAIL", "CALL_IN_PROGRESS",
  "DAILY_CALL_CAP_REACHED", "MONTHLY_BUDGET_REACHED", "CAMPAIGN_BUDGET_REACHED", "CAMPAIGN_DAILY_CAP_REACHED",
  "CAMPAIGN_MAX_ATTEMPTS_REACHED", "SUPPRESSED", "SUPPRESSED_OTHER_CHANNEL", "LEAD_NOT_INTERESTED", "CONTACT_NOT_PERMITTED",
  "ALREADY_CUSTOMER", "DEMO_ALREADY_CONFIRMED", "NOT_FOUND", "ALREADY_IN_CAMPAIGN",
];

describe("eligibilityMessage", () => {
  it("maps every server code to a readable sentence (not the raw code)", () => {
    for (const c of SERVER_CODES) {
      const m = eligibilityMessage(c);
      expect(m, c).not.toBe(c);
      expect(m.length, c).toBeGreaterThan(10);
      expect(m, c).not.toMatch(/_/);
    }
  });
  it("has no stale keys beyond the server codes", () => {
    expect(Object.keys(ELIGIBILITY_MESSAGES).sort()).toEqual([...SERVER_CODES].sort());
  });
  it("shows an unknown code raw", () => {
    expect(eligibilityMessage("SOMETHING_NEW")).toBe("SOMETHING_NEW");
  });
});

describe("micro-rand and cents formatting", () => {
  it("formats micro-rand (1 rand = 1,000,000) to 4 decimals", () => {
    expect(formatMicroRands(0)).toBe("R 0.0000");
    expect(formatMicroRands(1_000_000)).toBe("R 1.0000");
    expect(formatMicroRands(12_345)).toBe("R 0.0123");
    expect(formatMicroRands(12_350)).toBe("R 0.0124");
    expect(formatMicroRands(1_234_567_890)).toBe("R 1 234.5679");
    expect(formatMicroRands(-2_500_000)).toBe("-R 2.5000");
  });
  it("does not render a negative zero", () => {
    expect(formatMicroRands(-10)).toBe("R 0.0000");
  });
  it("formats cents with the shared rand formatter", () => {
    expect(formatTotalCents(12345)).toBe("R 123.45");
    expect(formatTotalCents(null)).toBe("-");
    expect(formatTotalCents(0)).toBe("R 0.00");
  });
  it("keeps sub-cent per-unit costs visible", () => {
    expect(formatCentsPrecise(0.4)).toBe("R 0.0040");
    expect(formatCentsPrecise(250)).toBe("R 2.5000");
    expect(formatCentsPrecise(null)).toBe("-");
    expect(formatCentsPrecise(undefined)).toBe("-");
  });
  it("formats rates as percentages and a missing denominator as a dash", () => {
    expect(formatRate(0.5)).toBe("50%");
    expect(formatRate(0.1234)).toBe("12.3%");
    expect(formatRate(0)).toBe("0%");
    expect(formatRate(null)).toBe("-");
  });
});

describe("South African time", () => {
  it("renders UTC instants in Africa/Johannesburg (UTC+2)", () => {
    expect(formatSast("2026-11-24T10:30:00Z")).toBe("2026-11-24 12:30");
    expect(formatSast("2026-11-24T23:30:00Z")).toBe("2026-11-25 01:30");
    expect(formatSast(null)).toBe("-");
  });
  it("round-trips datetime-local input with an explicit +02:00 offset", () => {
    expect(sastInputToIso("2026-11-24T14:30")).toBe("2026-11-24T14:30:00+02:00");
    expect(new Date(sastInputToIso("2026-11-24T14:30")!).toISOString()).toBe("2026-11-24T12:30:00.000Z");
    expect(isoToSastInput("2026-11-24T12:30:00Z")).toBe("2026-11-24T14:30");
    expect(sastInputToIso("")).toBeNull();
  });
  it("derives today's SAST date across the UTC day boundary", () => {
    expect(todaySast(new Date("2026-11-24T23:30:00Z"))).toBe("2026-11-25");
  });
});

describe("misc helpers", () => {
  it("humanises and labels appointment statuses", () => {
    expect(humanise("DEMO_REQUESTED")).toBe("Demo requested");
    expect(humanise(null)).toBe("-");
    expect(appointmentStatusLabel("PENDING_REQUEST")).toBe("Requested — not confirmed");
    expect(appointmentStatusLabel("CONFIRMED")).toBe("Confirmed");
  });
  it("accepts a transcript as an array or {turns}", () => {
    expect(transcriptTurns([{ speaker: "MIA", text: "Hi" }])).toHaveLength(1);
    expect(transcriptTurns({ turns: [{ text: "x" }] })).toHaveLength(1);
    expect(transcriptTurns(null)).toEqual([]);
  });
  it("lists guard violations from arrays or objects", () => {
    expect(guardViolationList(["PRICE_QUOTE"])).toEqual(["PRICE_QUOTE"]);
    expect(guardViolationList(null)).toEqual([]);
    expect(guardViolationList({ a: 1 })).toEqual(["a: 1"]);
  });
  it("colours capability chips by status", () => {
    expect(capabilityChipClass("LIVE")).toContain("emerald");
    expect(capabilityChipClass("BUILT_NOT_RELEASED")).toContain("amber");
    expect(capabilityChipClass("IN_DEVELOPMENT")).toContain("amber");
    expect(capabilityChipClass("PLANNED")).toContain("muted");
    expect(capabilityChipClass("NOT_FOUND")).toContain("muted");
  });
});
