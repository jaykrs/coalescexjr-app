import { db } from "@/lib/db";
import { audit, fail, ok, readJson, sameOrigin, validationFail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { childSchema } from "@/lib/validation/forms";

/** A parent creates an independent student profile for their child (with guardian consent). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "BAD_ORIGIN", "Request blocked.");
  const user = await getCurrentUser();
  if (!user || user.role !== "PARENT") return fail(403, "FORBIDDEN", "Only parents can add a child.");

  const parsed = childSchema.safeParse(await readJson(req));
  if (!parsed.success) return validationFail(parsed.error);

  const parent = await db.parentProfile.findUnique({ where: { userId: user.id } });
  if (!parent) return fail(403, "FORBIDDEN", "Parent profile not found.");

  const student = await db.studentProfile.create({
    data: {
      displayName: parsed.data.displayName,
      gradeLevelId: parsed.data.gradeLevelId,
      birthYear: parsed.data.birthYear,
      consentGivenAt: new Date(),
      parents: { create: { parentId: parent.id } },
    },
  });
  await audit(user.id, "student.create", "StudentProfile", student.id);
  return ok({ id: student.id }, { status: 201 });
}
