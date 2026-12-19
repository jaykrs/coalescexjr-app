import { RichTextEditor } from "@/components/editor/RichTextEditor";
import { toRichHtml } from "@/modules/cms/blocks";
type Opt = { id: string; name: string };
type Course = {
  title: string; slug: string; subjectId: string; level: string; deliveryMode: string; minAge: number; maxAge: number; durationWeeks: number;
  price: string; summary: string; description: string; outcomes: string[]; prerequisites: string[]; gradeIds: string[];
};

export function CourseDetailsFields({ subjects, grades, course }: { subjects: Opt[]; grades: Opt[]; course?: Course }) {
  return (
    <>
      <div><label className="label" htmlFor="title">Title</label><input id="title" name="title" required minLength={3} maxLength={120} defaultValue={course?.title} className="input" /></div>
      {!course && <div><label className="label" htmlFor="slug">URL slug (optional, made from the title if empty)</label><input id="slug" name="slug" maxLength={80} className="input" /><p className="mt-1 text-sm text-navy-600">The URL cannot be changed after creation.</p></div>}
      <div className="grid gap-4 sm:grid-cols-3">
        <div><label className="label" htmlFor="subjectId">Subject</label><select id="subjectId" name="subjectId" required defaultValue={course?.subjectId} className="input">{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div><label className="label" htmlFor="level">Level</label><select id="level" name="level" defaultValue={course?.level ?? "BEGINNER"} className="input"><option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option></select></div>
        <div><label className="label" htmlFor="deliveryMode">Delivery</label><select id="deliveryMode" name="deliveryMode" defaultValue={course?.deliveryMode ?? "LIVE_ONLINE"} className="input"><option value="LIVE_ONLINE">Live online</option><option value="RECORDED">Recorded</option><option value="HYBRID">Live and recorded</option></select></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <div><label className="label" htmlFor="minAge">Min age</label><input id="minAge" name="minAge" type="number" min={3} max={18} required defaultValue={course?.minAge ?? 6} className="input" /></div>
        <div><label className="label" htmlFor="maxAge">Max age</label><input id="maxAge" name="maxAge" type="number" min={3} max={18} required defaultValue={course?.maxAge ?? 12} className="input" /></div>
        <div><label className="label" htmlFor="durationWeeks">Weeks</label><input id="durationWeeks" name="durationWeeks" type="number" min={1} max={104} required defaultValue={course?.durationWeeks ?? 8} className="input" /></div>
        <div><label className="label" htmlFor="price">Price (INR)</label><input id="price" name="price" inputMode="decimal" required defaultValue={course?.price} className="input" placeholder="4999" /></div>
      </div>
      <fieldset><legend className="label">Grades</legend>
        <div className="flex flex-wrap gap-4">{grades.map((g) => <label key={g.id} className="flex items-center gap-2"><input type="checkbox" name="gradeIds" value={g.id} defaultChecked={course?.gradeIds.includes(g.id)} className="h-5 w-5" /> {g.name}</label>)}</div></fieldset>
      <div><label className="label" htmlFor="summary">Summary (shown on cards)</label><input id="summary" name="summary" required maxLength={300} defaultValue={course?.summary} className="input" /></div>
      <RichTextEditor name="description" label="Description (shown on the course page)" defaultValue={course ? toRichHtml(course.description) : ""} minHeight={220} />
      <div><label className="label" htmlFor="outcomes">What children will learn (one per line)</label><textarea id="outcomes" name="outcomes" rows={4} defaultValue={course?.outcomes.join("\n")} className="input py-3" /></div>
      <div><label className="label" htmlFor="prerequisites">Before they start (one per line)</label><textarea id="prerequisites" name="prerequisites" rows={3} defaultValue={course?.prerequisites.join("\n")} className="input py-3" /></div>
    </>
  );
}
