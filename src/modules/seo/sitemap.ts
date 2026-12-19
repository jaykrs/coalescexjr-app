import { db } from "@/lib/db";

export type SiteEntry = { path: string; label: string; lastModified?: Date; priority: number; changeFrequency: "daily" | "weekly" | "monthly" };
export type SiteGroup = { title: string; items: SiteEntry[] };

/**
 * Single source for both /sitemap.xml and the human-readable /site-map page.
 * Only public, published, indexable content is listed. Thin listing pages (a subject or grade with no published course) are left out.
 */
export async function siteGroups(): Promise<SiteGroup[]> {
  const [courses, posts, events, pages, instructors, subjects, grades] = await Promise.all([
    db.course.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, title: true, updatedAt: true }, orderBy: { title: "asc" } }),
    db.blogPost.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, title: true, publishedAt: true, createdAt: true }, orderBy: { publishedAt: "desc" } }),
    db.event.findMany({ where: { status: "PUBLISHED", startsAt: { gte: new Date() } }, select: { slug: true, title: true }, orderBy: { startsAt: "asc" } }),
    db.cmsPage.findMany({ where: { OR: [{ status: "PUBLISHED" }, { status: "SCHEDULED", publishAt: { lte: new Date() } }], noIndex: false }, select: { slug: true, title: true, updatedAt: true }, orderBy: { title: "asc" } }),
    db.instructorProfile.findMany({ where: { verified: true }, select: { slug: true, user: { select: { name: true } } }, orderBy: { createdAt: "asc" } }),
    db.subject.findMany({ where: { courses: { some: { status: "PUBLISHED" } } }, select: { slug: true, name: true }, orderBy: { name: "asc" } }),
    db.gradeLevel.findMany({ where: { courses: { some: { course: { status: "PUBLISHED" } } } }, select: { slug: true, name: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  const e = (path: string, label: string, priority: number, changeFrequency: SiteEntry["changeFrequency"], lastModified?: Date): SiteEntry => ({ path, label, priority, changeFrequency, lastModified });
  const groups: SiteGroup[] = [
    { title: "Main", items: [e("/", "Home", 1, "weekly"), e("/courses", "All courses", 0.9, "daily"), e("/instructors", "Instructors", 0.6, "monthly"), e("/events", "Events", 0.6, "weekly"), e("/blogs", "Blog", 0.6, "weekly"), e("/book-demo", "Book a free demo", 0.8, "monthly"), e("/contact", "Contact us", 0.5, "monthly")] },
    { title: "Courses", items: courses.map((c) => e(`/courses/${c.slug}`, c.title, 0.8, "weekly", c.updatedAt)) },
    { title: "Browse by subject", items: subjects.map((s) => e(`/subjects/${s.slug}`, `${s.name} classes`, 0.7, "weekly")) },
    { title: "Browse by grade", items: grades.map((g) => e(`/classes/${g.slug}`, `${g.name} classes`, 0.7, "weekly")) },
    { title: "Instructors", items: instructors.map((i) => e(`/instructors/${i.slug}`, i.user.name, 0.5, "monthly")) },
    { title: "Events", items: events.map((x) => e(`/events/${x.slug}`, x.title, 0.5, "weekly")) },
    { title: "Blog", items: posts.map((p) => e(`/blogs/${p.slug}`, p.title, 0.5, "monthly", p.publishedAt ?? p.createdAt)) },
    { title: "Information", items: pages.map((p) => e(`/${p.slug}`, p.title, 0.4, "monthly", p.updatedAt)) },
  ];
  return groups.filter((g) => g.items.length > 0);
}
