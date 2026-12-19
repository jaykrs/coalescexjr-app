import { ActionForm } from "@/components/forms/ActionForm";
import { BlockEditor, type EditorBlock } from "@/components/editor/BlockEditor";
import { savePage } from "@/modules/cms/actions";

type Page = { id: string; slug: string; title: string; status: string; seoTitle: string | null; seoDescription: string | null; noIndex: boolean };

export function PageForm({ page, blocks }: { page?: Page; blocks: EditorBlock[] }) {
  return (
    <ActionForm action={savePage} submitLabel={page ? "Save page" : "Create page"} className="space-y-5">
      {page && <input type="hidden" name="id" value={page.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="title">Page title</label><input id="title" name="title" required maxLength={140} defaultValue={page?.title} className="input" /></div>
        <div><label className="label" htmlFor="slug">Web address</label>
          <div className="flex items-center gap-1"><span className="font-bold text-navy-600">/</span><input id="slug" name="slug" required maxLength={80} defaultValue={page?.slug} className="input" placeholder="about-us" aria-describedby="slug-hint" /></div>
          <p id="slug-hint" className="mt-1 text-sm text-navy-600">{page ? "Changing this changes the page's link. The old link will stop working." : "Lowercase letters, numbers and dashes."}</p></div>
      </div>
      <div><span className="label">Page content</span><BlockEditor name="blocks" initial={blocks} /></div>
      <details className="rounded-2xl border-2 border-[#E3E6F5] bg-white p-4">
        <summary className="cursor-pointer font-extrabold text-navy-800">Search engine details</summary>
        <div className="mt-3 space-y-3">
          <div><label className="label" htmlFor="seoTitle">SEO title (70 characters at most)</label><input id="seoTitle" name="seoTitle" maxLength={70} defaultValue={page?.seoTitle ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="seoDescription">SEO description (170 characters at most)</label><input id="seoDescription" name="seoDescription" maxLength={170} defaultValue={page?.seoDescription ?? ""} className="input" /></div>
          <label className="flex items-center gap-2"><input type="checkbox" name="noIndex" defaultChecked={page?.noIndex} className="h-5 w-5" /> Ask search engines not to list this page (it is also left out of the sitemap)</label>
        </div>
      </details>
      <div className="max-w-xs"><label className="label" htmlFor="status">Status</label>
        <select id="status" name="status" defaultValue={page?.status ?? "DRAFT"} className="input"><option value="DRAFT">Draft (not visible)</option><option value="PUBLISHED">Published (live)</option><option value="ARCHIVED">Archived (hidden)</option></select></div>
    </ActionForm>
  );
}
