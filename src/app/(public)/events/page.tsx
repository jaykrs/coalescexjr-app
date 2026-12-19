import type { Metadata } from "next";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Events and workshops", alternates: { canonical: "/events" } };

export default async function Events() {
  const events = await db.event.findMany({ where: { status: "PUBLISHED", startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" } });
  return (
    <div className="container-x py-12">
      <h1 className="text-4xl font-black text-navy-800">Events and workshops</h1>
      {events.length === 0 ? <p className="mt-6 text-lg text-navy-600">No upcoming events right now.</p> : (
        <ul className="mt-8 space-y-4">{events.map((e) => (
          <li key={e.id} className="card p-6"><h2 className="text-2xl font-black text-navy-800">{e.title}</h2><p className="text-navy-600">{fmtDateTime(e.startsAt, e.timezone)}</p><p className="mt-2">{e.summary}</p></li>
        ))}</ul>
      )}
    </div>
  );
}
