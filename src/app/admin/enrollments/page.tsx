import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { Empty, Table } from "@/components/layout/PortalShell";

export default async function AdminEnrollments() {
  const user = await requirePortal("admin");
  if (!can(user.role, "enrollments:manage")) redirect("/admin");
  const rows = await db.enrollment.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { student: { select: { displayName: true } }, cohort: { include: { course: { select: { title: true } } } } } });
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Enrollments</h1>
      {rows.length === 0 ? <Empty title="No enrollments yet" /> : (
        <Table head={["Student", "Course", "Batch", "Status", "Created"]}>
          {rows.map((e) => <tr key={e.id}><td>{e.student.displayName}</td><td>{e.cohort.course.title}</td><td>{e.cohort.name}</td><td>{e.status.replace("_", " ").toLowerCase()}</td><td>{e.createdAt.toLocaleDateString("en-IN")}</td></tr>)}
        </Table>
      )}
    </>
  );
}
