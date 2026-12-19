import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { ActionForm } from "@/components/forms/ActionForm";
import { CurriculumEditor } from "@/components/learning/CurriculumEditor";
import { canAuthorCourse } from "@/modules/access";
import { setCourseStatus } from "@/modules/courses/actions";

export default async function AuthorCourse({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePortal("instructor");
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) notFound();
  // Not assigned to this course: same response as a course that does not exist.
  if (!(await canAuthorCourse(user, id.data))) notFound();
  const course = await db.course.findUnique({ where: { id: id.data }, select: { id: true, title: true, status: true } });
  if (!course) notFound();

  return (
    <>
      <p><Link href="/instructor/courses">← Your courses</Link></p>
      <h1 className="text-3xl font-black text-navy-800">{course.title}</h1>
      <p className="font-bold">Course status: {course.status.toLowerCase()}</p>
      {course.status === "DRAFT" && (
        <ActionForm action={setCourseStatus} submitLabel="Submit course for review" className="space-y-2">
          <input type="hidden" name="courseId" value={course.id} /><input type="hidden" name="status" value="REVIEW" />
        </ActionForm>
      )}
      {course.status === "REVIEW" && <p className="rounded-2xl bg-sun-100 p-4">Submitted. An administrator will review and publish it.</p>}
      <CurriculumEditor courseId={course.id} role={user.role} />
    </>
  );
}
