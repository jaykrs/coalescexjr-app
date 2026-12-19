/** Money helpers using integer minor units (paise) — never floating point. */

export function toMinor(decimal: string): number {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(decimal.trim());
  if (!m) throw new Error(`Invalid amount: ${decimal}`);
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

export function fromMinor(minor: number): string {
  const whole = Math.floor(minor / 100);
  const frac = String(minor % 100).padStart(2, "0");
  return `${whole}.${frac}`;
}

export type CouponInput = {
  percentOff: number | null;
  amountOff: string | null;
  active: boolean;
  expiresAt: Date | null;
  maxUses: number | null;
  usedCount: number;
};

export type PriceResult = { subtotal: string; discount: string; total: string };

export function couponIsUsable(c: CouponInput, now = new Date()): boolean {
  if (!c.active) return false;
  if (c.expiresAt && c.expiresAt <= now) return false;
  if (c.maxUses !== null && c.usedCount >= c.maxUses) return false;
  return true;
}

/** Totals are computed only from trusted database prices. */
export function computeTotals(unitPrices: string[], coupon: CouponInput | null, now = new Date()): PriceResult {
  const subtotal = unitPrices.reduce((s, p) => s + toMinor(p), 0);
  let discount = 0;
  if (coupon && couponIsUsable(coupon, now)) {
    if (coupon.percentOff) discount = Math.floor((subtotal * coupon.percentOff) / 100);
    else if (coupon.amountOff) discount = toMinor(coupon.amountOff);
  }
  discount = Math.min(discount, subtotal);
  return { subtotal: fromMinor(subtotal), discount: fromMinor(discount), total: fromMinor(subtotal - discount) };
}

export function newReference(prefix: string): string {
  const rand = crypto.getRandomValues(new Uint8Array(6));
  const hex = Array.from(rand, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${prefix}${Date.now().toString(36)}${hex}`.toUpperCase();
}
