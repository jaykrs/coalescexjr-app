import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { fmtDateTime, fmtPrice } from "@/lib/format";
import { Empty, Stat, Table } from "@/components/layout/PortalShell";

export default async function AdminDashboard() {
  const user = await requirePortal("admin");
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const showMoney = can(user.role, "payments:view");
  const showLeads = can(user.role, "leads:manage");

  const [students, parents, instructors, courses, newLeads, demos, enrollments, upcoming, ungraded, revenue, pendingOrders, refunds] = await Promise.all([
    db.studentProfile.count(),
    db.user.count({ where: { role: "PARENT", status: "ACTIVE" } }),
    db.instructorProfile.count({ where: { verified: true } }),
    db.course.count({ where: { status: "PUBLISHED" } }),
    showLeads ? db.lead.count({ where: { createdAt: { gte: since } } }) : 0,
    showLeads ? db.demoBooking.count({ where: { lead: { createdAt: { gte: since } } } }) : 0,
    db.enrollment.count({ where: { status: "ACTIVE" } }),
    db.liveSession.findMany({ where: { startsAt: { gte: now }, status: "SCHEDULED" }, orderBy: { startsAt: "asc" }, take: 5, include: { cohort: { include: { course: { select: { title: true } } } } } }),
    db.assignmentSubmission.count({ where: { grade: null } }),
    showMoney ? db.order.aggregate({ where: { status: "PAID", paidAt: { gte: since } }, _sum: { total: true } }) : null,
    showMoney ? db.order.count({ where: { status: "PENDING" } }) : 0,
    showMoney ? db.refund.aggregate({ _sum: { amount: true } }) : null,
  ]);

  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Dashboard</h1>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Students" value={students} />
        <Stat label="Active parents" value={parents} />
        <Stat label="Verified instructors" value={instructors} />
        <Stat label="Published courses" value={courses} />
        <Stat label="Active enrollments" value={enrollments} tone="bg-teal-50" />
        <Stat label="Submissions awaiting grading" value={ungraded} tone="bg-sun-100" />
        {showLeads && <Stat label="New leads (30 days)" value={newLeads} />}
        {showLeads && <Stat label="Demo bookings (30 days)" value={demos} />}
        {showMoney && <Stat label="Revenue (30 days)" value={fmtPrice(revenue?._sum.total?.toString() ?? "0")} tone="bg-teal-50" />}
        {showMoney && <Stat label="Pending payments" value={pendingOrders} tone="bg-sun-100" />}
        {showMoney && <Stat label="Refunds recorded" value={fmtPrice(refunds?._sum.amount?.toString() ?? "0")} />}
      </dl>
      <section className="space-y-3">
        <h2 className="text-xl font-black text-navy-800">Upcoming classes</h2>
        {upcoming.length === 0 ? <Empty title="No classes scheduled" hint="Instructors can schedule classes from their portal." /> : (
          <Table head={["Class", "Course", "Starts"]}>
            {upcoming.map((s) => <tr key={s.id}><td>{s.title}</td><td>{s.cohort.course.title}</td><td>{fmtDateTime(s.startsAt, s.timezone)}</td></tr>)}
          </Table>
        )}
      </section>
    </>
  );
}
