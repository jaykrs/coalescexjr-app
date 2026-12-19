import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { fmtDateTime } from "@/lib/format";
import { ActionForm } from "@/components/forms/ActionForm";
import { Empty } from "@/components/layout/PortalShell";
import { submitAssignment } from "@/modules/learning/actions";
import { studentOverview } from "@/modules/learning/student";

export default async function StudentAssignments() {
  const user = await requirePortal("student");
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return <Empty title="Profile not set up yet" />;
  const { assignments } = await studentOverview(profile.id);
  const now = new Date();
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Assignments</h1>
      {assignments.length === 0 && <Empty title="No assignments yet" hint="When your instructor posts one, it will show up here." />}
      {assignments.map((a) => {
        const sub = a.submissions[0];
        const open = ["PUBLISHED", "OPEN"].includes(a.status) && (now <= a.dueAt || a.allowLate);
        return (
          <section key={a.id} className="card space-y-3 p-6">
            <h2 className="text-xl font-black text-navy-800">{a.title}</h2>
            <p className="text-navy-600">Due {fmtDateTime(a.dueAt, "Asia/Kolkata")} · {a.maxMarks.toString()} marks</p>
            <p className="whitespace-pre-line">{a.instructions}</p>
            {sub && <p className="font-bold text-teal-600">Submitted {fmtDateTime(sub.submittedAt, "Asia/Kolkata")} (version {sub.version}){sub.status === "LATE" ? ", late" : ""}</p>}
            {open && (!sub || a.allowResubmit || sub.status === "RETURNED") && (
              <ActionForm action={submitAssignment} submitLabel={sub ? "Resubmit" : "Submit"}>
                <input type="hidden" name="assignmentId" value={a.id} /><input type="hidden" name="studentId" value={profile.id} />
                <div><label className="label" htmlFor={`t-${a.id}`}>Your answer</label><textarea id={`t-${a.id}`} name="text" rows={5} required maxLength={10000} className="input py-3" /></div>
              </ActionForm>
            )}
          </section>
        );
      })}
    </>
  );
}
