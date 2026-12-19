import { db } from "@/lib/db";
import { fail, limited, ok, readJson, sameOrigin, validationFail } from "@/lib/api";
import { clientIp } from "@/lib/security/rate-limit";
import { verifyRecaptcha } from "@/lib/recaptcha/verify";
import { leadSchema } from "@/lib/validation/forms";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "BAD_ORIGIN", "Request blocked.");
  const blocked = limited(req, "leads", 5, 10 * 60_000);
  if (blocked) return blocked;

  const parsed = leadSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    // A filled honeypot gets a quiet success so bots learn nothing.
    return parsed.error.issues.some((i) => i.path[0] === "website") ? ok({ received: true }) : validationFail(parsed.error);
  }
  const input = parsed.data;

  const captcha = await verifyRecaptcha(input.recaptchaToken, input.kind, clientIp(req));
  if (!captcha.ok) {
    const message = captcha.reason === "not_configured" ? "Form protection is not configured on this server." : "We could not verify this request. Please try again or contact us by email.";
    return fail(captcha.reason === "not_configured" ? 503 : 400, "CAPTCHA_FAILED", message);
  }

  const course = input.courseSlug ? await db.course.findUnique({ where: { slug: input.courseSlug }, select: { id: true } }) : null;
  const lead = await db.lead.create({
    data: {
      name: input.name ?? "Newsletter subscriber",
      email: input.email,
      phone: input.phone,
      childGrade: input.childGrade,
      message: input.message,
      consent: true,
      consentAt: new Date(),
      sourcePage: input.sourcePage,
      utmSource: input.utmSource,
      utmMedium: input.utmMedium,
      utmCampaign: input.utmCampaign,
      recaptchaScore: captcha.score,
      ...(input.kind === "demo" ? { demo: { create: { courseId: course?.id } } } : {}),
    },
    select: { id: true },
  });
  return ok({ received: true, id: lead.id }, { status: 201 });
}
