import { describe, expect, it } from "vitest";
import { computeTotals, fromMinor, toMinor } from "@/modules/payments/pricing";
import { letterGrade, marksValid, submissionTiming, weightedPercent } from "@/modules/gradebook/calc";
import { canJoin, findConflicts, formatInZone, overlaps } from "@/modules/scheduling/conflicts";
import { can, PORTAL_ROLES } from "@/lib/permissions";
import { parseBlocks, safeHref, sanitizeRichText } from "@/modules/cms/blocks";
import { evaluateRecaptcha } from "@/lib/recaptcha/verify";
import { rateLimit, resetRateLimits } from "@/lib/security/rate-limit";
import { leadSchema, stripSensitiveProps } from "@/lib/validation/forms";

describe("pricing", () => {
  it("converts money without float error", () => {
    expect(toMinor("1999.10")).toBe(199910);
    expect(fromMinor(199910)).toBe("1999.10");
    expect(() => toMinor("12.345")).toThrow();
  });
  it("applies percent and fixed coupons, never below zero", () => {
    const base = { active: true, expiresAt: null, maxUses: null, usedCount: 0 };
    expect(computeTotals(["1000.00"], { ...base, percentOff: 10, amountOff: null }).total).toBe("900.00");
    expect(computeTotals(["500.00"], { ...base, percentOff: null, amountOff: "800.00" }).total).toBe("0.00");
  });
  it("ignores expired, inactive or exhausted coupons", () => {
    const c = { percentOff: 50, amountOff: null, active: true, expiresAt: new Date(0), maxUses: null, usedCount: 0 };
    expect(computeTotals(["100.00"], c).total).toBe("100.00");
    expect(computeTotals(["100.00"], { ...c, expiresAt: null, active: false }).total).toBe("100.00");
    expect(computeTotals(["100.00"], { ...c, expiresAt: null, maxUses: 1, usedCount: 1 }).total).toBe("100.00");
  });
});

describe("gradebook", () => {
  it("hides unreleased grades from student views", () => {
    const items = [
      { marks: 8, maxMarks: 10, weight: 1, released: true },
      { marks: 2, maxMarks: 10, weight: 1, released: false },
    ];
    expect(weightedPercent(items, true)).toBe(80);
    expect(weightedPercent(items, false)).toBe(50);
    expect(weightedPercent([], true)).toBeNull();
  });
  it("weights assessments", () => {
    expect(weightedPercent([{ marks: 10, maxMarks: 10, weight: 3, released: true }, { marks: 0, maxMarks: 10, weight: 1, released: true }], true)).toBe(75);
  });
  it("grades, validates and applies late policy", () => {
    expect(letterGrade(91)).toBe("A+");
    expect(marksValid(11, 10)).toBe(false);
    const due = new Date("2026-01-10T10:00:00Z");
    expect(submissionTiming(new Date("2026-01-10T09:00:00Z"), due, false)).toBe("ON_TIME");
    expect(submissionTiming(new Date("2026-01-10T11:00:00Z"), due, true)).toBe("LATE");
    expect(submissionTiming(new Date("2026-01-10T11:00:00Z"), due, false)).toBe("REJECTED");
  });
});

describe("scheduling", () => {
  const a = { startsAt: new Date("2026-03-01T10:00:00Z"), endsAt: new Date("2026-03-01T11:00:00Z") };
  it("detects overlaps but allows back-to-back", () => {
    expect(overlaps(a, { startsAt: new Date("2026-03-01T10:30:00Z"), endsAt: new Date("2026-03-01T11:30:00Z") })).toBe(true);
    expect(overlaps(a, { startsAt: a.endsAt, endsAt: new Date("2026-03-01T12:00:00Z") })).toBe(false);
    expect(findConflicts(a, [a])).toHaveLength(1);
  });
  it("opens the join window early and closes at end", () => {
    expect(canJoin(new Date("2026-03-01T09:49:00Z"), a, 10)).toBe(false);
    expect(canJoin(new Date("2026-03-01T09:50:00Z"), a, 10)).toBe(true);
    expect(canJoin(new Date("2026-03-01T11:01:00Z"), a, 10)).toBe(false);
  });
  it("renders the same instant in different zones", () => {
    const d = new Date("2026-03-01T10:00:00Z");
    expect(formatInZone(d, "Asia/Kolkata", { dateStyle: undefined, timeStyle: "short" }).toLowerCase()).toContain("3:30");
    expect(formatInZone(d, "UTC", { dateStyle: undefined, timeStyle: "short" }).toLowerCase()).toContain("10:00");
  });
  it("follows DST for a named zone", () => {
    const winter = formatInZone(new Date("2026-01-15T12:00:00Z"), "America/New_York", { dateStyle: undefined, timeStyle: "short" });
    const summer = formatInZone(new Date("2026-07-15T12:00:00Z"), "America/New_York", { dateStyle: undefined, timeStyle: "short" });
    expect(winter.toLowerCase()).toContain("7:00");
    expect(summer.toLowerCase()).toContain("8:00");
  });
});

describe("permissions", () => {
  it("limits roles", () => {
    expect(can("INSTRUCTOR", "payments:manage")).toBe(false);
    expect(can("INSTRUCTOR", "users:manage")).toBe(false);
    expect(can("CONTENT_EDITOR", "cms:manage")).toBe(true);
    expect(can("CONTENT_EDITOR", "payments:view")).toBe(false);
    expect(can("ADMIN", "settings:manage")).toBe(false);
    expect(can("SUPER_ADMIN", "settings:manage")).toBe(true);
    expect(can("STUDENT", "grades:write")).toBe(false);
    expect(can("PARENT", "reports:export")).toBe(false);
  });
  it("keeps students and parents out of staff portals", () => {
    expect(PORTAL_ROLES.admin).not.toContain("STUDENT");
    expect(PORTAL_ROLES.admin).not.toContain("PARENT");
    expect(PORTAL_ROLES.admin).not.toContain("INSTRUCTOR");
    expect(PORTAL_ROLES.student).toEqual(["STUDENT"]);
  });
});

describe("cms safety", () => {
  it("strips scripts and unsafe attributes from rich text", () => {
    const out = sanitizeRichText('<p onclick="x()">Hi<script>alert(1)</script><a href="javascript:alert(1)">bad</a></p>');
    expect(out).not.toContain("script");
    expect(out).not.toContain("onclick");
    expect(out).not.toContain("javascript:");
  });
  it("rejects unknown block types and sanitizes valid ones", () => {
    expect(() => parseBlocks([{ type: "script", src: "x" }])).toThrow();
    const [b] = parseBlocks([{ type: "richText", html: "<p>ok</p><script>1</script>" }]);
    expect(b).toMatchObject({ html: "<p>ok</p>" });
  });
  it("only allows safe link targets", () => {
    expect(safeHref("/courses")).toBe("/courses");
    expect(safeHref("//evil.com")).toBe("#");
    expect(safeHref("javascript:alert(1)")).toBe("#");
    expect(safeHref("https://example.com")).toBe("https://example.com");
  });
});

describe("recaptcha evaluation", () => {
  it("checks success, action and score", () => {
    expect(evaluateRecaptcha({ success: true, score: 0.9, action: "demo" }, "demo", 0.5).ok).toBe(true);
    expect(evaluateRecaptcha({ success: false }, "demo", 0.5)).toMatchObject({ ok: false, reason: "failed" });
    expect(evaluateRecaptcha({ success: true, score: 0.9, action: "other" }, "demo", 0.5)).toMatchObject({ reason: "action_mismatch" });
    expect(evaluateRecaptcha({ success: true, score: 0.2, action: "demo" }, "demo", 0.5)).toMatchObject({ reason: "low_score" });
  });
});

describe("rate limiting and forms", () => {
  it("blocks after the limit and recovers after the window", () => {
    resetRateLimits();
    expect(rateLimit("k", 2, 1000, 0).ok).toBe(true);
    expect(rateLimit("k", 2, 1000, 1).ok).toBe(true);
    expect(rateLimit("k", 2, 1000, 2).ok).toBe(false);
    expect(rateLimit("k", 2, 1000, 1001).ok).toBe(true);
  });
  it("requires consent and an empty honeypot", () => {
    const base = { kind: "demo", email: "a@b.co", name: "A", consent: true };
    expect(leadSchema.safeParse(base).success).toBe(true);
    expect(leadSchema.safeParse({ ...base, consent: false }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, website: "http://spam" }).success).toBe(false);
  });
  it("strips personal fields from analytics props", () => {
    expect(stripSensitiveProps({ courseSlug: "x", email: "a@b.c", studentName: "n", gradeMarks: 3 })).toEqual({ courseSlug: "x" });
  });
});
