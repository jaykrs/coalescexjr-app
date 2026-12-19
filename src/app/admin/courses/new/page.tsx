import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { ActionForm } from "@/components/forms/ActionForm";
import { CourseDetailsFields } from "@/components/learning/CourseDetailsFields";
import { createCourse } from "@/modules/courses/actions";

export default async function NewCourse() {
  const user = await requirePortal("admin");
  if (!can(user.role, "courses:manage")) redirect("/admin");
  const [subjects, grades] = await Promise.all([db.subject.findMany({ orderBy: { name: "asc" } }), db.gradeLevel.findMany({ orderBy: { sortOrder: "asc" } })]);
  return (
    <>
      <p><Link href="/admin/courses">← All courses</Link></p>
      <h1 className="text-3xl font-black text-navy-800">New course</h1>
      <p className="text-navy-600">It starts as a draft. After saving you can add lessons, assign an instructor, create batches and publish.</p>
      <div className="max-w-3xl rounded-2xl border-2 border-[#E3E6F5] bg-white p-6">
        <ActionForm action={createCourse} submitLabel="Create course"><CourseDetailsFields subjects={subjects} grades={grades} /></ActionForm>
      </div>
    </>
  );
}
