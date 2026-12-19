import { toRichHtml } from "@/modules/cms/blocks";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { fmtDateTime, fmtPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  return db.course.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: {
      subject: true,
      modules: { where: { lessons: { some: { status: "PUBLISHED" } } }, orderBy: { position: "asc" }, include: { lessons: { where: { status: "PUBLISHED" }, orderBy: { position: "asc" }, select: { id: true, title: true } } } },
      instructors: { include: { instructor: { include: { user: { select: { name: true } } } } } },
      cohorts: { where: { startsOn: { gte: new Date() } }, orderBy: { startsOn: "asc" }, take: 4 },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await load((await params).slug);
  if (!c) return {};
  return {
    title: c.seoTitle ?? c.title,
    description: c.seoDescription ?? c.summary,
    alternates: { canonical: `/courses/${c.slug}` },
    openGraph: { title: c.seoTitle ?? c.title, description: c.seoDescription ?? c.summary },
  };
}

export default async function CourseDetail({ params }: { params: Promise<{ slug: string }> }) {
  const c = await load((await params).slug);
  if (!c) notFound();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://coalescexjr.com";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: c.title,
    description: c.summary,
    provider: { "@type": "Organization", name: "CoalesceX Jr", sameAs: appUrl },
    offers: { "@type": "Offer", price: c.price.toString(), priceCurrency: c.currency },
  };
  return (
    <div className="container-x py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="text-sm text-navy-600"><Link href="/courses">Courses</Link> / {c.title}</nav>
      <div className="mt-4 flex flex-wrap gap-10">
        <div className="min-w-[min(100%,420px)] flex-[2] space-y-8">
          <header className="space-y-3">
            <span className="rounded-full bg-sun-100 px-3 py-1 text-sm font-extrabold text-[#5B4300]">{c.subject.name}</span>
            <h1 className="text-4xl font-black text-navy-800">{c.title}</h1>
            <p className="text-xl text-navy-600">{c.summary}</p>
            <p className="font-bold text-navy-600">Ages {c.minAge} to {c.maxAge} · {c.level.toLowerCase()} · {c.durationWeeks} weeks · {c.deliveryMode.replace("_", " ").toLowerCase()}</p>
          </header>
          <section><h2 className="text-2xl font-black text-navy-800">About this course</h2><div className="mt-2 space-y-3 text-lg leading-relaxed [&_a]:underline [&_h2]:text-xl [&_h2]:font-black [&_h3]:font-extrabold [&_li]:ml-6 [&_ol]:list-decimal [&_ul]:list-disc" dangerouslySetInnerHTML={{ __html: toRichHtml(c.description) }} /></section>
          {c.outcomes.length > 0 && <section><h2 className="text-2xl font-black text-navy-800">What your child will learn</h2><ul className="mt-2 list-disc space-y-1 pl-6 text-lg">{c.outcomes.map((o) => <li key={o}>{o}</li>)}</ul></section>}
          {c.prerequisites.length > 0 && <section><h2 className="text-2xl font-black text-navy-800">Before you start</h2><ul className="mt-2 list-disc space-y-1 pl-6 text-lg">{c.prerequisites.map((o) => <li key={o}>{o}</li>)}</ul></section>}
          {c.modules.length > 0 && (
            <section><h2 className="text-2xl font-black text-navy-800">Syllabus</h2>
              <div className="mt-3 space-y-3">{c.modules.map((m) => (
                <details key={m.id} className="card px-5 py-4"><summary className="cursor-pointer font-extrabold text-navy-800">{m.title} <span className="font-normal text-navy-600">({m.lessons.length} lessons)</span></summary>
                  <ul className="mt-2 list-disc pl-6">{m.lessons.map((l) => <li key={l.id}>{l.title}</li>)}</ul></details>
              ))}</div>
            </section>
          )}
          {c.instructors.length > 0 && <section><h2 className="text-2xl font-black text-navy-800">Your instructor</h2><ul className="mt-2 space-y-1 text-lg">{c.instructors.map((i) => <li key={i.instructorId}><Link href={`/instructors/${i.instructor.slug}`} className="font-bold">{i.instructor.user.name}</Link>, {i.instructor.headline}</li>)}</ul></section>}
        </div>
        <aside className="h-fit min-w-[min(100%,300px)] flex-1 rounded-3xl border-2 border-[#E3E6F5] bg-navy-50 p-6 lg:sticky lg:top-6">
          <p className="text-3xl font-black text-navy-800">{fmtPrice(c.price.toString(), c.currency)}</p>
          <h2 className="mt-4 text-lg font-black text-navy-800">Upcoming batches</h2>
          {c.cohorts.length === 0 ? <p className="mt-1 text-navy-600">New dates coming soon.</p> : (
            <ul className="mt-2 space-y-2">{c.cohorts.map((b) => <li key={b.id} className="rounded-xl bg-white p-3"><strong>{b.name}</strong><br /><span className="text-navy-600">Starts {fmtDateTime(b.startsOn, b.timezone)}</span></li>)}</ul>
          )}
          <div className="mt-5 flex flex-col gap-3">
            <Link href={`/enroll/${c.slug}`} className="btn-primary">Enroll now</Link>
            <Link href={`/book-demo?course=${c.slug}`} className="btn-outline">Book a free demo</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
