import { fromMinor, toMinor } from "./pricing";

// ───────── Offline (UPI / bank transfer) ─────────

/** UTR / bank reference: 6 to 30 letters or digits. Normalised to upper case for duplicate detection. */
export function normaliseReference(input: string): string | null {
  const ref = input.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{6,30}$/.test(ref) ? ref : null;
}

export type OfflineStatus = "INITIATED" | "AWAITING_CONFIRMATION" | "SUCCESS" | "REJECTED" | "CANCELLED" | "FAILED" | "PENDING";

/** Customer can submit (or correct) proof only before an admin has decided. */
export const canSubmitProof = (s: OfflineStatus) => s === "INITIATED" || s === "AWAITING_CONFIRMATION";
/** Admin can decide only on submitted proof. */
export const canReview = (s: OfflineStatus) => s === "AWAITING_CONFIRMATION";

// ───────── Refunds ─────────

export type RefundLike = { amount: string; status: "REQUESTED" | "PROCESSED" | "FAILED" };

/** Amount still refundable: paid total minus refunds that are requested or processed. */
export function refundableMinor(paidTotal: string, refunds: RefundLike[]): number {
  const committed = refunds.filter((r) => r.status !== "FAILED").reduce((s, r) => s + toMinor(r.amount), 0);
  return Math.max(0, toMinor(paidTotal) - committed);
}

export type RefundCheck = { ok: true; amount: string } | { ok: false; error: string };

export function validateRefund(paidTotal: string, refunds: RefundLike[], requested: string): RefundCheck {
  let want: number;
  try {
    want = toMinor(requested);
  } catch {
    return { ok: false, error: "Enter an amount like 1500 or 1500.50." };
  }
  if (want <= 0) return { ok: false, error: "Refund must be more than zero." };
  const left = refundableMinor(paidTotal, refunds);
  if (want > left) return { ok: false, error: `At most ${fromMinor(left)} can still be refunded on this order.` };
  return { ok: true, amount: fromMinor(want) };
}

/** Order status after a processed refund. */
export function orderStatusAfterRefund(paidTotal: string, refunds: RefundLike[]): "REFUNDED" | "PARTIALLY_REFUNDED" | "PAID" {
  const done = refunds.filter((r) => r.status === "PROCESSED").reduce((s, r) => s + toMinor(r.amount), 0);
  if (done <= 0) return "PAID";
  return done >= toMinor(paidTotal) ? "REFUNDED" : "PARTIALLY_REFUNDED";
}
