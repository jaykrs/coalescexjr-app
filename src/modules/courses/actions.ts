"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma, type LessonType } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { canAuthorCourse } from "@/modules/access";
import { htmlToText, sanitizeRichText } from "@/modules/cms/blocks";
import type { ActionResult } from "@/modules/learning/actions";
import { notifyRoles } from "@/modules/notifications/notify";
import { T } from "@/modules/notifications/templates";
import { canChangeStatus, isAdminRole, publishBlockers, safeExternalUrl, slugify, splitLines, swapTarget, type Status } from "./rules";

const fail = (error: string): ActionResult => ({ ok: false, error });
const uuid = z.string().uuid();
const STATUS = z.enum(["DRAFT", "REVIEW", "PUBLISHED", "ARCHIVED"]);

async function adminFor(permission: "courses:manage") {
  const u = await getCurrentUser();
  return u && can(u.role, permission) ? u : null;
}

async function authorFor(courseId: string) {
  const u = await getCurrentUser();
  if (!u || !(can(u.role, "courses:author") || can(u.role, "courses:manage"))) return null;
  return (await canAuthorCourse(u, courseId)) ? u : null;
}

function refresh(courseId: string) {
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath(`/instructor/courses/${courseId}`);
  revalidatePath("/courses", "layout");
  revalidatePath("/sitemap.xml");
}

// ───────── Course (admin) ─────────

const courseSchema = z.object({
  title: z.string().trim().min(3, "Give the course a title.").max(120),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  subjectId: uuid,
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  deliveryMode: z.enum(["LIVE_ONLINE", "RECORDED", "HYBRID"]),
  minAge: z.coerce.number().int().min(3).max(18),
  maxAge: z.coerce.number().int().min(3).max(18),
  durationWeeks: z.coerce.number().int().min(1).max(104),
  price: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/, "Price like 4999 or 4999.50"),
  summary: z.string().trim().min(10, "Add a short summary (at least 10 characters).").max(300),
  description: z.string().max(20000, "The description is too long."),
  outcomes: z.string().max(3000).default(""),
  prerequisites: z.string().max(2000).default(""),
  gradeIds: z.array(uuid).default([]),
});

function parseCourse(fd: FormData) {
  return courseSchema.safeParse({ ...Object.fromEntries(fd), gradeIds: fd.getAll("gradeIds") });
}

export async function createCourse(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminFor("courses:manage");
  if (!admin) return fail("Only administrators can create courses.");
  const p = parseCourse(fd);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Please check the form.");
  const d = { ...p.data, description: sanitizeRichText(p.data.description) };
  if (htmlToText(d.description).length < 10) return fail("Add a description (at least a sentence).");
  if (d.maxAge < d.minAge) return fail("Maximum age must not be below minimum age.");
  const slug = slugify(d.slug || d.title);
  if (!slug) return fail("Could not make a URL from that title.");
  try {
    const course = await db.course.create({
      data: {
        slug, title: d.title, subjectId: d.subjectId, level: d.level, deliveryMode: d.deliveryMode, minAge: d.minAge, maxAge: d.maxAge,
        durationWeeks: d.durationWeeks, price: d.price, summary: d.summary, description: d.description,
        outcomes: splitLines(d.outcomes), prerequisites: splitLines(d.prerequisites), status: "DRAFT",
        grades: { create: d.gradeIds.map((gradeId) => ({ gradeId })) },
      },
    });
    await audit(admin.id, "course.create", "Course", course.id);
    redirect(`/admin/courses/${course.id}`);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return fail("A course with this URL already exists. Change the URL slug.");
    throw e; // includes the redirect
  }
}

export async function updateCourse(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminFor("courses:manage");
  if (!admin) return fail("Only administrators can edit course details.");
  const courseId = uuid.safeParse(fd.get("courseId"));
  const p = parseCourse(fd);
  if (!courseId.success || !p.success) return fail(p.success ? "Invalid course." : p.error.issues[0]?.message ?? "Please check the form.");
  const d = { ...p.data, description: sanitizeRichText(p.data.description) };
  if (htmlToText(d.description).length < 10) return fail("Add a description (at least a sentence).");
  if (d.maxAge < d.minAge) return fail("Maximum age must not be below minimum age.");
  // Slug is fixed after creation so published links never break.
  await db.$transaction([
    db.courseGrade.deleteMany({ where: { courseId: courseId.data } }),
    db.course.update({
      where: { id: courseId.data },
      data: {
        title: d.title, subjectId: d.subjectId, level: d.level, deliveryMode: d.deliveryMode, minAge: d.minAge, maxAge: d.maxAge,
        durationWeeks: d.durationWeeks, price: d.price, summary: d.summary, description: d.description,
        outcomes: splitLines(d.outcomes), prerequisites: splitLines(d.prerequisites),
        grades: { create: d.gradeIds.map((gradeId) => ({ gradeId })) },
      },
    }),
  ]);
  await audit(admin.id, "course.update", "Course", courseId.data);
  refresh(courseId.data);
  return { ok: true, message: "Course details saved." };
}

/** Deletes a course only if nobody has enrolled or ordered it. Otherwise it must be archived, so families keep their records. */
export async function deleteCourse(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminFor("courses:manage");
  if (!admin) return fail("Only administrators can delete courses.");
  const id = uuid.safeParse(fd.get("courseId"));
  if (!id.success) return fail("Invalid course.");
  if (fd.get("confirm") !== "on") return fail("Tick the box to confirm you want to delete this course.");
  const course = await db.course.findUnique({ where: { id: id.data }, select: { id: true, slug: true } });
  if (!course) return fail("That course was already deleted.");
  const [enrollments, orders] = await Promise.all([db.enrollment.count({ where: { cohort: { courseId: id.data } } }), db.orderItem.count({ where: { cohort: { courseId: id.data } } })]);
  if (enrollments > 0 || orders > 0) return fail("Students have enrolled or ordered this course, so it cannot be deleted. Archive it instead to hide it from the website.");
  try {
    await db.$transaction([
      db.assignment.deleteMany({ where: { cohort: { courseId: id.data } } }),
      db.liveSession.deleteMany({ where: { cohort: { courseId: id.data } } }),
      db.cohortInstructor.deleteMany({ where: { cohort: { courseId: id.data } } }),
      db.cohort.deleteMany({ where: { courseId: id.data } }),
      db.courseGrade.deleteMany({ where: { courseId: id.data } }),
      db.courseInstructor.deleteMany({ where: { courseId: id.data } }),
      db.course.delete({ where: { id: id.data } }), // modules and lessons are removed with it
    ]);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003") return fail("This course still has linked records (for example attendance or messages), so it cannot be deleted. Archive it instead.");
    throw e;
  }
  await audit(admin.id, "course.delete", "Course", course.id);
  revalidatePath("/courses", "layout");
  revalidatePath("/sitemap.xml");
  redirect("/admin/courses?deleted=1");
}

export async function setCourseStatus(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({ courseId: uuid, status: STATUS }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Invalid request.");
  const user = await authorFor(p.data.courseId);
  if (!user) return fail("You cannot change this course.");
  const course = await db.course.findUnique({
    where: { id: p.data.courseId },
    include: { _count: { select: { instructors: true } }, modules: { select: { lessons: { where: { status: "PUBLISHED" }, select: { id: true } } } } },
  });
  if (!course) return fail("Course not found.");
  if (!canChangeStatus(user.role, course.status as Status, p.data.status)) return fail("You cannot make that change. Ask an administrator.");

  if (p.data.status === "PUBLISHED") {
    const blockers = publishBlockers({
      price: Number(course.price), instructors: course._count.instructors, title: course.title, summary: course.summary,
      publishedLessons: course.modules.reduce((n, m) => n + m.lessons.length, 0),
    });
    if (blockers.length) return fail(`Not ready to publish. ${blockers.join(" ")}`);
  }
  await db.course.update({ where: { id: course.id }, data: { status: p.data.status } });
  await audit(user.id, `course.${p.data.status.toLowerCase()}`, "Course", course.id);
  if (p.data.status === "REVIEW") await notifyRoles(["ADMIN", "SUPER_ADMIN"], T.courseSubmitted(course.title));
  refresh(course.id);
  return { ok: true, message: p.data.status === "PUBLISHED" ? "Published. It is now live on the website." : p.data.status === "REVIEW" ? "Submitted for review." : "Status updated." };
}

export async function assignInstructor(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminFor("courses:manage");
  if (!admin) return fail("Only administrators can assign instructors.");
  const p = z.object({ courseId: uuid, instructorId: uuid, remove: z.string().optional() }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Choose an instructor.");
  const { courseId, instructorId, remove } = p.data;
  if (remove) {
    await db.courseInstructor.deleteMany({ where: { courseId, instructorId } });
    await db.cohortInstructor.deleteMany({ where: { instructorId, cohort: { courseId } } });
  } else {
    const inst = await db.instructorProfile.findFirst({ where: { id: instructorId, verified: true } });
    if (!inst) return fail("Only verified instructors can be assigned.");
    await db.courseInstructor.upsert({ where: { courseId_instructorId: { courseId, instructorId } }, create: { courseId, instructorId }, update: {} });
    const cohorts = await db.cohort.findMany({ where: { courseId }, select: { id: true } });
    await db.cohortInstructor.createMany({ data: cohorts.map((c) => ({ cohortId: c.id, instructorId })), skipDuplicates: true });
  }
  await audit(admin.id, remove ? "course.instructor_remove" : "course.instructor_add", "Course", courseId, { instructorId });
  refresh(courseId);
  return { ok: true, message: remove ? "Instructor removed." : "Instructor assigned to the course and its batches." };
}

export async function createCohort(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminFor("courses:manage");
  if (!admin) return fail("Only administrators can create batches.");
  const p = z.object({
    courseId: uuid, name: z.string().trim().min(1).max(80), startsOn: z.coerce.date(), capacity: z.coerce.number().int().min(1).max(500),
    timezone: z.string().trim().min(1).max(60), enrollCloses: z.string().optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Please fill in the batch name, start date and capacity.");
  try {
    new Intl.DateTimeFormat("en", { timeZone: p.data.timezone });
  } catch {
    return fail("Unknown timezone.");
  }
  const closes = p.data.enrollCloses ? new Date(p.data.enrollCloses) : null;
  if (closes && Number.isNaN(closes.getTime())) return fail("Enrollment close date is not valid.");
  const instructors = await db.courseInstructor.findMany({ where: { courseId: p.data.courseId }, select: { instructorId: true } });
  const cohort = await db.cohort.create({
    data: { courseId: p.data.courseId, name: p.data.name, startsOn: p.data.startsOn, capacity: p.data.capacity, timezone: p.data.timezone, enrollCloses: closes, instructors: { create: instructors } },
  });
  await audit(admin.id, "cohort.create", "Cohort", cohort.id);
  refresh(p.data.courseId);
  return { ok: true, message: "Batch created." };
}

// ───────── Curriculum (admin or assigned instructor) ─────────

async function moduleCtx(moduleId: string) {
  const m = await db.courseModule.findUnique({ where: { id: moduleId }, include: { lessons: true } });
  if (!m) return null;
  const user = await authorFor(m.courseId);
  return user ? { user, module: m } : null;
}

async function lessonCtx(lessonId: string) {
  const l = await db.lesson.findUnique({ where: { id: lessonId }, include: { module: true } });
  if (!l) return null;
  const user = await authorFor(l.module.courseId);
  return user ? { user, lesson: l, courseId: l.module.courseId } : null;
}

/** Instructors cannot change content an admin has published or archived. */
const locked = (role: Parameters<typeof isAdminRole>[0], status: string) => !isAdminRole(role) && (status === "PUBLISHED" || status === "ARCHIVED");

export async function addModule(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({ courseId: uuid, title: z.string().trim().min(1, "Give the module a title.").max(120) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Invalid request.");
  const user = await authorFor(p.data.courseId);
  if (!user) return fail("You cannot change this course.");
  const last = await db.courseModule.aggregate({ where: { courseId: p.data.courseId }, _max: { position: true } });
  await db.courseModule.create({ data: { courseId: p.data.courseId, title: p.data.title, position: (last._max.position ?? 0) + 1, status: "DRAFT" } });
  refresh(p.data.courseId);
  return { ok: true, message: "Module added." };
}

export async function renameModule(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({ moduleId: uuid, title: z.string().trim().min(1).max(120) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Give the module a title.");
  const ctx = await moduleCtx(p.data.moduleId);
  if (!ctx) return fail("You cannot change this module.");
  await db.courseModule.update({ where: { id: ctx.module.id }, data: { title: p.data.title } });
  refresh(ctx.module.courseId);
  return { ok: true, message: "Renamed." };
}

async function swap(kind: "module" | "lesson", id: string, dir: "up" | "down"): Promise<ActionResult> {
  if (kind === "module") {
    const ctx = await moduleCtx(id);
    if (!ctx) return fail("You cannot change this module.");
    const siblings = await db.courseModule.findMany({ where: { courseId: ctx.module.courseId }, select: { id: true, position: true } });
    const other = swapTarget(siblings, id, dir);
    if (!other) return { ok: true };
    await db.$transaction([
      db.courseModule.update({ where: { id }, data: { position: -1 } }),
      db.courseModule.update({ where: { id: other.id }, data: { position: ctx.module.position } }),
      db.courseModule.update({ where: { id }, data: { position: other.position } }),
    ]);
    refresh(ctx.module.courseId);
  } else {
    const ctx = await lessonCtx(id);
    if (!ctx) return fail("You cannot change this lesson.");
    if (locked(ctx.user.role, ctx.lesson.status)) return fail("This lesson is published. Ask an administrator to reorder it.");
    const siblings = await db.lesson.findMany({ where: { moduleId: ctx.lesson.moduleId }, select: { id: true, position: true } });
    const other = swapTarget(siblings, id, dir);
    if (!other) return { ok: true };
    await db.$transaction([
      db.lesson.update({ where: { id }, data: { position: -1 } }),
      db.lesson.update({ where: { id: other.id }, data: { position: ctx.lesson.position } }),
      db.lesson.update({ where: { id }, data: { position: other.position } }),
    ]);
    refresh(ctx.courseId);
  }
  return { ok: true };
}

const moveSchema = z.object({ id: uuid, dir: z.enum(["up", "down"]) });
export async function moveModule(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = moveSchema.safeParse(Object.fromEntries(fd));
  return p.success ? swap("module", p.data.id, p.data.dir) : fail("Invalid request.");
}
export async function moveLesson(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = moveSchema.safeParse(Object.fromEntries(fd));
  return p.success ? swap("lesson", p.data.id, p.data.dir) : fail("Invalid request.");
}

export async function deleteModule(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const id = uuid.safeParse(fd.get("moduleId"));
  if (!id.success) return fail("Invalid request.");
  const ctx = await moduleCtx(id.data);
  if (!ctx) return fail("You cannot change this module.");
  if (ctx.module.lessons.some((l) => locked(ctx.user.role, l.status))) return fail("This module has published lessons. Ask an administrator to remove it.");
  await db.courseModule.delete({ where: { id: id.data } });
  await audit(ctx.user.id, "module.delete", "CourseModule", id.data);
  refresh(ctx.module.courseId);
  return { ok: true };
}

const lessonSchema = z.object({
  title: z.string().trim().min(1, "Give the lesson a title.").max(140),
  type: z.enum(["RICH_TEXT", "LINK", "VIDEO", "DOCUMENT"]),
  body: z.string().max(20000).optional(),
  externalUrl: z.string().trim().max(500).optional(),
  durationMin: z.coerce.number().int().min(0).max(600).optional().or(z.literal("").transform(() => undefined)),
});

/** Rich text needs a body; every other type needs an https link (files upload is a later feature). */
function lessonContent(d: z.infer<typeof lessonSchema>): { ok: true; body: string | null; externalUrl: string | null } | { ok: false; error: string } {
  if (d.type === "RICH_TEXT") {
    const body = sanitizeRichText(d.body ?? "").trim();
    return body ? { ok: true, body, externalUrl: null } : { ok: false, error: "Write the lesson text." };
  }
  const url = safeExternalUrl(d.externalUrl ?? "");
  return url ? { ok: true, body: d.body ? sanitizeRichText(d.body) : null, externalUrl: url } : { ok: false, error: "Enter a link that starts with https://" };
}

export async function addLesson(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const moduleId = uuid.safeParse(fd.get("moduleId"));
  const p = lessonSchema.safeParse(Object.fromEntries(fd));
  if (!moduleId.success || !p.success) return fail(p.success ? "Invalid module." : p.error.issues[0]?.message ?? "Please check the form.");
  const ctx = await moduleCtx(moduleId.data);
  if (!ctx) return fail("You cannot change this module.");
  const c = lessonContent(p.data);
  if (!c.ok) return fail(c.error);
  const last = await db.lesson.aggregate({ where: { moduleId: moduleId.data }, _max: { position: true } });
  await db.lesson.create({
    data: { moduleId: moduleId.data, title: p.data.title, type: p.data.type as LessonType, body: c.body, externalUrl: c.externalUrl, durationSec: p.data.durationMin ? p.data.durationMin * 60 : null, position: (last._max.position ?? 0) + 1, status: "DRAFT" },
  });
  refresh(ctx.module.courseId);
  return { ok: true, message: "Lesson added as a draft." };
}

export async function updateLesson(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const lessonId = uuid.safeParse(fd.get("lessonId"));
  const p = lessonSchema.safeParse(Object.fromEntries(fd));
  if (!lessonId.success || !p.success) return fail(p.success ? "Invalid lesson." : p.error.issues[0]?.message ?? "Please check the form.");
  const ctx = await lessonCtx(lessonId.data);
  if (!ctx) return fail("You cannot change this lesson.");
  if (locked(ctx.user.role, ctx.lesson.status)) return fail("This lesson is published. Ask an administrator to change it.");
  const c = lessonContent(p.data);
  if (!c.ok) return fail(c.error);
  await db.lesson.update({ where: { id: lessonId.data }, data: { title: p.data.title, type: p.data.type as LessonType, body: c.body, externalUrl: c.externalUrl, durationSec: p.data.durationMin ? p.data.durationMin * 60 : null } });
  refresh(ctx.courseId);
  return { ok: true, message: "Lesson saved." };
}

export async function setLessonStatus(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({ lessonId: uuid, status: STATUS }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Invalid request.");
  const ctx = await lessonCtx(p.data.lessonId);
  if (!ctx) return fail("You cannot change this lesson.");
  if (!canChangeStatus(ctx.user.role, ctx.lesson.status as Status, p.data.status)) return fail("You cannot make that change. Ask an administrator.");
  await db.lesson.update({ where: { id: ctx.lesson.id }, data: { status: p.data.status } });
  await audit(ctx.user.id, `lesson.${p.data.status.toLowerCase()}`, "Lesson", ctx.lesson.id);
  refresh(ctx.courseId);
  return { ok: true };
}

export async function deleteLesson(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const id = uuid.safeParse(fd.get("lessonId"));
  if (!id.success) return fail("Invalid request.");
  const ctx = await lessonCtx(id.data);
  if (!ctx) return fail("You cannot change this lesson.");
  if (locked(ctx.user.role, ctx.lesson.status)) return fail("This lesson is published. Ask an administrator to remove it.");
  await db.lesson.delete({ where: { id: id.data } });
  await audit(ctx.user.id, "lesson.delete", "Lesson", id.data);
  refresh(ctx.courseId);
  return { ok: true };
}
