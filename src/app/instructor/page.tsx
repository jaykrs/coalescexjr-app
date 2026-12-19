import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { fmtDateTime } from "@/lib/format";
import { Empty, Stat, Table } from "@/components/layout/PortalShell";
import { cohortScope, instructorCohorts } from "@/modules/learning/queries";

export default async function InstructorHome() {
  const user = await requirePortal("instructor");
  const scope = cohortScope(user);
  const [cohorts, sessions, queue] = await Promise.all([
    instructorCohorts(user),
    db.liveSession.findMany({ where: { cohort: scope, startsAt: { gte: new Date() }, status: "SCHEDULED" }, orderBy: { startsAt: "asc" }, take: 5, include: { cohort: { select: { name: true } } } }),
    db.assignmentSubmission.count({ where: { grade: null, assignment: { cohort: scope } } }),
  ]);
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Your teaching</h1>
      <dl className="grid gap-4 sm:grid-cols-3">
        <Stat label="Active batches" value={cohorts.length} />
        <Stat label="Upcoming classes" value={sessions.length} tone="bg-teal-50" />
        <Stat label="Submissions to grade" value={queue} tone="bg-sun-100" />
      </dl>
      <h2 className="text-xl font-black text-navy-800">Your batches</h2>
      {cohorts.length === 0 ? <Empty title="No batches assigned yet" hint="An administrator assigns you to batches." /> : (
        <Table head={["Course", "Batch", "Students", "Starts"]}>
          {cohorts.map((c) => <tr key={c.id}><td>{c.course.title}</td><td>{c.name}</td><td>{c._count.enrollments}/{c.capacity}</td><td>{fmtDateTime(c.startsOn, c.timezone)}</td></tr>)}
        </Table>
      )}
      <h2 className="text-xl font-black text-navy-800">Next classes</h2>
      {sessions.length === 0 ? <Empty title="Nothing scheduled" /> : (
        <Table head={["Class", "Batch", "Starts"]}>{sessions.map((s) => <tr key={s.id}><td>{s.title}</td><td>{s.cohort.name}</td><td>{fmtDateTime(s.startsAt, s.timezone)}</td></tr>)}</Table>
      )}
    </>
  );
}
