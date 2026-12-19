import { z } from "zod";
import { fail, limited, ok, readJson, sameOrigin, validationFail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { checkoutSchema } from "@/lib/validation/forms";
import { bankEnabled, getOfflineSettings, upiEnabled } from "@/modules/payments/offline-settings";
import { initiateOfflineCheckout, PaymentError } from "@/modules/payments/service";

const STATUS: Record<string, number> = { FORBIDDEN: 403, NOT_FOUND: 404, DUPLICATE: 409, FULL: 409, CLOSED: 409, ZERO_TOTAL: 422 };
const schema = checkoutSchema.extend({ method: z.enum(["UPI", "BANK_TRANSFER"]) });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "BAD_ORIGIN", "Request blocked.");
  const blocked = limited(req, "checkout-offline", 10, 10 * 60_000);
  if (blocked) return blocked;

  const user = await getCurrentUser();
  if (!user || user.role !== "PARENT") return fail(403, "FORBIDDEN", "Please log in as a parent to enroll.");
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return validationFail(parsed.error);

  const settings = await getOfflineSettings();
  const available = parsed.data.method === "UPI" ? upiEnabled(settings) : bankEnabled(settings);
  if (!available) return fail(409, "METHOD_UNAVAILABLE", "This payment method is not available right now.");

  try {
    const { method, ...input } = parsed.data;
    const { orderReference } = await initiateOfflineCheckout({ parentUserId: user.id, ...input }, method);
    return ok({ redirect: `/payment/offline/${orderReference}` });
  } catch (e) {
    if (e instanceof PaymentError) return fail(STATUS[e.code] ?? 400, e.code, e.message);
    console.error("[checkout-offline]", e);
    return fail(500, "INTERNAL", "Something went wrong. Please try again.");
  }
}
