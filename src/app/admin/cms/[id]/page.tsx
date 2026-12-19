import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { PageForm } from "@/components/editor/PageForm";
import { ActionForm } from "@/components/forms/ActionForm";
import type { EditorBlock } from "@/components/editor/BlockEditor";
import { blocksSchema } from "@/modules/cms/blocks";
import { deletePage, restoreRevision } from "@/modules/cms/actions";
import { fmtDateTime } from "@/lib/format";

export default async function EditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const user = await requirePortal("admin");
  if (!can(user.role, "cms:manage")) redirect("/admin");
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const page = await db.cmsPage.findUnique({ where: { id: id.data }, include: { revisions: { orderBy: { createdAt: "desc" }, take: 10 } } });
  if (!page) notFound();
  const parsed = blocksSchema.safeParse(page.blocks);
  const blocks = (parsed.success ? parsed.data : []) as EditorBlock[];
  return (
    <>
      <p><Link href="/admin/cms">← All pages</Link></p>
      <h1 className="text-3xl font-black text-navy-800">Edit page: {page.title}</h1>
      {(await searchParams).created && <p role="status" className="rounded-2xl bg-teal-50 p-4 font-bold">Page created.</p>}
      {!parsed.success && <p role="alert" className="rounded-2xl bg-[#FDECEA] p-4 font-bold text-[#B42318]">The saved content of this page could not be read, so the editor starts empty. Your previous versions are listed below.</p>}
      <div className="max-w-4xl"><PageForm page={page} blocks={blocks} /></div>

      <section className="max-w-4xl space-y-3" aria-labelledby="history">
        <h2 id="history" className="text-xl font-black text-navy-800">Earlier versions</h2>
        {page.revisions.length === 0 ? <p className="text-navy-600">Each save keeps the previous version here.</p> : (
          <ul className="space-y-2">{page.revisions.map((r) => (
            <li key={r.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <span><strong>{r.title}</strong> <span className="text-navy-600">· saved {fmtDateTime(r.createdAt, "Asia/Kolkata")}</span></span>
              <ActionForm action={restoreRevision} quiet submitLabel="Restore this version" ariaLabel={`Restore the version from ${fmtDateTime(r.createdAt, "Asia/Kolkata")}`} className="flex"><input type="hidden" name="pageId" value={page.id} /><input type="hidden" name="revisionId" value={r.id} /></ActionForm>
            </li>))}</ul>)}
      </section>

      <section className="max-w-4xl rounded-2xl border-2 border-[#F2C4BE] bg-white p-5" aria-labelledby="danger">
        <h2 id="danger" className="text-xl font-black text-[#B42318]">Delete this page</h2>
        <p className="mb-3 text-navy-600">This removes the page and its earlier versions for good. To hide it instead, set its status to Archived.</p>
        <DeleteForm id={page.id} />
      </section>
    </>
  );
}

function DeleteForm({ id }: { id: string }) {
  return <ActionForm action={deletePage} submitLabel="Delete page" className="space-y-3"><input type="hidden" name="id" value={id} /><label className="flex items-center gap-2"><input type="checkbox" name="confirm" className="h-5 w-5" /> Yes, delete this page permanently</label></ActionForm>;
}
