"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { canAccessStudent, canManageCohort } from "@/modules/access";
import { findConflicts } from "@/modules/scheduling/conflicts";
import { notifyUser } from "@/modules/notifications/notify";
import { T } from "@/modules/notifications/templates";
import { marksValid, submissionTiming } from "@/modules/gradebook/calc";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
const fail = (error: string): ActionResult => ({ ok: false, error });

// ───────── Instructor: schedule a live session with conflict detection ─────────
const sessionSchema = z.object({
  cohortId: z.string().uuid(),
  title: z.string().trim().min(1).max(120),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  timezone: z.string().min(1).max(60),
  joinUrl: z.string().url().max(500).optional().or(z.literal("")),
  joinWindowMins: z.coerce.number().int().min(0).max(60).default(10),
});

export async function scheduleSession(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "sessions:manage")) return fail("You do not have permission to schedule classes.");

  const parsed = sessionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const d = parsed.data;
  if (d.endsAt <= d.startsAt) return fail("The class must end after it starts.");
  if (!(await canManageCohort(user, d.cohortId))) return fail("You are not assigned to this batch.");
  try {
    new Intl.DateTimeFormat("en", { timeZone: d.timezone });
  } catch {
    return fail("Unknown timezone.");
  }

  const instructor = await db.instructorProfile.findUnique({ where: { userId: user.id } });
  if (!instructor) return fail("Only instructors can schedule classes.");

  const [mine, cohortSessions] = await Promise.all([
    db.liveSession.findMany({ where: { instructorId: instructor.id, status: { not: "CANCELLED" }, startsAt: { lt: d.endsAt }, endsAt: { gt: d.startsAt } } }),
    db.liveSession.findMany({ where: { cohortId: d.cohortId, status: { not: "CANCELLED" }, startsAt: { lt: d.endsAt }, endsAt: { gt: d.startsAt } } }),
  ]);
  const clash = findConflicts(d, [...mine, ...cohortSessions]);
  if (clash.length > 0) return fail(`This overlaps with "${clash[0].title}". Pick a different time.`);

  const s = await db.liveSession.create({
    data: { cohortId: d.cohortId, instructorId: instructor.id, title: d.title, startsAt: d.startsAt, endsAt: d.endsAt, timezone: d.timezone, joinUrl: d.joinUrl || null, joinWindowMins: d.joinWindowMins },
  });
  await audit(user.id, "session.schedule", "LiveSession", s.id);
  revalidatePath("/instructor/sessions");
  return { ok: true, message: "Class scheduled." };
}

// ───────── Student: submit an assignment ─────────
const submitSchema = z.object({ assignmentId: z.string().uuid(), studentId: z.string().uuid(), text: z.string().trim().min(1).max(10000) });

export async function submitAssignment(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") return fail("Only students can submit assignments.");
  const parsed = submitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Please write your answer before submitting.");
  const { assignmentId, studentId, text } = parsed.data;
  if (!(await canAccessStudent(user, studentId))) return fail("Not allowed.");

  const assignment = await db.assignment.findFirst({
    where: { id: assignmentId, status: { in: ["PUBLISHED", "OPEN"] }, cohort: { enrollments: { some: { studentId, status: "ACTIVE" } } } },
  });
  if (!assignment) return fail("This assignment is not open for you.");

  const timing = submissionTiming(new Date(), assignment.dueAt, assignment.allowLate);
  if (timing === "REJECTED") return fail("The deadline has passed and late work is not accepted.");

  const previous = await db.assignmentSubmission.findFirst({ where: { assignmentId, studentId }, orderBy: { version: "desc" } });
  if (previous && !assignment.allowResubmit && previous.status !== "RETURNED") return fail("You have already submitted this assignment.");

  await db.assignmentSubmission.create({
    data: { assignmentId, studentId, text, version: (previous?.version ?? 0) + 1, status: timing === "LATE" ? "LATE" : "SUBMITTED" },
  });
  revalidatePath("/student/assignments");
  return { ok: true, message: "Submitted. Great work!" };
}

// ───────── Instructor: grade a submission (draft grade, hidden until release) ─────────
const gradeSchema = z.object({ submissionId: z.string().uuid(), marks: z.coerce.number(), feedback: z.string().trim().max(4000).optional() });

export async function gradeSubmission(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "grades:write")) return fail("You do not have permission to grade.");
  const parsed = gradeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Please enter valid marks.");

  const sub = await db.assignmentSubmission.findUnique({ where: { id: parsed.data.submissionId }, include: { assignment: true, grade: true } });
  if (!sub) return fail("Submission not found.");
  if (!(await canManageCohort(user, sub.assignment.cohortId))) return fail("This submission is not in one of your batches.");
  if (!marksValid(parsed.data.marks, Number(sub.assignment.maxMarks))) return fail(`Marks must be between 0 and ${sub.assignment.maxMarks}.`);

  await db.$transaction(async (tx) => {
    if (sub.grade) {
      await tx.gradeHistory.create({ data: { gradeId: sub.grade.id, oldMarks: sub.grade.marks, newMarks: parsed.data.marks, changedBy: user.id } });
      await tx.grade.update({ where: { id: sub.grade.id }, data: { marks: parsed.data.marks, feedback: parsed.data.feedback, graderId: user.id, gradedAt: new Date() } });
    } else {
      await tx.grade.create({ data: { submissionId: sub.id, marks: parsed.data.marks, feedback: parsed.data.feedback, graderId: user.id } });
    }
    await tx.assignmentSubmission.update({ where: { id: sub.id }, data: { status: "GRADED" } });
  });
  await audit(user.id, "grade.write", "AssignmentSubmission", sub.id, { marks: parsed.data.marks });
  revalidatePath("/instructor/grading");
  return { ok: true, message: "Grade saved (not visible to students until released)." };
}

// ───────── Instructor: release grades for an assignment ─────────
export async function releaseGrades(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "grades:release")) return fail("You do not have permission to release grades.");
  const assignmentId = z.string().uuid().safeParse(formData.get("assignmentId"));
  if (!assignmentId.success) return fail("Invalid assignment.");
  const a = await db.assignment.findUnique({ where: { id: assignmentId.data } });
  if (!a) return fail("Assignment not found.");
  if (!(await canManageCohort(user, a.cohortId))) return fail("Not your batch.");

  const released = await db.$transaction(async (tx) => {
    const r = await tx.grade.updateMany({ where: { submission: { assignmentId: a.id }, releasedAt: null }, data: { releasedAt: new Date() } });
    await tx.assignment.update({ where: { id: a.id }, data: { status: "RELEASED" } });
    return r.count;
  });
  await audit(user.id, "grade.release", "Assignment", a.id, { released });
  if (released > 0) {
    const grades = await db.grade.findMany({
      where: { submission: { assignmentId: a.id } },
      select: { submission: { select: { student: { select: { userId: true, parents: { select: { parent: { select: { userId: true } } } } } } } } },
    });
    const ids = new Set<string>();
    for (const g of grades) {
      const s = g.submission.student;
      if (s.userId) ids.add(s.userId);
      s.parents.forEach((p) => ids.add(p.parent.userId));
    }
    await Promise.all([...ids].map((id) => notifyUser(id, T.gradeReleased(a.title))));
  }
  revalidatePath("/instructor/grading");
  return { ok: true, message: `Released ${released} grade${released === 1 ? "" : "s"}.` };
}

// ───────── Student: mark a lesson complete ─────────
export async function markLessonComplete(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") return fail("Please sign in again.");
  const lessonId = z.string().uuid().safeParse(formData.get("lessonId"));
  if (!lessonId.success) return fail("That lesson was not found.");
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!profile) return fail("Your learning profile is not set up yet.");
  // The lesson must be published and belong to a course the student is actively enrolled in.
  const lesson = await db.lesson.findFirst({
    where: { id: lessonId.data, status: "PUBLISHED", module: { course: { cohorts: { some: { enrollments: { some: { studentId: profile.id, status: "ACTIVE" } } } } } } },
    select: { id: true },
  });
  if (!lesson) return fail("That lesson is not available to you.");
  await db.lessonProgress.upsert({
    where: { studentId_lessonId: { studentId: profile.id, lessonId: lesson.id } },
    create: { studentId: profile.id, lessonId: lesson.id, completedAt: new Date() },
    update: { completedAt: new Date() },
  });
  revalidatePath("/student");
  return { ok: true, message: "Marked as done." };
}
