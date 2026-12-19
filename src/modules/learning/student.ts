import { db } from "@/lib/db";
import { weightedPercent } from "@/modules/gradebook/calc";

/** Everything below is scoped to one student id. Callers must have run canAccessStudent first. */
export async function studentOverview(studentId: string) {
  const now = new Date();
  const [enrollments, sessions, assignments, progressRows] = await Promise.all([
    db.enrollment.findMany({ where: { studentId, status: "ACTIVE" }, include: { cohort: { include: { course: { select: { title: true, modules: { select: { lessons: { where: { status: "PUBLISHED" }, select: { id: true } } } } } } } } } }),
    db.liveSession.findMany({
      where: { endsAt: { gte: now }, status: { not: "CANCELLED" }, cohort: { enrollments: { some: { studentId, status: "ACTIVE" } } } },
      orderBy: { startsAt: "asc" },
      take: 8,
      include: { cohort: { include: { course: { select: { title: true } } } } },
    }),
    db.assignment.findMany({
      where: { status: { in: ["PUBLISHED", "OPEN", "CLOSED", "GRADING", "GRADED", "RELEASED"] }, cohort: { enrollments: { some: { studentId, status: "ACTIVE" } } } },
      orderBy: { dueAt: "asc" },
      include: { submissions: { where: { studentId }, orderBy: { version: "desc" }, take: 1 } },
    }),
    db.lessonProgress.findMany({ where: { studentId, completedAt: { not: null } }, select: { lessonId: true } }),
  ]);
  const done = new Set(progressRows.map((p) => p.lessonId));
  const courses = enrollments.map((e) => {
    const ids = e.cohort.course.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const completed = ids.filter((id) => done.has(id)).length;
    return { enrollmentId: e.id, title: e.cohort.course.title, batch: e.cohort.name, total: ids.length, completed, percent: ids.length ? Math.round((completed / ids.length) * 100) : 0 };
  });
  return { courses, sessions, assignments };
}

/** Released grades only: draft grades never leave the instructor side. */
export async function releasedGrades(studentId: string) {
  const rows = await db.grade.findMany({
    where: { releasedAt: { not: null }, submission: { studentId } },
    orderBy: { releasedAt: "desc" },
    include: { submission: { include: { assignment: { select: { title: true, maxMarks: true, weight: true } } } } },
  });
  const items = rows.map((g) => ({
    id: g.id,
    title: g.submission.assignment.title,
    marks: Number(g.marks),
    maxMarks: Number(g.submission.assignment.maxMarks),
    weight: Number(g.submission.assignment.weight),
    feedback: g.feedback,
    released: true,
  }));
  return { items, overall: weightedPercent(items, true) };
}
