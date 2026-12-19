import { db } from "@/lib/db";
import { fail, limited, ok, readJson, sameOrigin, validationFail } from "@/lib/api";
import { consentSchema } from "@/lib/validation/forms";
import { CONSENT_POLICY_VERSION } from "@/lib/consent";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "BAD_ORIGIN", "Request blocked.");
  const blocked = limited(req, "consent", 30, 10 * 60_000);
  if (blocked) return blocked;
  const parsed = consentSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationFail(parsed.error);
  const visitorId = req.headers.get("x-visitor-id")?.slice(0, 64);
  if (!visitorId) return fail(400, "NO_VISITOR", "Missing visitor id.");
  await db.cookieConsent.create({ data: { visitorId, policyVersion: CONSENT_POLICY_VERSION, ...parsed.data } });
  return ok({ saved: true });
}
