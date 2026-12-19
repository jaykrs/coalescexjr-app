import type { Metadata } from "next";
import Link from "next/link";
import { siteGroups } from "@/modules/seo/sitemap";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Site map", description: "Every public page on CoalesceX Jr in one list.", alternates: { canonical: "/site-map" } };

export default async function SiteMapPage() {
  const groups = await siteGroups();
  return (
    <div className="container-x max-w-4xl space-y-8 py-14">
      <h1 className="text-4xl font-black text-navy-800">Site map</h1>
      {groups.map((g) => (
        <section key={g.title} aria-labelledby={`g-${g.title}`}>
          <h2 id={`g-${g.title}`} className="mb-2 text-2xl font-black text-navy-800">{g.title}</h2>
          <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">{g.items.map((i) => <li key={i.path}><Link href={i.path} className="underline">{i.label}</Link></li>)}</ul>
        </section>
      ))}
    </div>
  );
}
