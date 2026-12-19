import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { fmtDateTime } from "@/lib/format";
import { ActionForm } from "@/components/forms/ActionForm";
import { Empty, Table } from "@/components/layout/PortalShell";
import { scheduleSession } from "@/modules/learning/actions";
import { cohortScope, instructorCohorts } from "@/modules/learning/queries";

export default async function Sessions() {
  const user = await requirePortal("instructor");
  const [cohorts, sessions] = await Promise.all([
    instructorCohorts(user),
    db.liveSession.findMany({ where: { cohort: cohortScope(user), startsAt: { gte: new Date(Date.now() - 86_400_000) } }, orderBy: { startsAt: "asc" }, take: 50, include: { cohort: { select: { name: true } } } }),
  ]);
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Live classes</h1>
      {sessions.length === 0 ? <Empty title="No classes scheduled" /> : (
        <Table head={["Class", "Batch", "Starts", "Status"]}>{sessions.map((s) => <tr key={s.id}><td>{s.title}</td><td>{s.cohort.name}</td><td>{fmtDateTime(s.startsAt, s.timezone)} ({s.timezone})</td><td>{s.status.toLowerCase()}</td></tr>)}</Table>
      )}
      {user.role === "INSTRUCTOR" && cohorts.length > 0 && (
        <section className="max-w-xl rounded-2xl border-2 border-[#E3E6F5] bg-white p-6">
          <h2 className="mb-4 text-xl font-black text-navy-800">Schedule a class</h2>
          <p className="mb-4 text-navy-600">Times are entered in the timezone you choose and stored in UTC. Overlaps with your other classes or the batch are blocked.</p>
          <ActionForm action={scheduleSession} submitLabel="Schedule class">
            <div><label htmlFor="cohortId" className="label">Batch</label><select id="cohortId" name="cohortId" required className="input">{cohorts.map((c) => <option key={c.id} value={c.id}>{c.course.title}: {c.name}</option>)}</select></div>
            <div><label htmlFor="title" className="label">Title</label><input id="title" name="title" required className="input" /></div>
            <div><label htmlFor="timezone" className="label">Timezone</label><input id="timezone" name="timezone" required defaultValue="Asia/Kolkata" className="input" /></div>
            <div><label htmlFor="startsAt" className="label">Starts (UTC, ISO, e.g. 2026-03-02T04:30:00Z)</label><input id="startsAt" name="startsAt" required className="input" /></div>
            <div><label htmlFor="endsAt" className="label">Ends (UTC, ISO)</label><input id="endsAt" name="endsAt" required className="input" /></div>
            <div><label htmlFor="joinUrl" className="label">Meeting link</label><input id="joinUrl" name="joinUrl" type="url" className="input" /></div>
            <div><label htmlFor="joinWindowMins" className="label">Students can join this many minutes early</label><input id="joinWindowMins" name="joinWindowMins" type="number" defaultValue={10} min={0} max={60} className="input" /></div>
          </ActionForm>
        </section>
      )}
    </>
  );
}
