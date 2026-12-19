import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { fmtDateTime } from "@/lib/format";
import { ActionForm } from "@/components/forms/ActionForm";
import { CourseDetailsFields } from "@/components/learning/CourseDetailsFields";
import { CurriculumEditor } from "@/components/learning/CurriculumEditor";
import { assignInstructor, createCohort, deleteCourse, setCourseStatus, updateCourse } from "@/modules/courses/actions";
import { publishBlockers } from "@/modules/courses/rules";

export default async function EditCourse({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePortal("admin");
  if (!can(user.role, "courses:manage")) redirect("/admin");
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const [course, subjects, grades, verified] = await Promise.all([
    db.course.findUnique({
      where: { id: id.data },
      include: {
        grades: true,
        instructors: { include: { instructor: { include: { user: { select: { name: true } } } } } },
        cohorts: { orderBy: { startsOn: "asc" }, include: { _count: { select: { enrollments: { where: { status: { in: ["ACTIVE", "PENDING_PAYMENT"] } } } } } } },
        modules: { select: { lessons: { where: { status: "PUBLISHED" }, select: { id: true } } } },
      },
    }),
    db.subject.findMany({ orderBy: { name: "asc" } }),
    db.gradeLevel.findMany({ orderBy: { sortOrder: "asc" } }),
    db.instructorProfile.findMany({ where: { verified: true }, include: { user: { select: { name: true } } } }),
  ]);
  if (!course) notFound();

  const blockers = publishBlockers({
    price: Number(course.price), instructors: course.instructors.length, title: course.title, summary: course.summary,
    publishedLessons: course.modules.reduce((n, m) => n + m.lessons.length, 0),
  });
  const assignedIds = new Set(course.instructors.map((i) => i.instructorId));
  const statusBtn = (status: string, label: string) => (
    <ActionForm action={setCourseStatus} quiet submitLabel={label} className="flex"><input type="hidden" name="courseId" value={course.id} /><input type="hidden" name="status" value={status} /></ActionForm>
  );

  return (
    <>
      <p><Link href="/admin/courses">← All courses</Link></p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black text-navy-800">{course.title}</h1>
        <p className="font-bold">Status: {course.status.toLowerCase()}</p>
      </div>

      <section className="space-y-3 rounded-2xl border-2 border-[#E3E6F5] bg-white p-5" aria-labelledby="publishing">
        <h2 id="publishing" className="text-xl font-black text-navy-800">Publishing</h2>
        {course.status !== "PUBLISHED" && (blockers.length === 0 ? <p className="font-bold text-teal-600">Ready to publish.</p> : <ul className="list-disc pl-6 text-[#7A1F13]">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>)}
        {course.status === "PUBLISHED" && <p>Live at <Link href={`/courses/${course.slug}`}>/courses/{course.slug}</Link></p>}
        <div className="flex flex-wrap gap-3">
          {course.status !== "PUBLISHED" && statusBtn("PUBLISHED", "Publish course")}
          {course.status === "PUBLISHED" && statusBtn("DRAFT", "Unpublish")}
          {course.status === "REVIEW" && statusBtn("DRAFT", "Send back to draft")}
          {course.status !== "ARCHIVED" && statusBtn("ARCHIVED", "Archive")}
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border-2 border-[#E3E6F5] bg-white p-5" aria-labelledby="instructors">
        <h2 id="instructors" className="text-xl font-black text-navy-800">Instructors</h2>
        {course.instructors.length === 0 ? <p className="text-navy-600">No instructor assigned yet.</p> : (
          <ul className="space-y-2">{course.instructors.map((i) => (
            <li key={i.instructorId} className="flex flex-wrap items-center gap-3"><span className="font-bold">{i.instructor.user.name}</span>
              <ActionForm action={assignInstructor} quiet submitLabel="Remove" ariaLabel={`Remove ${i.instructor.user.name}`} className="flex"><input type="hidden" name="courseId" value={course.id} /><input type="hidden" name="instructorId" value={i.instructorId} /><input type="hidden" name="remove" value="1" /></ActionForm></li>
          ))}</ul>
        )}
        <ActionForm action={assignInstructor} submitLabel="Assign" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="courseId" value={course.id} />
          <div><label className="label" htmlFor="instructorId">Add a verified instructor</label>
            <select id="instructorId" name="instructorId" required className="input min-w-[240px]" defaultValue="">
              <option value="" disabled>Select</option>{verified.filter((v) => !assignedIds.has(v.id)).map((v) => <option key={v.id} value={v.id}>{v.user.name}</option>)}
            </select></div>
        </ActionForm>
      </section>

      <section className="space-y-3 rounded-2xl border-2 border-[#E3E6F5] bg-white p-5" aria-labelledby="batches">
        <h2 id="batches" className="text-xl font-black text-navy-800">Batches</h2>
        {course.cohorts.length === 0 ? <p className="text-navy-600">No batches yet. Parents can enroll only into a batch.</p> : (
          <ul className="space-y-1">{course.cohorts.map((c) => <li key={c.id}><strong>{c.name}</strong> · starts {fmtDateTime(c.startsOn, c.timezone)} · {c._count.enrollments}/{c.capacity} seats taken or held</li>)}</ul>
        )}
        <details><summary className="cursor-pointer font-bold text-teal-600">+ Create a batch</summary>
          <ActionForm action={createCohort} submitLabel="Create batch" className="mt-3 max-w-xl space-y-3">
            <input type="hidden" name="courseId" value={course.id} />
            <div><label className="label" htmlFor="cname">Batch name</label><input id="cname" name="name" required maxLength={80} className="input" placeholder="Weekend batch, Jan 2027" /></div>
            <div><label className="label" htmlFor="startsOn">Starts (UTC, e.g. 2027-01-09T04:30:00Z)</label><input id="startsOn" name="startsOn" required className="input" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label" htmlFor="capacity">Seats</label><input id="capacity" name="capacity" type="number" min={1} max={500} required defaultValue={12} className="input" /></div>
              <div><label className="label" htmlFor="tz">Timezone</label><input id="tz" name="timezone" required defaultValue="Asia/Kolkata" className="input" /></div>
            </div>
            <div><label className="label" htmlFor="enrollCloses">Enrollment closes (optional, UTC)</label><input id="enrollCloses" name="enrollCloses" className="input" /></div>
          </ActionForm>
        </details>
      </section>

      <CurriculumEditor courseId={course.id} role={user.role} />

      <section className="max-w-3xl rounded-2xl border-2 border-[#E3E6F5] bg-white p-6" aria-labelledby="details">
        <h2 id="details" className="mb-3 text-xl font-black text-navy-800">Course details</h2>
        <ActionForm action={updateCourse} submitLabel="Save details">
          <input type="hidden" name="courseId" value={course.id} />
          <CourseDetailsFields subjects={subjects} grades={grades} course={{ ...course, price: course.price.toString(), gradeIds: course.grades.map((g) => g.gradeId) }} />
        </ActionForm>
      </section>

      <section className="max-w-3xl rounded-2xl border-2 border-[#F2C4BE] bg-white p-6" aria-labelledby="danger">
        <h2 id="danger" className="text-xl font-black text-[#B42318]">Delete this course</h2>
        <p className="mb-3 text-navy-600">Only possible while nobody has enrolled or ordered it. Otherwise archive it to hide it from the website.</p>
        <ActionForm action={deleteCourse} submitLabel="Delete course" className="space-y-3">
          <input type="hidden" name="courseId" value={course.id} />
          <label className="flex items-center gap-2"><input type="checkbox" name="confirm" className="h-5 w-5" /> Yes, delete this course permanently</label>
        </ActionForm>
      </section>
    </>
  );
}
