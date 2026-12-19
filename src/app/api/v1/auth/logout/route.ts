import { ok, fail, sameOrigin } from "@/lib/api";
import { destroySession } from "@/lib/auth/session";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "BAD_ORIGIN", "Request blocked.");
  await destroySession();
  return ok({ redirect: "/" });
}
