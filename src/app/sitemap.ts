import type { MetadataRoute } from "next";
import { siteGroups } from "@/modules/seo/sitemap";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "https://coalescexjr.com").replace(/\/$/, "");
  const seen = new Set<string>();
  return (await siteGroups()).flatMap((g) => g.items).filter((i) => !seen.has(i.path) && seen.add(i.path)).map((i) => ({
    url: `${base}${i.path === "/" ? "" : i.path}`, lastModified: i.lastModified, changeFrequency: i.changeFrequency, priority: i.priority,
  }));
}
