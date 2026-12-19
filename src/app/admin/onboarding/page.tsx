import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { BarChart } from "@/components/dashboards/BarChart";
import { Stat, Table } from "@/components/layout/PortalShell";
import { pct } from "@/modules/analytics/series";
import { onboardingSummary, signupSeries } from "@/modules/analytics/queries";

export default async function Onboarding() {
  const user = await requirePortal("admin");
  if (!can(user.role, "reports:view")) redirect("/admin");
  const [s, parentSeries, recent] = await Promise.all([
    onboardingSummary(30),
    signupSeries(30, "PARENT"),
    db.user.findMany({
      where: { role: { in: ["PARENT", "INSTRUCTOR", "STUDENT"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, name: true, email: true, role: true, status: true, createdAt: true, parentProfile: { select: { children: { select: { studentId: true } }, orders: { where: { status: "PAID" }, select: { id: true }, take: 1 } } } },
    }),
  ]);
  const funnel = [
    { label: "Registered parents", n: s.parents },
    { label: "Added a child", n: s.parentsWithChild },
    { label: "Have an active enrollment", n: s.parentsEnrolled },
  ];
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Users onboarded</h1>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Parents registered" value={s.parents} />
        <Stat label="New parents, last 30 days" value={s.newParents} tone="bg-teal-50" />
        <Stat label="Students with a profile" value={s.students} />
        <Stat label="New students, last 30 days" value={s.newStudents} tone="bg-teal-50" />
        <Stat label="Verified instructors" value={s.instructorsVerified} />
        <Stat label="Instructors awaiting verification" value={s.instructorsPending} tone="bg-sun-100" />
        <Stat label="Active staff accounts" value={s.staff} />
      </dl>

      <BarChart title="New parent accounts per day (last 30 days)" rows={parentSeries} color="#1E2A78" />

      <section aria-labelledby="funnel" className="space-y-3">
        <h2 id="funnel" className="text-xl font-black text-navy-800">Parent onboarding funnel</h2>
        <ol className="space-y-3">
          {funnel.map((f) => (
            <li key={f.label} className="rounded-2xl border-2 border-[#E3E6F5] bg-white p-4">
              <div className="flex justify-between font-bold"><span>{f.label}</span><span>{f.n} ({pct(f.n, funnel[0].n)})</span></div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-navy-50" role="progressbar" aria-valuenow={funnel[0].n ? Math.round((f.n / funnel[0].n) * 100) : 0} aria-valuemin={0} aria-valuemax={100} aria-label={f.label}>
                <div className="h-full bg-teal-500" style={{ width: pct(f.n, funnel[0].n) }} />
              </div>
            </li>
          ))}
        </ol>
        <p className="text-sm text-navy-600">Parents who registered but never added a child are the best people to follow up with.</p>
      </section>

      <section aria-labelledby="recent" className="space-y-3">
        <h2 id="recent" className="text-xl font-black text-navy-800">Most recent sign-ups</h2>
        <Table head={["Name", "Email", "Role", "Joined", "Children", "Paid"]}>
          {recent.map((u) => (
            <tr key={u.id}>
              <td>{u.name}</td><td>{u.email}</td><td>{u.role.toLowerCase()}</td><td>{u.createdAt.toLocaleDateString("en-IN")}</td>
              <td>{u.parentProfile ? u.parentProfile.children.length : ""}</td>
              <td>{u.parentProfile ? (u.parentProfile.orders.length ? "yes" : "no") : ""}</td>
            </tr>
          ))}
        </Table>
      </section>
    </>
  );
}
