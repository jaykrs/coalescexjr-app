import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://coalescexjr.com";
  const [courses, posts, events, pages, instructors] = await Promise.all([
    db.course.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } }),
    db.blogPost.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, publishedAt: true } }),
    db.event.findMany({ where: { status: "PUBLISHED" }, select: { slug: true } }),
    db.cmsPage.findMany({ where: { status: "PUBLISHED", noIndex: false }, select: { slug: true, updatedAt: true } }),
    db.instructorProfile.findMany({ where: { verified: true }, select: { slug: true } }),
  ]);
  const fixed = ["", "/courses", "/instructors", "/events", "/blogs", "/book-demo", "/contact"].map((p) => ({ url: `${base}${p}` }));
  return [
    ...fixed,
    ...courses.map((c) => ({ url: `${base}/courses/${c.slug}`, lastModified: c.updatedAt })),
    ...posts.map((p) => ({ url: `${base}/blogs/${p.slug}`, lastModified: p.publishedAt ?? undefined })),
    ...events.map((e) => ({ url: `${base}/events/${e.slug}` })),
    ...instructors.map((i) => ({ url: `${base}/instructors/${i.slug}` })),
    ...pages.map((p) => ({ url: `${base}/${p.slug}`, lastModified: p.updatedAt })),
  ];
}
