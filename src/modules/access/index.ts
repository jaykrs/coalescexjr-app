import type { Role } from "@prisma/client";
import { db } from "@/lib/db";

type Actor = { id: string; role: Role };

/** Can this user see this student's data? Centralised IDOR defence. */
export async function canAccessStudent(actor: Actor, studentId: string): Promise<boolean> {
  switch (actor.role) {
    case "SUPER_ADMIN":
    case "ADMIN":
      return true;
    case "STUDENT": {
      const s = await db.studentProfile.findFirst({ where: { id: studentId, userId: actor.id }, select: { id: true } });
      return !!s;
    }
    case "PARENT": {
      const link = await db.parentStudent.findFirst({ where: { studentId, parent: { userId: actor.id } }, select: { studentId: true } });
      return !!link;
    }
    case "INSTRUCTOR": {
      const e = await db.enrollment.findFirst({
        where: { studentId, cohort: { instructors: { some: { instructor: { userId: actor.id } } } } },
        select: { id: true },
      });
      return !!e;
    }
    default:
      return false;
  }
}

export async function canManageCohort(actor: Actor, cohortId: string): Promise<boolean> {
  if (actor.role === "SUPER_ADMIN" || actor.role === "ADMIN") return true;
  if (actor.role !== "INSTRUCTOR") return false;
  const c = await db.cohortInstructor.findFirst({ where: { cohortId, instructor: { userId: actor.id } }, select: { cohortId: true } });
  return !!c;
}

/** Grades are visible to students/parents only once released. */
export function gradeVisibleTo(role: Role, releasedAt: Date | null): boolean {
  if (role === "STUDENT" || role === "PARENT") return releasedAt !== null;
  return true;
}

/** Admins may author any course; instructors only courses they are assigned to. */
export async function canAuthorCourse(actor: Actor, courseId: string): Promise<boolean> {
  if (actor.role === "SUPER_ADMIN" || actor.role === "ADMIN") return true;
  if (actor.role !== "INSTRUCTOR") return false;
  const link = await db.courseInstructor.findFirst({ where: { courseId, instructor: { userId: actor.id } }, select: { courseId: true } });
  return !!link;
}
