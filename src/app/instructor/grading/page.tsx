import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { ActionForm } from "@/components/forms/ActionForm";
import { Empty } from "@/components/layout/PortalShell";
import { gradeSubmission, releaseGrades } from "@/modules/learning/actions";
import { cohortScope } from "@/modules/learning/queries";

export default async function Grading() {
  const user = await requirePortal("instructor");
  const assignments = await db.assignment.findMany({
    where: { cohort: cohortScope(user), status: { not: "DRAFT" } },
    orderBy: { dueAt: "desc" },
    take: 20,
    include: {
      cohort: { select: { name: true } },
      submissions: { orderBy: { submittedAt: "desc" }, include: { student: { select: { displayName: true } }, grade: true } },
    },
  });
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Grading</h1>
      {assignments.length === 0 && <Empty title="No assignments yet" />}
      {assignments.map((a) => (
        <section key={a.id} className="space-y-4 rounded-2xl border-2 border-[#E3E6F5] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-xl font-black text-navy-800">{a.title}</h2><p className="text-navy-600">{a.cohort.name} · out of {a.maxMarks.toString()} · {a.status.toLowerCase()}</p></div>
            <ActionForm action={releaseGrades} submitLabel="Release grades" className="flex items-center gap-3"><input type="hidden" name="assignmentId" value={a.id} /></ActionForm>
          </div>
          {a.submissions.length === 0 ? <p className="text-navy-600">No submissions yet.</p> : a.submissions.map((s) => (
            <div key={s.id} className="rounded-xl bg-navy-50 p-4">
              <p className="font-extrabold">{s.student.displayName} <span className="font-normal text-navy-600">· version {s.version} · {s.status.toLowerCase()}</span></p>
              <p className="mt-1 whitespace-pre-line">{s.text}</p>
              <ActionForm action={gradeSubmission} submitLabel={s.grade ? "Update grade" : "Save grade"} className="mt-3 flex flex-wrap items-end gap-3">
                <input type="hidden" name="submissionId" value={s.id} />
                <div><label className="label" htmlFor={`m-${s.id}`}>Marks</label><input id={`m-${s.id}`} name="marks" type="number" step="0.5" min={0} max={Number(a.maxMarks)} defaultValue={s.grade?.marks.toString()} required className="input w-28" /></div>
                <div className="min-w-[220px] flex-1"><label className="label" htmlFor={`f-${s.id}`}>Feedback</label><input id={`f-${s.id}`} name="feedback" defaultValue={s.grade?.feedback ?? ""} className="input" /></div>
              </ActionForm>
              {s.grade && <p className="mt-1 text-sm text-navy-600">{s.grade.releasedAt ? "Released to student and parent" : "Draft: hidden from student and parent"}</p>}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
