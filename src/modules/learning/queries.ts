import { db } from "@/lib/db";

/** Cohorts an instructor is assigned to. Admins see everything. */
export function cohortScope(user: { id: string; role: string }) {
  return user.role === "INSTRUCTOR" ? { instructors: { some: { instructor: { userId: user.id } } } } : {};
}

export async function instructorCohorts(user: { id: string; role: string }) {
  return db.cohort.findMany({
    where: cohortScope(user),
    include: { course: { select: { title: true } }, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } },
    orderBy: { startsOn: "desc" },
  });
}
