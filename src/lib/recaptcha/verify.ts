export type RecaptchaResult =
  | { ok: true; score: number }
  | { ok: false; reason: "missing_token" | "not_configured" | "failed" | "low_score" | "action_mismatch" | "error"; score?: number };

const VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";

/** Pure decision logic, separated so it can be unit tested. */
export function evaluateRecaptcha(
  body: { success?: boolean; score?: number; action?: string },
  expectedAction: string,
  minScore: number,
): RecaptchaResult {
  if (!body.success) return { ok: false, reason: "failed" };
  if (body.action !== expectedAction) return { ok: false, reason: "action_mismatch", score: body.score };
  const score = body.score ?? 0;
  if (score < minScore) return { ok: false, reason: "low_score", score };
  return { ok: true, score };
}

/** Server-side verification. A client-side callback is never proof. */
export async function verifyRecaptcha(token: string | undefined, action: string, ip?: string): Promise<RecaptchaResult> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return { ok: false, reason: "not_configured" };
  if (!token) return { ok: false, reason: "missing_token" };
  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token, ...(ip && ip !== "unknown" ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(5000),
    });
    const result = evaluateRecaptcha(await res.json(), action, Number(process.env.RECAPTCHA_MIN_SCORE ?? "0.5"));
    if (!result.ok) console.warn("[recaptcha] rejected", { action, reason: result.reason, score: result.score });
    return result;
  } catch (err) {
    console.error("[recaptcha] verification error", err);
    return { ok: false, reason: "error" };
  }
}
