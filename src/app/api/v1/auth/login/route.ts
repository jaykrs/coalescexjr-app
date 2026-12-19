import { db } from "@/lib/db";
import { fail, limited, ok, readJson, sameOrigin, validationFail, audit } from "@/lib/api";
import { createSession } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { loginSchema } from "@/lib/validation/forms";
import { PORTAL_HOME } from "@/lib/permissions";
import { rateLimit } from "@/lib/security/rate-limit";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "BAD_ORIGIN", "Request blocked.");
  const blocked = limited(req, "login", 10, 15 * 60_000);
  if (blocked) return blocked;

  const parsed = loginSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationFail(parsed.error);
  const { email, password } = parsed.data;

  // Per-account limit stops distributed guessing against one email.
  if (!rateLimit(`login-acct:${email}`, 8, 15 * 60_000).ok) return fail(429, "RATE_LIMITED", "Too many attempts. Please try again later.");

  const user = await db.user.findUnique({ where: { email } });
  const valid = user?.passwordHash ? await verifyPassword(user.passwordHash, password) : false;
  if (!user || !valid || user.status !== "ACTIVE") {
    await audit(user?.id ?? null, "auth.login_failed", "User", user?.id);
    return fail(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id);
  await audit(user.id, "auth.login", "User", user.id);
  return ok({ redirect: PORTAL_HOME[user.role] });
}
