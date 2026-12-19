import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { Empty, Table } from "@/components/layout/PortalShell";
import { letterGrade } from "@/modules/gradebook/calc";
import { releasedGrades } from "@/modules/learning/student";

export default async function StudentGrades() {
  const user = await requirePortal("student");
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return <Empty title="Profile not set up yet" />;
  const { items, overall } = await releasedGrades(profile.id);
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">My grades</h1>
      {items.length === 0 ? <Empty title="No grades released yet" hint="Your instructor will release them after marking." /> : (
        <>
          {overall !== null && <p className="text-xl font-black text-teal-600">Overall: {overall}% ({letterGrade(overall)})</p>}
          <Table head={["Assignment", "Marks", "Feedback"]}>{items.map((g) => <tr key={g.id}><td>{g.title}</td><td>{g.marks} / {g.maxMarks}</td><td>{g.feedback ?? ""}</td></tr>)}</Table>
        </>
      )}
    </>
  );
}
