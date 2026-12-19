/** Top-level URLs that already belong to the app. A CMS page with one of these slugs would be unreachable or confusing. */
export const RESERVED_SLUGS = new Set([
  "admin", "instructor", "student", "parent", "api", "login", "register", "logout", "courses", "course", "instructors", "events", "blogs", "blog",
  "subjects", "classes", "programs", "enroll", "payment", "book-demo", "contact", "notifications", "site-map", "sitemap", "sitemap.xml", "robots.txt", "_next",
]);

export function slugProblem(slug: string): string | null {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return "Use lowercase letters, numbers and single dashes, for example about-us.";
  if (RESERVED_SLUGS.has(slug)) return "That address is used by the website itself. Choose another.";
  return null;
}
