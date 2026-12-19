import { db } from "@/lib/db";
import { fail, limited, ok, readJson, sameOrigin, validationFail } from "@/lib/api";
import { analyticsEventSchema, stripSensitiveProps } from "@/lib/validation/forms";

/** Internal, first-party product analytics. Stores no personal fields; visitor id is a random pseudonym. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "BAD_ORIGIN", "Request blocked.");
  const blocked = limited(req, "events", 120, 60_000);
  if (blocked) return blocked;
  const parsed = analyticsEventSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationFail(parsed.error);
  await db.analyticsEvent.create({
    data: {
      name: parsed.data.name,
      path: parsed.data.path,
      visitorId: req.headers.get("x-visitor-id")?.slice(0, 64),
      props: stripSensitiveProps(parsed.data.props),
    },
  });
  return ok({ recorded: true }, { status: 202 });
}
