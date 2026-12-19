import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { ActionForm } from "@/components/forms/ActionForm";
import { sanitizeRichText } from "@/modules/cms/blocks";
import { markLessonComplete } from "@/modules/learning/actions";

export default async function LessonPage({ params }: { params: Promise<{ enrollmentId: string; lessonId: string }> }) {
  const user = await requirePortal("student");
  const p = await params;
  const ids = z.object({ enrollmentId: z.string().uuid(), lessonId: z.string().uuid() }).safeParse(p);
  if (!ids.success) notFound();
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!profile) notFound();
  const enrollment = await db.enrollment.findFirst({ where: { id: ids.data.enrollmentId, studentId: profile.id, status: "ACTIVE" }, select: { id: true, cohort: { select: { courseId: true } } } });
  if (!enrollment) notFound();
  const lesson = await db.lesson.findFirst({ where: { id: ids.data.lessonId, status: "PUBLISHED", module: { courseId: enrollment.cohort.courseId } } });
  if (!lesson) notFound();
  const progress = await db.lessonProgress.findUnique({ where: { studentId_lessonId: { studentId: profile.id, lessonId: lesson.id } } });
  return (
    <>
      <p><Link href={`/student/courses/${enrollment.id}`}>← Lessons</Link></p>
      <h1 className="text-3xl font-black text-navy-800">{lesson.title}</h1>
      {lesson.body && <div className="card prose max-w-none p-6" dangerouslySetInnerHTML={{ __html: sanitizeRichText(lesson.body) }} />}
      {lesson.externalUrl && <p><a className="btn-primary" href={lesson.externalUrl} target="_blank" rel="noopener noreferrer">Open {lesson.type.toLowerCase().replace("_", " ")} (opens in a new tab)</a></p>}
      {progress?.completedAt ? <p className="font-bold text-teal-600">You finished this lesson.</p> : (
        <ActionForm action={markLessonComplete} submitLabel="Mark as done"><input type="hidden" name="lessonId" value={lesson.id} /></ActionForm>
      )}
    </>
  );
}
