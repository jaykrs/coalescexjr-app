"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { blocksSchema, parseBlocks } from "@/modules/cms/blocks";
import { slugProblem } from "@/modules/cms/slugs";
import type { ActionResult } from "@/modules/learning/actions";

const fail = (error: string): ActionResult => ({ ok: false, error });
async function editor() {
  const u = await getCurrentUser();
  return u && can(u.role, "cms:manage") ? u : null;
}
const optionalId = z.string().uuid().optional().or(z.literal("").transform(() => undefined));

const pageSchema = z.object({
  id: optionalId,
  slug: z.string().trim().toLowerCase(),
  title: z.string().trim().min(1, "Give the page a title.").max(140),
  blocks: z.string().max(200_000),
  seoTitle: z.string().trim().max(70, "SEO title: 70 characters at most.").optional(),
  seoDescription: z.string().trim().max(170, "SEO description: 170 characters at most.").optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});

function refreshSite(slug: string) {
  revalidatePath(`/${slug}`);
  revalidatePath("/admin/cms");
  revalidatePath("/sitemap.xml");
  revalidatePath("/site-map");
}

/** Create (no id) or update (id) a page. Updating keeps the previous version in the revision history. */
export async function savePage(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await editor();
  if (!user) return fail("You are not allowed to edit pages.");
  const p = pageSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Please check the form.");
  const d = p.data;
  const problem = slugProblem(d.slug);
  if (problem) return fail(problem);

  let blocks;
  try {
    blocks = parseBlocks(JSON.parse(d.blocks));
  } catch {
    return fail("Some section is incomplete. Check headings, button texts and links, then save again.");
  }
  if (d.status === "PUBLISHED" && blocks.length === 0) return fail("Add at least one section before publishing.");
  const noIndex = fd.get("noIndex") === "on";
  const data = { slug: d.slug, title: d.title, blocks, status: d.status, seoTitle: d.seoTitle || null, seoDescription: d.seoDescription || null, noIndex };

  try {
    if (!d.id) {
      const page = await db.cmsPage.create({ data });
      await audit(user.id, "cms.create", "CmsPage", page.id);
      refreshSite(page.slug);
      redirect(`/admin/cms/${page.id}?created=1`);
    }
    const existing = await db.cmsPage.findUnique({ where: { id: d.id } });
    if (!existing) return fail("That page no longer exists. It may have been deleted.");
    const [, page] = await db.$transaction([
      db.cmsPageRevision.create({ data: { pageId: existing.id, title: existing.title, blocks: existing.blocks as Prisma.InputJsonValue, authorId: user.id } }),
      db.cmsPage.update({ where: { id: existing.id }, data }),
    ]);
    await audit(user.id, d.status === "PUBLISHED" ? "cms.publish" : "cms.update", "CmsPage", page.id);
    refreshSite(existing.slug);
    refreshSite(page.slug);
    return { ok: true, message: d.status === "PUBLISHED" ? "Saved and live on the website." : "Saved." };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return fail("Another page already uses this address. Choose a different one.");
    throw e; // includes the redirect
  }
}

export async function deletePage(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await editor();
  if (!user) return fail("You are not allowed to delete pages.");
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return fail("Invalid page.");
  if (fd.get("confirm") !== "on") return fail("Tick the box to confirm you want to delete this page.");
  const page = await db.cmsPage.findUnique({ where: { id: id.data } });
  if (!page) return fail("That page was already deleted.");
  await db.cmsPage.delete({ where: { id: page.id } }); // revisions are removed with it
  await audit(user.id, "cms.delete", "CmsPage", page.id);
  refreshSite(page.slug);
  redirect("/admin/cms?deleted=1");
}

export async function restoreRevision(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await editor();
  if (!user) return fail("You are not allowed to edit pages.");
  const ids = z.object({ pageId: z.string().uuid(), revisionId: z.string().uuid() }).safeParse(Object.fromEntries(fd));
  if (!ids.success) return fail("Invalid request.");
  const [page, rev] = await Promise.all([db.cmsPage.findUnique({ where: { id: ids.data.pageId } }), db.cmsPageRevision.findFirst({ where: { id: ids.data.revisionId, pageId: ids.data.pageId } })]);
  if (!page || !rev) return fail("That version no longer exists.");
  const parsed = blocksSchema.safeParse(rev.blocks);
  if (!parsed.success) return fail("That older version cannot be restored because its content is no longer valid.");
  await db.$transaction([
    db.cmsPageRevision.create({ data: { pageId: page.id, title: page.title, blocks: page.blocks as Prisma.InputJsonValue, authorId: user.id } }),
    db.cmsPage.update({ where: { id: page.id }, data: { title: rev.title, blocks: parseBlocks(rev.blocks) } }),
  ]);
  await audit(user.id, "cms.restore", "CmsPage", page.id);
  refreshSite(page.slug);
  revalidatePath(`/admin/cms/${page.id}`);
  return { ok: true, message: "Restored. Reload the page to see it in the editor." };
}
