import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { RichTextEditor } from "@/components/editor/RichTextEditor";
import { ActionForm } from "@/components/forms/ActionForm";
import { addLesson, addModule, deleteLesson, deleteModule, moveLesson, moveModule, renameModule, setLessonStatus, updateLesson } from "@/modules/courses/actions";
import { isAdminRole } from "@/modules/courses/rules";

const TYPES = [["RICH_TEXT", "Text lesson"], ["VIDEO", "Video (link)"], ["LINK", "Web link"], ["DOCUMENT", "Document or worksheet (link)"]] as const;
const BADGE: Record<string, string> = { DRAFT: "bg-navy-50 text-navy-800", REVIEW: "bg-sun-100 text-[#5B4300]", PUBLISHED: "bg-teal-50 text-teal-600", ARCHIVED: "bg-coral-100 text-[#7A1F13]" };

function LessonFields({ lesson }: { lesson?: { title: string; type: string; body: string | null; externalUrl: string | null; durationSec: number | null } }) {
  return (
    <>
      <div><label className="label">Title</label><input name="title" required maxLength={140} defaultValue={lesson?.title} className="input" /></div>
      <div><label className="label">Type</label>
        <select name="type" defaultValue={lesson?.type ?? "RICH_TEXT"} className="input">{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <RichTextEditor name="body" label="Lesson text (for text lessons; optional notes for others)" defaultValue={lesson?.body ?? ""} minHeight={140} />
      <div><label className="label">Link (https://, for video, web link and resource lessons)</label><input name="externalUrl" type="url" defaultValue={lesson?.externalUrl ?? ""} className="input" /></div>
      <div><label className="label">Length in minutes (optional)</label><input name="durationMin" type="number" min={0} max={600} defaultValue={lesson?.durationSec ? Math.round(lesson.durationSec / 60) : ""} className="input w-32" /></div>
    </>
  );
}

const Hidden = ({ name, value }: { name: string; value: string }) => <input type="hidden" name={name} value={value} />;

/** Module and lesson editor. Every action re-checks permission on the server; this only shapes the UI. */
export async function CurriculumEditor({ courseId, role }: { courseId: string; role: Role }) {
  const modules = await db.courseModule.findMany({ where: { courseId }, orderBy: { position: "asc" }, include: { lessons: { orderBy: { position: "asc" } } } });
  const admin = isAdminRole(role);

  return (
    <section aria-labelledby="curriculum" className="space-y-4">
      <h2 id="curriculum" className="text-xl font-black text-navy-800">Curriculum</h2>
      <p className="text-navy-600">Lessons start as drafts. {admin ? "Publish a lesson to show it to enrolled students and on the course page." : "Submit lessons for review. An administrator publishes them."} Use the up and down buttons to reorder. Uploading files and video hosting are coming later: for now add links.</p>

      {modules.length === 0 && <p className="rounded-2xl border-2 border-dashed border-[#C9CFEE] bg-white p-6 text-center">No modules yet. Add the first one below.</p>}

      {modules.map((m, mi) => (
        <div key={m.id} className="space-y-3 rounded-2xl border-2 border-[#E3E6F5] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-black text-navy-800">Module {mi + 1}: {m.title}</h3>
            <div className="flex flex-wrap items-start gap-2">
              <ActionForm action={moveModule} quiet submitLabel="Up" ariaLabel={`Move module ${m.title} up`} className="flex"><Hidden name="id" value={m.id} /><Hidden name="dir" value="up" /></ActionForm>
              <ActionForm action={moveModule} quiet submitLabel="Down" ariaLabel={`Move module ${m.title} down`} className="flex"><Hidden name="id" value={m.id} /><Hidden name="dir" value="down" /></ActionForm>
              <ActionForm action={deleteModule} quiet submitLabel="Delete module" ariaLabel={`Delete module ${m.title}`} className="flex"><Hidden name="moduleId" value={m.id} /></ActionForm>
            </div>
          </div>
          <details><summary className="cursor-pointer font-bold text-navy-800">Rename module</summary>
            <ActionForm action={renameModule} submitLabel="Rename" className="mt-2 flex flex-wrap items-end gap-3"><Hidden name="moduleId" value={m.id} /><div><label className="label" htmlFor={`mt-${m.id}`}>Title</label><input id={`mt-${m.id}`} name="title" defaultValue={m.title} required maxLength={120} className="input min-w-[260px]" /></div></ActionForm>
          </details>

          <ul className="space-y-3">
            {m.lessons.map((l, li) => {
              const editable = admin || l.status === "DRAFT" || l.status === "REVIEW";
              return (
                <li key={l.id} className="rounded-xl bg-navy-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-bold">{li + 1}. {l.title} <span className="text-sm font-normal text-navy-600">({l.type.toLowerCase().replace("_", " ")})</span> <span className={`ml-1 rounded-full px-2.5 py-0.5 text-sm font-extrabold ${BADGE[l.status]}`}>{l.status.toLowerCase()}</span></p>
                    <div className="flex flex-wrap items-start gap-2">
                      {editable && <>
                        <ActionForm action={moveLesson} quiet submitLabel="Up" ariaLabel={`Move lesson ${l.title} up`} className="flex"><Hidden name="id" value={l.id} /><Hidden name="dir" value="up" /></ActionForm>
                        <ActionForm action={moveLesson} quiet submitLabel="Down" ariaLabel={`Move lesson ${l.title} down`} className="flex"><Hidden name="id" value={l.id} /><Hidden name="dir" value="down" /></ActionForm>
                      </>}
                      {l.status === "DRAFT" && <ActionForm action={setLessonStatus} quiet submitLabel="Submit for review" ariaLabel={`Submit lesson ${l.title} for review`} className="flex"><Hidden name="lessonId" value={l.id} /><Hidden name="status" value="REVIEW" /></ActionForm>}
                      {l.status === "REVIEW" && !admin && <ActionForm action={setLessonStatus} quiet submitLabel="Back to draft" className="flex"><Hidden name="lessonId" value={l.id} /><Hidden name="status" value="DRAFT" /></ActionForm>}
                      {admin && l.status !== "PUBLISHED" && <ActionForm action={setLessonStatus} quiet submitLabel="Publish" ariaLabel={`Publish lesson ${l.title}`} className="flex"><Hidden name="lessonId" value={l.id} /><Hidden name="status" value="PUBLISHED" /></ActionForm>}
                      {admin && l.status === "PUBLISHED" && <ActionForm action={setLessonStatus} quiet submitLabel="Unpublish" ariaLabel={`Unpublish lesson ${l.title}`} className="flex"><Hidden name="lessonId" value={l.id} /><Hidden name="status" value="DRAFT" /></ActionForm>}
                      {editable && <ActionForm action={deleteLesson} quiet submitLabel="Delete" ariaLabel={`Delete lesson ${l.title}`} className="flex"><Hidden name="lessonId" value={l.id} /></ActionForm>}
                    </div>
                  </div>
                  {editable ? (
                    <details className="mt-2"><summary className="cursor-pointer font-bold text-navy-800">Edit lesson</summary>
                      <ActionForm action={updateLesson} submitLabel="Save lesson" className="mt-3 max-w-2xl space-y-3"><Hidden name="lessonId" value={l.id} /><LessonFields lesson={l} /></ActionForm></details>
                  ) : <p className="mt-1 text-sm text-navy-600">Published lessons can be changed by an administrator.</p>}
                </li>
              );
            })}
          </ul>

          <details><summary className="cursor-pointer font-bold text-teal-600">+ Add a lesson to this module</summary>
            <ActionForm action={addLesson} submitLabel="Add lesson" className="mt-3 max-w-2xl space-y-3"><Hidden name="moduleId" value={m.id} /><LessonFields /></ActionForm></details>
        </div>
      ))}

      <div className="max-w-xl rounded-2xl border-2 border-[#E3E6F5] bg-white p-5">
        <h3 className="mb-3 text-lg font-black text-navy-800">Add a module</h3>
        <ActionForm action={addModule} submitLabel="Add module" className="flex flex-wrap items-end gap-3"><Hidden name="courseId" value={courseId} />
          <div><label className="label" htmlFor="newModule">Module title</label><input id="newModule" name="title" required maxLength={120} className="input min-w-[260px]" /></div></ActionForm>
      </div>
    </section>
  );
}
