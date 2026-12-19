import Link from "next/link";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { Empty, Table } from "@/components/layout/PortalShell";

export default async function InstructorCourses() {
  const user = await requirePortal("instructor");
  // Instructors see only courses they are assigned to; admins see all.
  const courses = await db.course.findMany({
    where: user.role === "INSTRUCTOR" ? { instructors: { some: { instructor: { userId: user.id } } } } : {},
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { modules: true } } },
    take: 100,
  });
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Your courses</h1>
      {courses.length === 0 ? <Empty title="No courses assigned yet" hint="An administrator assigns you to a course before you can author it." /> : (
        <Table head={["Course", "Modules", "Status", ""]}>
          {courses.map((c) => <tr key={c.id}><td className="font-bold">{c.title}</td><td>{c._count.modules}</td><td>{c.status.toLowerCase()}</td><td><Link href={`/instructor/courses/${c.id}`} className="font-bold underline">Edit content<span className="sr-only"> for {c.title}</span></Link></td></tr>)}
        </Table>
      )}
    </>
  );
}
