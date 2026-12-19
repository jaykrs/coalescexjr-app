import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { CourseCard } from "@/components/public/CourseCard";
import { searchCourses } from "@/modules/courses/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Courses", description: "Browse live classes by grade, subject and level.", alternates: { canonical: "/courses" } };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function CoursesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const filters = { q: one(sp.q)?.slice(0, 80), subject: one(sp.subject), level: one(sp.level), grade: one(sp.grade), sort: one(sp.sort) };
  const [courses, subjects, grades] = await Promise.all([
    searchCourses(filters),
    db.subject.findMany({ orderBy: { name: "asc" } }),
    db.gradeLevel.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  return (
    <div className="container-x py-12">
      <h1 className="text-4xl font-black text-navy-800">Courses</h1>
      <p className="mt-2 text-lg text-navy-600">Live classes for Grades 1 to 10.</p>

      <form method="get" role="search" className="mt-8 grid gap-4 rounded-3xl bg-navy-50 p-5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2"><label htmlFor="q" className="label">Search</label><input id="q" name="q" defaultValue={filters.q} className="input" placeholder="e.g. Python" /></div>
        <div><label htmlFor="subject" className="label">Subject</label>
          <select id="subject" name="subject" defaultValue={filters.subject ?? ""} className="input"><option value="">All</option>{subjects.map((s) => <option key={s.id} value={s.slug}>{s.name}</option>)}</select></div>
        <div><label htmlFor="grade" className="label">Grade</label>
          <select id="grade" name="grade" defaultValue={filters.grade ?? ""} className="input"><option value="">All</option>{grades.map((g) => <option key={g.id} value={g.slug}>{g.name}</option>)}</select></div>
        <div><label htmlFor="level" className="label">Level</label>
          <select id="level" name="level" defaultValue={filters.level ?? ""} className="input"><option value="">All</option><option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option></select></div>
        <div><label htmlFor="sort" className="label">Sort by</label>
          <select id="sort" name="sort" defaultValue={filters.sort ?? ""} className="input"><option value="">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select></div>
        <div className="flex items-end gap-3 lg:col-span-2"><button className="btn-primary" type="submit">Apply filters</button><Link href="/courses" className="btn-outline">Clear</Link></div>
      </form>

      <p className="mt-6 font-bold text-navy-600" aria-live="polite">{courses.length} {courses.length === 1 ? "course" : "courses"} found</p>
      {courses.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-sun-100 p-10 text-center"><p className="text-xl font-black text-navy-800">No courses match yet</p><p className="mt-2 text-navy-600">Try clearing a filter, or <Link href="/book-demo" className="font-bold underline">tell us what you are looking for</Link>.</p></div>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{courses.map((c, i) => <CourseCard key={c.slug} c={c} index={i} />)}</div>
      )}
    </div>
  );
}
