import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { Empty, Table } from "@/components/layout/PortalShell";

export default async function Cms({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await requirePortal("admin");
  if (!can(user.role, "cms:manage")) redirect("/admin");
  const sp = await searchParams;
  const pages = await db.cmsPage.findMany({ orderBy: { updatedAt: "desc" }, take: 200 });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black text-navy-800">Website pages</h1>
        <Link href="/admin/cms/new" className="btn-primary">New page</Link>
      </div>
      {sp.deleted && <p role="status" className="rounded-2xl bg-teal-50 p-4 font-bold">Page deleted.</p>}
      {pages.length === 0 ? <Empty title="No pages yet" hint="Create your first page." /> : (
        <Table head={["Title", "Address", "Status", "Updated", ""]}>
          {pages.map((p) => (
            <tr key={p.id}>
              <td className="font-bold">{p.title}</td><td>/{p.slug}</td><td>{p.status.toLowerCase()}</td><td>{p.updatedAt.toLocaleDateString("en-IN")}</td>
              <td className="space-x-4 whitespace-nowrap">
                <Link href={`/admin/cms/${p.id}`} className="font-bold underline">Edit<span className="sr-only"> {p.title}</span></Link>
                {p.status === "PUBLISHED" && <Link href={`/${p.slug}`} target="_blank" className="underline">View<span className="sr-only"> {p.title} (new tab)</span></Link>}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
