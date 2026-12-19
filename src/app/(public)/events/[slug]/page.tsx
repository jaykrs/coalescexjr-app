import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";
const load = (slug: string) => db.event.findFirst({ where: { slug, status: "PUBLISHED" } });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await load((await params).slug);
  return e ? { title: e.title, description: e.summary } : {};
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const e = await load((await params).slug);
  if (!e) notFound();
  const jsonLd = { "@context": "https://schema.org", "@type": "Event", name: e.title, startDate: e.startsAt.toISOString(), eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode", description: e.summary };
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-5 py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h1 className="text-4xl font-black text-navy-800">{e.title}</h1>
      <p className="text-lg font-bold text-navy-600">{fmtDateTime(e.startsAt, e.timezone)}</p>
      <p className="text-lg leading-relaxed">{e.summary}</p>
      <Link href={`/book-demo`} className="btn-primary">Reserve a seat</Link>
    </div>
  );
}
