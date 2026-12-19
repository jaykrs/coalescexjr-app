import { postServiceHash } from "./hash";

export function payuConfig() {
  const key = process.env.PAYU_MERCHANT_KEY;
  const salt = process.env.PAYU_MERCHANT_SALT;
  const base = process.env.PAYU_BASE_URL ?? "https://test.payu.in";
  if (!key || !salt) return null;
  return { key, salt, base: base.replace(/\/$/, "") };
}

export type PayuVerifyResult =
  | { ok: true; status: string; amount: string; mihpayid?: string }
  | { ok: false; reason: "not_configured" | "not_found" | "error" };

/**
 * Server-to-server verification of a transaction using PayU's verify_payment
 * command. Used to confirm a callback before marking an order paid.
 * Requires merchant credentials; see DEPLOYMENT.md.
 */
export async function verifyPaymentWithPayu(txnid: string): Promise<PayuVerifyResult> {
  const cfg = payuConfig();
  if (!cfg) return { ok: false, reason: "not_configured" };
  const command = "verify_payment";
  try {
    const res = await fetch(`${cfg.base}/merchant/postservice?form=2`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        key: cfg.key,
        command,
        var1: txnid,
        hash: postServiceHash(cfg.key, command, txnid, cfg.salt),
      }),
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json()) as {
      status?: number;
      transaction_details?: Record<string, { status?: string; amt?: string; mihpayid?: string }>;
    };
    const t = json.transaction_details?.[txnid];
    if (!t || !t.status) return { ok: false, reason: "not_found" };
    return { ok: true, status: t.status, amount: String(t.amt ?? ""), mihpayid: t.mihpayid };
  } catch (err) {
    console.error("[payu] verify_payment failed", err);
    return { ok: false, reason: "error" };
  }
}

export type PayuRefundResult = { ok: true; reference: string } | { ok: false; reason: string };

/**
 * Refund through PayU's cancel_refund_transaction command (var1 = PayU payment id, var2 = our unique
 * refund token, var3 = amount). UNTESTED without merchant credentials: confirm the command and field
 * names against PayU's current documentation before relying on it. On any doubt the caller leaves the
 * refund REQUESTED so it can be completed manually from the PayU dashboard.
 */
export async function refundWithPayu(payuPaymentId: string, amount: string, token: string): Promise<PayuRefundResult> {
  const cfg = payuConfig();
  if (!cfg) return { ok: false, reason: "not_configured" };
  if (!payuPaymentId) return { ok: false, reason: "missing_payu_payment_id" };
  const command = "cancel_refund_transaction";
  try {
    const res = await fetch(`${cfg.base}/merchant/postservice?form=2`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ key: cfg.key, command, var1: payuPaymentId, var2: token, var3: amount, hash: postServiceHash(cfg.key, command, payuPaymentId, cfg.salt) }),
      signal: AbortSignal.timeout(10000),
    });
    const json = (await res.json()) as { status?: number | string; msg?: string; request_id?: string; mihpayid?: string };
    if (String(json.status) === "1") return { ok: true, reference: json.request_id ?? json.mihpayid ?? token };
    return { ok: false, reason: json.msg ?? "rejected" };
  } catch (err) {
    console.error("[payu] refund failed", err);
    return { ok: false, reason: "network_error" };
  }
}
