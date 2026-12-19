import Link from "next/link";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { fmtDateTime } from "@/lib/format";
import { Empty, Table } from "@/components/layout/PortalShell";
import { canAccessStudent } from "@/modules/access";
import { letterGrade } from "@/modules/gradebook/calc";
import { releasedGrades, studentOverview } from "@/modules/learning/student";

export default async function ParentHome({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const user = await requirePortal("parent");
  const links = await db.parentStudent.findMany({ where: { parent: { userId: user.id } }, include: { student: { select: { id: true, displayName: true } } } });
  if (links.length === 0) {
    return (
      <>
        <h1 className="text-3xl font-black text-navy-800">Welcome</h1>
        <Empty title="No children added yet" hint="Choose a course and add your child while enrolling." />
        <Link href="/courses" className="btn-primary">Browse courses</Link>
      </>
    );
  }
  const { child } = await searchParams;
  // Only a linked child can be selected: an arbitrary ?child= id falls back to the first child.
  const selected = links.find((l) => l.student.id === child)?.student ?? links[0].student;
  if (!(await canAccessStudent(user, selected.id))) return <Empty title="Not available" />;

  const [overview, grades, attendance] = await Promise.all([
    studentOverview(selected.id),
    releasedGrades(selected.id),
    db.sessionAttendance.findMany({ where: { studentId: selected.id }, orderBy: { markedAt: "desc" }, take: 10, include: { session: { select: { title: true, startsAt: true, timezone: true } } } }),
  ]);
  const present = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;

  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">{selected.displayName}</h1>
      {links.length > 1 && (
        <nav aria-label="Select child" className="flex flex-wrap gap-2">
          {links.map((l) => <Link key={l.student.id} href={`/parent?child=${l.student.id}`} aria-current={l.student.id === selected.id ? "page" : undefined} className={`chip no-underline ${l.student.id === selected.id ? "!bg-navy-800 !text-white" : ""}`}>{l.student.displayName}</Link>)}
        </nav>
      )}
      <h2 className="text-xl font-black text-navy-800">Courses and progress</h2>
      {overview.courses.length === 0 ? <Empty title="Not enrolled yet" /> : (
        <div className="grid gap-4 md:grid-cols-2">{overview.courses.map((c) => <div key={c.enrollmentId} className="card p-5"><strong className="text-lg text-navy-800">{c.title}</strong><p className="text-navy-600">{c.batch}</p><p className="mt-2 font-bold">{c.percent}% complete ({c.completed}/{c.total} lessons)</p></div>)}</div>
      )}
      <h2 className="text-xl font-black text-navy-800">Upcoming classes</h2>
      {overview.sessions.length === 0 ? <p className="text-navy-600">Nothing scheduled.</p> : <ul className="space-y-2">{overview.sessions.map((s) => <li key={s.id} className="card p-4"><strong>{s.title}</strong> · {fmtDateTime(s.startsAt, s.timezone)}</li>)}</ul>}
      <h2 className="text-xl font-black text-navy-800">Assignments</h2>
      {overview.assignments.length === 0 ? <p className="text-navy-600">No assignments yet.</p> : (
        <Table head={["Assignment", "Due", "Status"]}>{overview.assignments.map((a) => <tr key={a.id}><td>{a.title}</td><td>{fmtDateTime(a.dueAt, "Asia/Kolkata")}</td><td>{a.submissions[0] ? "Submitted" : "Not submitted"}</td></tr>)}</Table>
      )}
      <h2 className="text-xl font-black text-navy-800">Published grades</h2>
      {grades.items.length === 0 ? <p className="text-navy-600">No grades released yet.</p> : (
        <>
          {grades.overall !== null && <p className="font-black text-teal-600">Overall {grades.overall}% ({letterGrade(grades.overall)})</p>}
          <Table head={["Assignment", "Marks", "Instructor feedback"]}>{grades.items.map((g) => <tr key={g.id}><td>{g.title}</td><td>{g.marks} / {g.maxMarks}</td><td>{g.feedback ?? ""}</td></tr>)}</Table>
        </>
      )}
      <h2 className="text-xl font-black text-navy-800">Attendance</h2>
      {attendance.length === 0 ? <p className="text-navy-600">No attendance recorded yet.</p> : (
        <>
          <p className="font-bold">Attended {present} of the last {attendance.length} classes</p>
          <Table head={["Class", "Date", "Status"]}>{attendance.map((a) => <tr key={a.sessionId}><td>{a.session.title}</td><td>{fmtDateTime(a.session.startsAt, a.session.timezone)}</td><td>{a.status.toLowerCase()}</td></tr>)}</Table>
        </>
      )}
    </>
  );
}
