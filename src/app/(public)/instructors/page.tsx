import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Our instructors", alternates: { canonical: "/instructors" } };

export default async function Instructors() {
  const list = await db.instructorProfile.findMany({ where: { verified: true }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "asc" } });
  return (
    <div className="container-x py-12">
      <h1 className="text-4xl font-black text-navy-800">Our instructors</h1>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{list.map((i) => (
        <Link key={i.id} href={`/instructors/${i.slug}`} className="card p-6 no-underline"><strong className="text-xl text-navy-800">{i.user.name}</strong><p className="text-navy-600">{i.headline}</p></Link>
      ))}</div>
    </div>
  );
}
