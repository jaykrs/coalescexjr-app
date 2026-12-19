import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/api";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { Empty, Table } from "@/components/layout/PortalShell";

const STATUSES = ["NEW", "CONTACTED", "DEMO_SCHEDULED", "CONVERTED", "LOST"] as const;

async function updateStatus(formData: FormData) {
  "use server";
  const user = await requirePortal("admin");
  if (!can(user.role, "leads:manage")) redirect("/admin");
  const parsed = z.object({ id: z.string().uuid(), status: z.enum(STATUSES) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  await db.lead.update({ where: { id: parsed.data.id }, data: { status: parsed.data.status } });
  await db.leadActivity.create({ data: { leadId: parsed.data.id, actorId: user.id, note: `Status set to ${parsed.data.status}` } });
  await audit(user.id, "lead.status", "Lead", parsed.data.id, { status: parsed.data.status });
  revalidatePath("/admin/leads");
}

export default async function Leads({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const user = await requirePortal("admin");
  if (!can(user.role, "leads:manage")) redirect("/admin");
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const page = Math.max(1, Number(sp.page) || 1);
  const take = 25;
  const where = status ? { status } : {};
  const [leads, total] = await Promise.all([
    db.lead.findMany({ where, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take, include: { demo: true } }),
    db.lead.count({ where }),
  ]);
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Leads and demo requests</h1>
      <form className="flex items-end gap-3" method="get">
        <div><label htmlFor="status" className="label">Status</label>
          <select id="status" name="status" defaultValue={status ?? ""} className="input"><option value="">All</option>{STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select></div>
        <button className="btn-primary" type="submit">Filter</button>
      </form>
      {leads.length === 0 ? <Empty title="No leads yet" hint="Demo and contact form submissions appear here." /> : (
        <Table head={["Received", "Name", "Contact", "Type", "Source", "Status"]}>
          {leads.map((l) => (
            <tr key={l.id}>
              <td>{l.createdAt.toLocaleDateString("en-IN")}</td><td>{l.name}</td><td>{l.email}{l.phone ? <><br />{l.phone}</> : null}</td>
              <td>{l.demo ? "Demo" : "Enquiry"}</td><td>{l.utmSource ?? l.sourcePage ?? "direct"}</td>
              <td>
                <form action={updateStatus} className="flex gap-2">
                  <input type="hidden" name="id" value={l.id} />
                  <label className="sr-only" htmlFor={`s-${l.id}`}>Status for {l.name}</label>
                  <select id={`s-${l.id}`} name="status" defaultValue={l.status} className="input min-h-[40px] py-1">{STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select>
                  <button className="btn-outline min-h-[40px]" type="submit">Save</button>
                </form>
              </td>
            </tr>
          ))}
        </Table>
      )}
      <p className="text-navy-600">Page {page} of {Math.max(1, Math.ceil(total / take))} · {total} total</p>
    </>
  );
}
