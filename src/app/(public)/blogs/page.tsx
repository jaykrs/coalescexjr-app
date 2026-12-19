import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Blog", alternates: { canonical: "/blogs" } };

export default async function Blogs() {
  const posts = await db.blogPost.findMany({ where: { status: "PUBLISHED", publishedAt: { lte: new Date() } }, orderBy: { publishedAt: "desc" }, take: 30 });
  return (
    <div className="container-x py-12">
      <h1 className="text-4xl font-black text-navy-800">Blog</h1>
      {posts.length === 0 ? <p className="mt-6 text-lg text-navy-600">No posts yet. Check back soon.</p> : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">{posts.map((p) => (
          <article key={p.id} className="card p-6"><h2 className="text-2xl font-black text-navy-800"><Link href={`/blogs/${p.slug}`}>{p.title}</Link></h2><p className="mt-2 text-navy-600">{p.excerpt}</p></article>
        ))}</div>
      )}
    </div>
  );
}
