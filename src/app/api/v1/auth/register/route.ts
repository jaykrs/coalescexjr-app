import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { fail, limited, ok, readJson, sameOrigin, validationFail, audit } from "@/lib/api";
import { createSession } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { verifyRecaptcha } from "@/lib/recaptcha/verify";
import { clientIp } from "@/lib/security/rate-limit";
import { registerParentSchema } from "@/lib/validation/forms";

/** Public registration creates PARENT accounts only. Staff are invited by admins. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "BAD_ORIGIN", "Request blocked.");
  const blocked = limited(req, "register", 5, 60 * 60_000);
  if (blocked) return blocked;

  const parsed = registerParentSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationFail(parsed.error);
  const input = parsed.data;

  const captcha = await verifyRecaptcha(input.recaptchaToken, "register", clientIp(req));
  if (!captcha.ok) return fail(captcha.reason === "not_configured" ? 503 : 400, "CAPTCHA_FAILED", "We could not verify this request.");

  try {
    const user = await db.user.create({
      data: {
        email: input.email,
        name: input.name,
        phone: input.phone,
        role: "PARENT",
        passwordHash: await hashPassword(input.password),
        parentProfile: { create: {} },
      },
    });
    await audit(user.id, "auth.register", "User", user.id);
    await createSession(user.id);
    return ok({ redirect: "/parent" }, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return fail(409, "EMAIL_IN_USE", "An account with this email already exists. Try logging in.");
    }
    throw e;
  }
}
