import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const load = (slug: string) => db.instructorProfile.findFirst({ where: { slug, verified: true }, include: { user: { select: { name: true } } } });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const i = await load((await params).slug);
  return i ? { title: i.user.name, description: i.headline } : {};
}

export default async function Instructor({ params }: { params: Promise<{ slug: string }> }) {
  const i = await load((await params).slug);
  if (!i) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-5 py-14">
      <h1 className="text-4xl font-black text-navy-800">{i.user.name}</h1>
      <p className="text-xl text-navy-600">{i.headline}</p>
      <p className="whitespace-pre-line text-lg leading-relaxed">{i.bio}</p>
      <ul className="flex flex-wrap gap-2">{i.expertise.map((e) => <li key={e} className="chip min-h-0 py-1">{e}</li>)}</ul>
    </div>
  );
}
