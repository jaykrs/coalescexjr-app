import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/api";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { parseBlocks } from "@/modules/cms/blocks";
import { ActionForm } from "@/components/forms/ActionForm";
import { Empty, Table } from "@/components/layout/PortalShell";
import type { ActionResult } from "@/modules/learning/actions";

async function savePage(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  "use server";
  const user = await requirePortal("admin");
  if (!can(user.role, "cms:manage")) return { ok: false, error: "Not allowed." };
  const p = z.object({
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/, "Slug may use lowercase letters, numbers and dashes."),
    title: z.string().trim().min(1).max(140),
    html: z.string().max(20000),
    seoTitle: z.string().max(70).optional(),
    seoDescription: z.string().max(170).optional(),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check the form." };
  const blocks = parseBlocks([{ type: "richText", html: p.data.html }]);
  const existing = await db.cmsPage.findUnique({ where: { slug: p.data.slug } });
  const page = await db.cmsPage.upsert({
    where: { slug: p.data.slug },
    create: { slug: p.data.slug, title: p.data.title, blocks, status: p.data.status, seoTitle: p.data.seoTitle || null, seoDescription: p.data.seoDescription || null },
    update: { title: p.data.title, blocks, status: p.data.status, seoTitle: p.data.seoTitle || null, seoDescription: p.data.seoDescription || null },
  });
  if (existing) await db.cmsPageRevision.create({ data: { pageId: page.id, title: existing.title, blocks: existing.blocks as object, authorId: user.id } });
  await audit(user.id, p.data.status === "PUBLISHED" ? "cms.publish" : "cms.save", "CmsPage", page.id);
  revalidatePath(`/${page.slug}`);
  revalidatePath("/admin/cms");
  return { ok: true, message: p.data.status === "PUBLISHED" ? "Published." : "Saved." };
}

export default async function Cms() {
  const user = await requirePortal("admin");
  if (!can(user.role, "cms:manage")) redirect("/admin");
  const pages = await db.cmsPage.findMany({ orderBy: { updatedAt: "desc" }, take: 100 });
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Website pages</h1>
      {pages.length === 0 ? <Empty title="No pages yet" /> : (
        <Table head={["Title", "URL", "Status", "Updated"]}>
          {pages.map((p) => <tr key={p.id}><td className="font-bold">{p.title}</td><td>/{p.slug}</td><td>{p.status.toLowerCase()}</td><td>{p.updatedAt.toLocaleDateString("en-IN")}</td></tr>)}
        </Table>
      )}
      <section className="max-w-2xl rounded-2xl border-2 border-[#E3E6F5] bg-white p-6">
        <h2 className="mb-4 text-xl font-black text-navy-800">Create or update a page</h2>
        <p className="mb-4 text-navy-600">Using an existing URL updates that page and keeps the previous version in its revision history. Content is sanitized; scripts are never kept.</p>
        <ActionForm action={savePage} submitLabel="Save page">
          <div><label className="label" htmlFor="slug">URL slug</label><input id="slug" name="slug" required className="input" placeholder="about" /></div>
          <div><label className="label" htmlFor="title">Title</label><input id="title" name="title" required className="input" /></div>
          <div><label className="label" htmlFor="html">Content (basic HTML: p, h2, ul, a)</label><textarea id="html" name="html" rows={8} className="input py-3 font-mono text-sm" /></div>
          <div><label className="label" htmlFor="seoTitle">SEO title</label><input id="seoTitle" name="seoTitle" className="input" /></div>
          <div><label className="label" htmlFor="seoDescription">SEO description</label><input id="seoDescription" name="seoDescription" className="input" /></div>
          <div><label className="label" htmlFor="status">Status</label><select id="status" name="status" className="input"><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></select></div>
        </ActionForm>
      </section>
    </>
  );
}
