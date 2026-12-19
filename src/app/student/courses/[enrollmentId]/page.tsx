import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { Empty } from "@/components/layout/PortalShell";

export default async function StudentCourse({ params }: { params: Promise<{ enrollmentId: string }> }) {
  const user = await requirePortal("student");
  const id = z.string().uuid().safeParse((await params).enrollmentId);
  if (!id.success) notFound();
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!profile) notFound();
  // Own, active enrollment only. Published modules and lessons only.
  const enrollment = await db.enrollment.findFirst({
    where: { id: id.data, studentId: profile.id, status: "ACTIVE" },
    include: { cohort: { include: { course: { select: { title: true, modules: { orderBy: { position: "asc" }, include: { lessons: { where: { status: "PUBLISHED" }, orderBy: { position: "asc" }, select: { id: true, title: true, type: true, durationSec: true } } } } } } } } },
  });
  if (!enrollment) notFound();
  const done = new Set((await db.lessonProgress.findMany({ where: { studentId: profile.id, completedAt: { not: null } }, select: { lessonId: true } })).map((p) => p.lessonId));
  const modules = enrollment.cohort.course.modules.filter((m) => m.lessons.length > 0);
  return (
    <>
      <p><Link href="/student">← My courses</Link></p>
      <h1 className="text-3xl font-black text-navy-800">{enrollment.cohort.course.title}</h1>
      {modules.length === 0 ? <Empty title="Lessons are coming soon" hint="Your instructor has not published any lessons yet." /> : modules.map((m) => (
        <section key={m.id} className="card p-5">
          <h2 className="text-xl font-black text-navy-800">{m.title}</h2>
          <ol className="mt-3 divide-y divide-[#E3E6F5]">
            {m.lessons.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-3">
                <Link href={`/student/courses/${enrollment.id}/lessons/${l.id}`} className="font-bold">{l.title}</Link>
                <span className="text-sm text-navy-600">{l.durationSec ? `${Math.ceil(l.durationSec / 60)} min · ` : ""}{done.has(l.id) ? "Done" : "Not done yet"}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}
