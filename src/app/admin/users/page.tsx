import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/api";
import { requirePortal } from "@/lib/auth/session";
import { revokeAllSessions } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { Table } from "@/components/layout/PortalShell";

async function setUserStatus(formData: FormData) {
  "use server";
  const actor = await requirePortal("admin");
  if (!can(actor.role, "users:manage")) redirect("/admin");
  const p = z.object({ id: z.string().uuid(), status: z.enum(["ACTIVE", "SUSPENDED"]) }).safeParse(Object.fromEntries(formData));
  if (!p.success || p.data.id === actor.id) return; // never suspend yourself
  const target = await db.user.findUnique({ where: { id: p.data.id } });
  if (!target) return;
  if (target.role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") return;
  await db.user.update({ where: { id: target.id }, data: { status: p.data.status } });
  if (p.data.status === "SUSPENDED") await revokeAllSessions(target.id);
  await audit(actor.id, "user.status", "User", target.id, { status: p.data.status });
  revalidatePath("/admin/users");
}

export default async function Users() {
  const user = await requirePortal("admin");
  if (!can(user.role, "users:manage")) redirect("/admin");
  const users = await db.user.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, name: true, email: true, role: true, status: true, lastLoginAt: true } });
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Users</h1>
      <Table head={["Name", "Email", "Role", "Status", "Last login", "Action"]}>
        {users.map((u) => (
          <tr key={u.id}>
            <td>{u.name}</td><td>{u.email}</td><td>{u.role.replace("_", " ").toLowerCase()}</td><td>{u.status.toLowerCase()}</td><td>{u.lastLoginAt?.toLocaleDateString("en-IN") ?? "never"}</td>
            <td>{u.id !== user.id && (
              <form action={setUserStatus}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="status" value={u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
                <button className="btn-outline min-h-[40px]" type="submit">{u.status === "ACTIVE" ? "Suspend" : "Reactivate"}</button></form>
            )}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
