import { fail, limited, ok, readJson, sameOrigin, validationFail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { checkoutSchema } from "@/lib/validation/forms";
import { initiateCheckout, PaymentError } from "@/modules/payments/service";

const STATUS: Record<string, number> = { FORBIDDEN: 403, NOT_FOUND: 404, DUPLICATE: 409, FULL: 409, CLOSED: 409, PAYMENTS_NOT_CONFIGURED: 503, ZERO_TOTAL: 422 };

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "BAD_ORIGIN", "Request blocked.");
  const blocked = limited(req, "checkout", 10, 10 * 60_000);
  if (blocked) return blocked;

  const user = await getCurrentUser();
  if (!user || user.role !== "PARENT") return fail(403, "FORBIDDEN", "Please log in as a parent to enroll.");

  const parsed = checkoutSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationFail(parsed.error);

  try {
    const checkout = await initiateCheckout({ parentUserId: user.id, ...parsed.data });
    return ok(checkout);
  } catch (e) {
    if (e instanceof PaymentError) return fail(STATUS[e.code] ?? 400, e.code, e.message);
    console.error("[checkout]", e);
    return fail(500, "INTERNAL", "Something went wrong. Please try again.");
  }
}
