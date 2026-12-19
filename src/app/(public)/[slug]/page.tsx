import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { safeHref, parseBlocks, type Block } from "@/modules/cms/blocks";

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

function BlockView({ b }: { b: Block }) {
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
      return <div className="prose-cx space-y-4 text-lg leading-relaxed [&_a]:underline [&_h2]:text-2xl [&_h2]:font-black [&_li]:ml-6 [&_ul]:list-disc" dangerouslySetInnerHTML={{ __html: b.html }} />;
    case "cta":
      return (
        <section className="rounded-3xl bg-navy-800 p-8 text-white">
          <h2 className="text-2xl font-black">{b.heading}</h2><p className="mt-2 text-[#D5DAF5]">{b.body}</p>
          <Link href={safeHref(b.button.href)} className="btn-sun mt-4">{b.button.label}</Link>
        </section>
      );
    case "stats":
      return <dl className="grid gap-4 sm:grid-cols-3">{b.items.map((s) => <div key={s.label} className="rounded-2xl bg-teal-50 p-5"><dd className="text-3xl font-black text-navy-800">{s.value}</dd><dt className="text-navy-600">{s.label}</dt></div>)}</dl>;
    default:
      return null; // dynamic list blocks (courseGrid, faq, …) are rendered by their dedicated sections
  }
}
