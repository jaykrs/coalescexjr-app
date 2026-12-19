import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { safeHref, parseBlocks, sanitizeRichText, type Block } from "@/modules/cms/blocks";
import { CourseCard } from "@/components/public/CourseCard";
import { featuredCourses } from "@/modules/courses/queries";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  return db.cmsPage.findFirst({
    where: { slug, OR: [{ status: "PUBLISHED" }, { status: "SCHEDULED", publishAt: { lte: new Date() } }] },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return {};
  return {
    title: p.seoTitle ?? p.title,
    description: p.seoDescription ?? undefined,
    alternates: { canonical: p.canonicalUrl ?? `/${p.slug}` },
    robots: p.noIndex ? { index: false, follow: false } : undefined,
  };
}

/** Renders CMS pages (about, faq, policies, landing pages) from validated blocks only. */
export default async function CmsPage({ params }: { params: Promise<{ slug: string }> }) {
  const page = await load((await params).slug);
  if (!page) notFound();
  let blocks: Block[] = [];
  try {
    blocks = parseBlocks(page.blocks);
  } catch {
    blocks = [];
  }
  return (
    <article className="container-x max-w-4xl space-y-10 py-14">
      <h1 className="text-4xl font-black text-navy-800">{page.title}</h1>
      {blocks.map((b, i) => <BlockView key={i} b={b} />)}
    </article>
  );
}

async function BlockView({ b }: { b: Block }) {
  switch (b.type) {
    case "hero":
      return (
        <section className="rounded-3xl bg-navy-50 p-8">
          <h2 className="text-3xl font-black text-navy-800">{b.heading}</h2>
          <p className="mt-2 text-lg text-navy-600">{b.subheading}</p>
          <div className="mt-4 flex gap-3">
            {b.primary && <Link href={safeHref(b.primary.href)} className="btn-primary">{b.primary.label}</Link>}
            {b.secondary && <Link href={safeHref(b.secondary.href)} className="btn-outline">{b.secondary.label}</Link>}
          </div>
        </section>
      );
    case "richText":
      // HTML was sanitized on save (parseBlocks) and is allowlisted again here via the same function.
      return <div className="prose-cx space-y-4 text-lg leading-relaxed [&_a]:underline [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_h2]:text-2xl [&_h2]:font-black [&_h3]:text-xl [&_h3]:font-extrabold [&_li]:ml-6 [&_ol]:list-decimal [&_ul]:list-disc" dangerouslySetInnerHTML={{ __html: sanitizeRichText(b.html) }} />;
    case "cta":
      return (
        <section className="rounded-3xl bg-navy-800 p-8 text-white">
          <h2 className="text-2xl font-black">{b.heading}</h2><p className="mt-2 text-[#D5DAF5]">{b.body}</p>
          <Link href={safeHref(b.button.href)} className="btn-sun mt-4">{b.button.label}</Link>
        </section>
      );
    case "stats":
      return <dl className="grid gap-4 sm:grid-cols-3">{b.items.map((s) => <div key={s.label} className="rounded-2xl bg-teal-50 p-5"><dd className="text-3xl font-black text-navy-800">{s.value}</dd><dt className="text-navy-600">{s.label}</dt></div>)}</dl>;
    case "courseGrid": {
      const courses = await featuredCourses(b.limit);
      return courses.length === 0 ? null : <section><h2 className="mb-4 text-2xl font-black text-navy-800">{b.heading}</h2><div className="grid gap-5 md:grid-cols-3">{courses.map((c, i) => <CourseCard key={c.slug} c={c} index={i} />)}</div></section>;
    }
    case "instructorGrid": {
      const people = await db.instructorProfile.findMany({ where: { verified: true }, orderBy: [{ featured: "desc" }, { createdAt: "asc" }], take: b.limit, include: { user: { select: { name: true } } } });
      return people.length === 0 ? null : <section><h2 className="mb-4 text-2xl font-black text-navy-800">{b.heading}</h2><ul className="grid gap-4 sm:grid-cols-2">{people.map((i) => <li key={i.id} className="card p-5"><Link href={`/instructors/${i.slug}`} className="text-lg font-black">{i.user.name}</Link><p className="text-navy-600">{i.headline}</p></li>)}</ul></section>;
    }
    case "testimonials": {
      const items = await db.testimonial.findMany({ where: { published: true, consentGiven: true }, take: 6 });
      return items.length === 0 ? null : <section><h2 className="mb-4 text-2xl font-black text-navy-800">{b.heading}</h2><div className="grid gap-4 sm:grid-cols-2">{items.map((t) => <figure key={t.id} className="card p-5"><blockquote>{t.quote}</blockquote><figcaption className="mt-2 font-bold">{t.parentName}</figcaption></figure>)}</div></section>;
    }
    case "faq": {
      const items = await db.faq.findMany({ where: { published: true }, orderBy: { position: "asc" }, take: 30 });
      return items.length === 0 ? null : <section><h2 className="mb-4 text-2xl font-black text-navy-800">{b.heading}</h2><div className="space-y-3">{items.map((f) => <details key={f.id} className="card p-4"><summary className="cursor-pointer font-extrabold">{f.question}</summary><p className="mt-2">{f.answer}</p></details>)}</div></section>;
    }
    case "eventList": {
      const items = await db.event.findMany({ where: { status: "PUBLISHED", startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" }, take: 6 });
      return items.length === 0 ? null : <section><h2 className="mb-4 text-2xl font-black text-navy-800">{b.heading}</h2><ul className="space-y-3">{items.map((e) => <li key={e.id} className="card p-4"><Link href={`/events/${e.slug}`} className="font-black">{e.title}</Link> <span className="text-navy-600">· {e.startsAt.toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: e.timezone })}</span></li>)}</ul></section>;
    }
  }
}
