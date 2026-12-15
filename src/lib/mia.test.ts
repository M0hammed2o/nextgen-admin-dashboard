import { describe, it, expect } from "vitest";
import {
  autonomySummary, buildControlsPatch, confidenceTone, emailCodeMessage, eligibilityLabel, guardFlagLabel, isUntrusted, safeHref, toLines,
} from "./mia";
import type { MiaControls } from "@/types/mia";

const C = {
  paused: false, auto_send_enabled: true, effective_auto_send_categories: ["SALES_ENQUIRY"], env_auto_send_ceiling: ["SALES_ENQUIRY"],
  routine_categories: ["SALES_ENQUIRY", "CONSULTATION_REQUEST"],
} as unknown as MiaControls;

describe("mia helpers", () => {
  it("only http(s) links are clickable", () => {
    expect(safeHref("https://example.co.za/a")).toBe("https://example.co.za/a");
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("not a url")).toBeNull();
    expect(safeHref(null)).toBeNull();
  });

  it("flattens signals in any shape", () => {
    expect(toLines(null)).toEqual([]);
    expect(toLines("one")).toEqual(["one"]);
    expect(toLines(["a", "b"])).toEqual(["a", "b"]);
    expect(toLines({ has_website: true })).toEqual(["Has website: true"]);
  });

  it("labels guard flags and falls back for unknown ones", () => {
    expect(guardFlagLabel("PRICE_NOT_APPROVED")).toMatch(/price/i);
    expect(guardFlagLabel("SOME_NEW_FLAG")).toBe("Some new flag");
  });

  it("only inbound mail is untrusted", () => {
    expect(isUntrusted("IN")).toBe(true);
    expect(isUntrusted("OUT")).toBe(false);
  });

  it("explains autonomy in plain words for each state", () => {
    expect(autonomySummary({ ...C, paused: true })).toMatch(/paused/);
    expect(autonomySummary({ ...C, auto_send_enabled: false })).toMatch(/switched off/);
    expect(autonomySummary({ ...C, env_auto_send_ceiling: [], effective_auto_send_categories: [] })).toMatch(/ceiling is empty/);
    expect(autonomySummary({ ...C, effective_auto_send_categories: [] })).toMatch(/no category/i);
    expect(autonomySummary(C)).toBe("Automatic for: Sales enquiry.");
  });

  it("controls patch drops non-routine categories and validates ranges", () => {
    const ok = buildControlsPatch(C, { autoSend: true, categories: ["PRICING", "SALES_ENQUIRY"], dailyCap: "20", minConfidence: "85" });
    expect(ok.error).toBeNull();
    expect(ok.patch).toEqual({ auto_send_enabled: true, auto_send_categories: ["SALES_ENQUIRY"], auto_send_daily_cap: 20, auto_send_min_confidence: 85 });
    expect(buildControlsPatch(C, { autoSend: true, categories: [], dailyCap: "201", minConfidence: "85" }).error).toMatch(/0 to 200/);
    expect(buildControlsPatch(C, { autoSend: true, categories: [], dailyCap: "5", minConfidence: "49" }).error).toMatch(/50 to 100/);
    expect(buildControlsPatch(C, { autoSend: true, categories: [], dailyCap: "1.5", minConfidence: "85" }).error).not.toBeNull();
  });

  it("eligibility and confidence labels", () => {
    expect(eligibilityLabel("NO_CONSENT")).toMatch(/No consent/);
    expect(eligibilityLabel(null)).toMatch(/Not eligible/);
    expect(confidenceTone(80)).toBe("good");
    expect(confidenceTone(60)).toBe("warn");
    expect(confidenceTone(10)).toBe("bad");
    expect(emailCodeMessage("NO_EMAIL")).toMatch(/No e-mail/);
    expect(emailCodeMessage("DO_NOT_CONTACT")).toMatch(/do not contact/i);
  });
});
