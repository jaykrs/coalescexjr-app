import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { Empty, Table } from "@/components/layout/PortalShell";

export default async function Audit() {
  const user = await requirePortal("admin");
  if (!can(user.role, "audit:view")) redirect("/admin");
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { actor: { select: { name: true } } } });
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Audit log</h1>
      {logs.length === 0 ? <Empty title="Nothing recorded yet" /> : (
        <Table head={["When", "Who", "Action", "Entity"]}>
          {logs.map((l) => <tr key={l.id}><td>{l.createdAt.toLocaleString("en-IN")}</td><td>{l.actor?.name ?? "system"}</td><td>{l.action}</td><td>{l.entity}</td></tr>)}
        </Table>
      )}
    </>
  );
}
