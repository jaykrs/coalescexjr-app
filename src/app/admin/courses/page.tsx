import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { fmtPrice } from "@/lib/format";
import { Empty, Table } from "@/components/layout/PortalShell";

export default async function AdminCourses({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await requirePortal("admin");
  if (!can(user.role, "courses:manage")) redirect("/admin");
  const courses = await db.course.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], include: { subject: true, _count: { select: { cohorts: true, instructors: true } } }, take: 100 });
  const sp = await searchParams;
  const review = courses.filter((c) => c.status === "REVIEW");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black text-navy-800">Courses</h1>
        <Link href="/admin/courses/new" className="btn-primary">New course</Link>
      </div>
      {sp.deleted && <p role="status" className="rounded-2xl bg-teal-50 p-4 font-bold">Course deleted.</p>}
      {review.length > 0 && (
        <p className="rounded-2xl bg-sun-100 p-4 font-bold" role="status">{review.length} course{review.length > 1 ? "s are" : " is"} waiting for your review: {review.map((c) => c.title).join(", ")}</p>
      )}
      {courses.length === 0 ? <Empty title="No courses yet" hint="Create the first one, add lessons, assign an instructor and publish." /> : (
        <Table head={["Title", "Subject", "Price", "Instructors", "Batches", "Status", ""]}>
          {courses.map((c) => (
            <tr key={c.id}>
              <td className="font-bold">{c.title}</td><td>{c.subject.name}</td><td>{fmtPrice(c.price.toString(), c.currency)}</td><td>{c._count.instructors}</td><td>{c._count.cohorts}</td>
              <td>{c.status.toLowerCase()}</td><td><Link href={`/admin/courses/${c.id}`} className="font-bold underline">Open<span className="sr-only"> {c.title}</span></Link></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
