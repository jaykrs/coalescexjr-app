import { describe, expect, it } from "vitest";
import { canReview, canSubmitProof, normaliseReference, orderStatusAfterRefund, refundableMinor, validateRefund } from "@/modules/payments/rules";
import { allowedStatuses, canChangeStatus, publishBlockers, safeExternalUrl, slugify, splitLines, swapTarget } from "@/modules/courses/rules";
import { dayKey, fillDailySeries, pct, sum } from "@/modules/analytics/series";
import { T } from "@/modules/notifications/templates";

describe("offline payments", () => {
  it("normalises and validates UTR references", () => {
    expect(normaliseReference(" 4231 8890-1234 ")).toBe("423188901234");
    expect(normaliseReference("abc123xyz")).toBe("ABC123XYZ");
    expect(normaliseReference("12")).toBeNull();
    expect(normaliseReference("bad ref!")).toBeNull();
  });
  it("only lets customers submit proof, and admins review, in the right states", () => {
    expect(canSubmitProof("INITIATED")).toBe(true);
    expect(canSubmitProof("SUCCESS")).toBe(false);
    expect(canSubmitProof("REJECTED")).toBe(false);
    expect(canReview("AWAITING_CONFIRMATION")).toBe(true);
    expect(canReview("INITIATED")).toBe(false);
    expect(canReview("SUCCESS")).toBe(false);
  });
});

describe("refunds", () => {
  it("never allows refunding more than was paid", () => {
    expect(validateRefund("1000.00", [], "1000")).toEqual({ ok: true, amount: "1000.00" });
    expect(validateRefund("1000.00", [], "1000.01").ok).toBe(false);
    expect(validateRefund("1000.00", [{ amount: "400.00", status: "PROCESSED" }], "700").ok).toBe(false);
    expect(validateRefund("1000.00", [{ amount: "400.00", status: "PROCESSED" }], "600").ok).toBe(true);
  });
  it("counts requested but ignores failed refunds against the limit", () => {
    expect(refundableMinor("1000.00", [{ amount: "300.00", status: "REQUESTED" }, { amount: "500.00", status: "FAILED" }])).toBe(70000);
  });
  it("rejects zero, negative and malformed amounts", () => {
    expect(validateRefund("100.00", [], "0").ok).toBe(false);
    expect(validateRefund("100.00", [], "-5").ok).toBe(false);
    expect(validateRefund("100.00", [], "abc").ok).toBe(false);
  });
  it("derives the order status from processed refunds", () => {
    expect(orderStatusAfterRefund("1000.00", [])).toBe("PAID");
    expect(orderStatusAfterRefund("1000.00", [{ amount: "250.00", status: "PROCESSED" }])).toBe("PARTIALLY_REFUNDED");
    expect(orderStatusAfterRefund("1000.00", [{ amount: "250.00", status: "PROCESSED" }, { amount: "750.00", status: "PROCESSED" }])).toBe("REFUNDED");
    expect(orderStatusAfterRefund("1000.00", [{ amount: "1000.00", status: "REQUESTED" }])).toBe("PAID");
  });
});

describe("course authoring rules", () => {
  it("lets instructors only draft and submit for review", () => {
    expect(allowedStatuses("INSTRUCTOR")).toEqual(["DRAFT", "REVIEW"]);
    expect(allowedStatuses("ADMIN")).toContain("PUBLISHED");
    expect(allowedStatuses("STUDENT")).toEqual([]);
    expect(canChangeStatus("INSTRUCTOR", "DRAFT", "PUBLISHED")).toBe(false);
    expect(canChangeStatus("INSTRUCTOR", "DRAFT", "REVIEW")).toBe(true);
    expect(canChangeStatus("INSTRUCTOR", "PUBLISHED", "DRAFT")).toBe(false);
    expect(canChangeStatus("ADMIN", "REVIEW", "PUBLISHED")).toBe(true);
  });
  it("blocks publishing until the course is complete", () => {
    expect(publishBlockers({ price: 0, publishedLessons: 0, instructors: 0, title: "", summary: "" })).toHaveLength(4);
    expect(publishBlockers({ price: 100, publishedLessons: 2, instructors: 1, title: "T", summary: "S" })).toEqual([]);
  });
  it("slugifies and splits input", () => {
    expect(slugify("  Young Coders: Scratch → Python! ")).toBe("young-coders-scratch-python");
    expect(splitLines("a\n\n b \r\nc", 2)).toEqual(["a", "b"]);
  });
  it("finds the neighbour to swap with", () => {
    const items = [{ id: "a", position: 1 }, { id: "b", position: 3 }, { id: "c", position: 7 }];
    expect(swapTarget(items, "b", "up")?.id).toBe("a");
    expect(swapTarget(items, "b", "down")?.id).toBe("c");
    expect(swapTarget(items, "a", "up")).toBeNull();
    expect(swapTarget(items, "c", "down")).toBeNull();
  });
  it("accepts only https external links", () => {
    expect(safeExternalUrl("https://example.com/x")).toBe("https://example.com/x");
    expect(safeExternalUrl("http://example.com")).toBeNull();
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("dashboard series and notifications", () => {
  it("fills missing days with zero in order", () => {
    const now = new Date("2026-03-10T12:00:00Z");
    const rows = fillDailySeries([{ day: dayKey(now), value: 5 }], 3, now);
    expect(rows).toHaveLength(3);
    expect(rows[2].value).toBe(5);
    expect(rows[0].value).toBe(0);
    expect(sum(rows)).toBe(5);
    expect(pct(1, 4)).toBe("25%");
    expect(pct(1, 0)).toBe("0%");
  });
  it("keeps emails generic: no marks, and no child details in subjects", () => {
    const g = T.gradeReleased("Maths quiz 1");
    expect(g.subject).not.toMatch(/maths|quiz/i);
    expect(g.text).not.toMatch(/maths|quiz|marks/i);
    expect(T.paymentReceived("ORD1", "₹100").subject).not.toMatch(/ORD1|₹/);
    expect(T.refundProcessed("ORD1", "₹100").subject).not.toMatch(/ORD1|₹/);
  });
});

import { financialYear, formatInvoiceNumber, parseRatePct, pdfSafe, taxFromInclusive } from "@/modules/payments/invoice-rules";

describe("invoice rules", () => {
  it("uses the April to March financial year in India time", () => {
    expect(financialYear(new Date("2026-12-19T10:00:00Z"))).toBe("2026-27");
    expect(financialYear(new Date("2027-03-31T10:00:00Z"))).toBe("2026-27");
    expect(financialYear(new Date("2027-03-31T19:00:00Z"))).toBe("2027-28"); // 00:30 IST on 1 April
    expect(financialYear(new Date("2027-04-01T00:00:00Z"))).toBe("2027-28");
    expect(financialYear(new Date("2099-12-01T00:00:00Z"))).toBe("2099-00");
  });
  it("formats sequential numbers", () => { expect(formatInvoiceNumber("CXJ", "2026-27", 42)).toBe("CXJ/2026-27/000042"); });
  it("splits a tax-inclusive total so the parts always add up", () => {
    expect(taxFromInclusive(118000, 18)).toEqual({ taxableMinor: 100000, taxMinor: 18000 });
    for (const total of [1, 99, 49900, 123457]) { const t = taxFromInclusive(total, 18); expect(t.taxableMinor + t.taxMinor).toBe(total); }
    expect(taxFromInclusive(5000, 0)).toEqual({ taxableMinor: 5000, taxMinor: 0 });
  });
  it("ignores missing or absurd tax rates", () => {
    expect(parseRatePct(undefined)).toBe(0); expect(parseRatePct("abc")).toBe(0); expect(parseRatePct("-5")).toBe(0); expect(parseRatePct("99")).toBe(0); expect(parseRatePct("18")).toBe(18);
  });
  it("keeps PDF text encodable", () => { expect(pdfSafe("Asha\nदेवी")).toBe("Asha ????"); });
});

import { htmlToText, sanitizeRichText, toRichHtml } from "@/modules/cms/blocks";
import { slugProblem } from "@/modules/cms/slugs";

describe("cms and rich text", () => {
  it("accepts good slugs and rejects reserved or malformed ones", () => {
    expect(slugProblem("about-us")).toBeNull();
    for (const bad of ["Admin", "about us", "-x", "x-", "a--b", "courses", "api", "site-map", "sitemap.xml", ""]) expect(slugProblem(bad), bad).not.toBeNull();
  });
  it("keeps editor formatting but strips scripts, handlers and unsafe links", () => {
    const out = sanitizeRichText('<h2>Hi</h2><p><strong>a</strong> <u>b</u> <s>c</s> <code>d</code></p><hr><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)" onclick="x()">bad</a><a href="https://example.test">ok</a>');
    expect(out).toContain("<h2>Hi</h2>"); expect(out).toContain("<u>b</u>"); expect(out).toContain("<hr />");
    expect(out).not.toMatch(/script|onerror|onclick|javascript:|<img/i);
    expect(out).toContain('href="https://example.test"'); expect(out).toContain('rel="noopener noreferrer"');
  });
  it("treats an editor with only empty tags as empty", () => {
    expect(htmlToText("<p></p>")).toBe(""); expect(htmlToText("<p>Hello&nbsp;<strong>world</strong></p>")).toBe("Hello world");
  });
  it("shows older plain-text descriptions as escaped paragraphs and passes real HTML through sanitized", () => {
    expect(toRichHtml("Line one\nline two\n\n2 < 3 & 5 > 4")).toBe("<p>Line one<br>line two</p><p>2 &lt; 3 &amp; 5 &gt; 4</p>");
    expect(toRichHtml("<p>Hi</p><script>x</script>")).toBe("<p>Hi</p>");
  });
});
