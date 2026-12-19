import Link from "next/link";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { fmtDateTime } from "@/lib/format";
import { Empty } from "@/components/layout/PortalShell";
import { canJoin } from "@/modules/scheduling/conflicts";
import { studentOverview } from "@/modules/learning/student";

export default async function StudentHome() {
  const user = await requirePortal("student");
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return <Empty title="Your learning profile is not set up yet" hint="Ask your parent or guardian to finish setting it up." />;
  const { courses, sessions } = await studentOverview(profile.id);
  const now = new Date();
  const next = sessions[0];
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Hi {profile.displayName}! Ready to learn?</h1>
      {next ? (
        <section className="rounded-2xl bg-teal-50 p-6">
          <p className="font-extrabold text-teal-600">Your next class</p>
          <h2 className="text-2xl font-black text-navy-800">{next.title}</h2>
          <p className="text-navy-600">{next.cohort.course.title} · {fmtDateTime(next.startsAt, next.timezone)}</p>
          {next.joinUrl && canJoin(now, next, next.joinWindowMins)
            ? <a className="btn-primary mt-3" href={next.joinUrl} target="_blank" rel="noopener noreferrer">Join class</a>
            : <p className="mt-3 font-bold text-navy-600">The join button appears {next.joinWindowMins} minutes before class.</p>}
        </section>
      ) : <Empty title="No classes coming up" hint="Your timetable will show here once your batch has classes." />}
      <h2 className="text-xl font-black text-navy-800">My courses</h2>
      {courses.length === 0 ? <Empty title="No courses yet" hint="Once a parent enrolls you, your courses show up here." /> : (
        <div className="grid gap-4 md:grid-cols-2">{courses.map((c) => (
          <div key={c.enrollmentId} className="card p-5"><h3 className="text-lg font-black text-navy-800"><Link href={`/student/courses/${c.enrollmentId}`}>{c.title}</Link></h3><p className="text-navy-600">{c.batch}</p>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-navy-50" role="progressbar" aria-valuenow={c.percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.title} progress`}><div className="h-full bg-teal-500" style={{ width: `${c.percent}%` }} /></div>
            <p className="mt-1 text-sm font-bold">{c.completed} of {c.total} lessons done</p></div>
        ))}</div>
      )}
      <h2 className="text-xl font-black text-navy-800">This week</h2>
      {sessions.length === 0 ? <p className="text-navy-600">Nothing scheduled.</p> : <ul className="space-y-2">{sessions.map((s) => <li key={s.id} className="card p-4"><strong>{s.title}</strong> <span className="text-navy-600">· {fmtDateTime(s.startsAt, s.timezone)}</span></li>)}</ul>}
    </>
  );
}
