import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CourseCard } from "@/components/public/CourseCard";
import { searchCourses } from "@/modules/courses/queries";

export type LandingKind = "subjects" | "classes" | "programs";

async function titleFor(kind: LandingKind, slug: string): Promise<string | null> {
  if (kind === "classes") return (await db.gradeLevel.findUnique({ where: { slug } }))?.name ?? null;
  return (await db.subject.findUnique({ where: { slug } }))?.name ?? null;
}

export async function landingMetadata(kind: LandingKind, slug: string): Promise<Metadata> {
  const t = await titleFor(kind, slug);
  return t ? { title: `${t} classes`, alternates: { canonical: `/${kind}/${slug}` } } : {};
}

/** Shared landing page: lists published courses for a subject, grade or program. */
export async function LandingPage({ kind, slug }: { kind: LandingKind; slug: string }) {
  const t = await titleFor(kind, slug);
  if (!t) notFound();
  const courses = await searchCourses(kind === "classes" ? { grade: slug } : { subject: slug });
  return (
    <div className="container-x py-12">
      <h1 className="text-4xl font-black text-navy-800">{t} classes</h1>
      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{courses.map((c, i) => <CourseCard key={c.slug} c={c} index={i} />)}</div>
      {courses.length === 0 && <p className="mt-6 text-lg text-navy-600">New classes are being planned. Book a demo and we will tell you first.</p>}
    </div>
  );
}
