import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { sanitizeRichText } from "@/modules/cms/blocks";

export const dynamic = "force-dynamic";

const load = (slug: string) => db.blogPost.findFirst({ where: { slug, status: "PUBLISHED", publishedAt: { lte: new Date() } } });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: p.title, description: p.excerpt, alternates: { canonical: `/blogs/${p.slug}` } } : {};
}

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const jsonLd = { "@context": "https://schema.org", "@type": "Article", headline: p.title, datePublished: p.publishedAt?.toISOString(), author: { "@type": "Person", name: p.authorName } };
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-5 py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h1 className="text-4xl font-black text-navy-800">{p.title}</h1>
      <p className="text-navy-600">By {p.authorName}</p>
      <div className="space-y-4 text-lg leading-relaxed [&_a]:underline [&_h2]:text-2xl [&_h2]:font-black [&_li]:ml-6 [&_ul]:list-disc" dangerouslySetInnerHTML={{ __html: sanitizeRichText(p.body) }} />
    </article>
  );
}
