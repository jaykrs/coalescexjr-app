/**
 * Email abstraction. EMAIL_PROVIDER=console (default) logs instead of sending, which is safe for development.
 * EMAIL_PROVIDER=resend sends through Resend's HTTP API (needs EMAIL_API_KEY and a verified EMAIL_FROM domain).
 * The Resend adapter is untested without credentials. Add other providers behind the same function.
 */
export type Email = { to: string; subject: string; text: string };

export async function sendEmail(mail: Email): Promise<{ ok: boolean }> {
  const provider = process.env.EMAIL_PROVIDER ?? "console";
  const from = process.env.EMAIL_FROM ?? "CoalesceX Jr <no-reply@coalescexjr.com>";
  if (provider === "resend") {
    const key = process.env.EMAIL_API_KEY;
    if (!key) return { ok: false };
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, text: mail.text }),
        signal: AbortSignal.timeout(8000),
      });
      return { ok: res.ok };
    } catch (err) {
      console.error("[email] send failed", err);
      return { ok: false };
    }
  }
  console.log(`[email:console] to=${mail.to} subject="${mail.subject}"`);
  return { ok: true };
}
