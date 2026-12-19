import { fromMinor } from "./pricing";

/** Indian financial year label for a moment in time, e.g. 2026-12-19 -> "2026-27", 2027-02-01 -> "2026-27". Uses Asia/Kolkata. */
export function financialYear(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "numeric" }).formatToParts(d);
  const year = Number(parts.find((p) => p.type === "year")!.value);
  const month = Number(parts.find((p) => p.type === "month")!.value);
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function formatInvoiceNumber(prefix: string, fy: string, seq: number): string {
  return `${prefix}/${fy}/${String(seq).padStart(6, "0")}`;
}

/** Parses a rate like "18" or "5.5". Returns 0 (no tax) for anything missing or out of range. */
export function parseRatePct(raw: string | undefined): number {
  const n = Number((raw ?? "").trim());
  return Number.isFinite(n) && n > 0 && n <= 40 ? Math.round(n * 100) / 100 : 0;
}

/** Splits a tax-inclusive total into taxable value and tax, in integer paise. Tax is rounded to the nearest paisa; taxable is the remainder so the two always add up. */
export function taxFromInclusive(totalMinor: number, ratePct: number): { taxableMinor: number; taxMinor: number } {
  if (ratePct <= 0) return { taxableMinor: totalMinor, taxMinor: 0 };
  const bp = Math.round(ratePct * 100); // basis points
  const taxMinor = Math.round((totalMinor * bp) / (10000 + bp));
  return { taxableMinor: totalMinor - taxMinor, taxMinor };
}

export const taxStrings = (totalMinor: number, ratePct: number) => {
  const t = taxFromInclusive(totalMinor, ratePct);
  return { taxableValue: fromMinor(t.taxableMinor), taxAmount: fromMinor(t.taxMinor) };
};

/** Standard PDF fonts only cover Latin-1. Anything else (for example Devanagari names) is replaced with "?" rather than crashing. The on-screen invoice shows full Unicode. */
export function pdfSafe(text: string): string {
  return Array.from(text.replace(/[\r\n\t]+/g, " ")).map((ch) => (ch.codePointAt(0)! <= 0xff && ch.codePointAt(0)! >= 0x20 ? ch : "?")).join("");
}

export function sellerDetails() {
  return {
    name: process.env.INVOICE_SELLER_NAME || "CoalesceX Jr",
    address: process.env.INVOICE_SELLER_ADDRESS || "",
  };
}
