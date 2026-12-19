"use client";

import { useState } from "react";
import { RichTextEditor } from "@/components/editor/RichTextEditor";

type Link = { label: string; href: string };
export type EditorBlock =
  | { type: "hero"; heading: string; subheading: string; primary?: Link; secondary?: Link }
  | { type: "richText"; html: string }
  | { type: "courseGrid"; heading: string; limit: number }
  | { type: "instructorGrid"; heading: string; limit: number }
  | { type: "testimonials"; heading: string }
  | { type: "faq"; heading: string }
  | { type: "eventList"; heading: string }
  | { type: "cta"; heading: string; body: string; button: Link }
  | { type: "stats"; items: { label: string; value: string }[] };

const LABEL: Record<EditorBlock["type"], string> = { hero: "Banner", richText: "Text", courseGrid: "Course list", instructorGrid: "Instructor list", testimonials: "Testimonials", faq: "Questions and answers", eventList: "Event list", cta: "Call to action", stats: "Numbers" };
const fresh = (t: EditorBlock["type"]): EditorBlock => {
  switch (t) {
    case "hero": return { type: t, heading: "", subheading: "" };
    case "richText": return { type: t, html: "" };
    case "courseGrid": case "instructorGrid": return { type: t, heading: "", limit: 6 };
    case "cta": return { type: t, heading: "", body: "", button: { label: "", href: "/" } };
    case "stats": return { type: t, items: [{ label: "", value: "" }] };
    default: return { type: t, heading: "" };
  }
};
type Item = { key: number; block: EditorBlock };
let seq = 0;

/** Ordered list of page blocks. Serialised into one hidden JSON field; the server validates and sanitizes it again. */
export function BlockEditor({ name, initial }: { name: string; initial: EditorBlock[] }) {
  const [items, setItems] = useState<Item[]>(() => initial.map((block) => ({ key: ++seq, block })));
  const [adding, setAdding] = useState<EditorBlock["type"]>("richText");
  const set = (key: number, block: EditorBlock) => setItems((xs) => xs.map((x) => (x.key === key ? { key, block } : x)));
  const move = (i: number, d: -1 | 1) => setItems((xs) => { const j = i + d; if (j < 0 || j >= xs.length) return xs; const c = [...xs]; [c[i], c[j]] = [c[j], c[i]]; return c; });
  const field = (label: string, value: string, on: (v: string) => void, opts: { area?: boolean; max?: number } = {}) => (
    <label className="block"><span className="label">{label}</span>{opts.area
      ? <textarea className="input py-3" rows={3} maxLength={opts.max} value={value} onChange={(e) => on(e.target.value)} />
      : <input className="input" maxLength={opts.max} value={value} onChange={(e) => on(e.target.value)} />}</label>
  );

  return (
    <div className="space-y-4">
      <input type="hidden" name={name} value={JSON.stringify(items.map((x) => x.block))} />
      {items.length === 0 && <p className="rounded-2xl border-2 border-dashed border-[#C9CFEE] p-4 text-navy-600">This page has no sections yet. Add one below.</p>}
      {items.map(({ key, block: b }, i) => (
        <fieldset key={key} className="space-y-3 rounded-2xl border-2 border-[#E3E6F5] bg-white p-4">
          <legend className="px-2 font-extrabold text-navy-800">Section {i + 1}: {LABEL[b.type]}</legend>
          {b.type === "richText" && <RichTextEditor label="Text" defaultValue={b.html} onHtml={(html) => set(key, { ...b, html })} />}
          {b.type === "hero" && (<>
            {field("Heading", b.heading, (v) => set(key, { ...b, heading: v }), { max: 140 })}
            {field("Sub-heading", b.subheading, (v) => set(key, { ...b, subheading: v }), { area: true, max: 300 })}
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Main button text", b.primary?.label ?? "", (v) => set(key, { ...b, primary: v ? { label: v, href: b.primary?.href ?? "/" } : undefined }), { max: 60 })}
              {field("Main button link (e.g. /courses)", b.primary?.href ?? "", (v) => b.primary && set(key, { ...b, primary: { ...b.primary, href: v } }), { max: 300 })}
              {field("Second button text", b.secondary?.label ?? "", (v) => set(key, { ...b, secondary: v ? { label: v, href: b.secondary?.href ?? "/" } : undefined }), { max: 60 })}
              {field("Second button link", b.secondary?.href ?? "", (v) => b.secondary && set(key, { ...b, secondary: { ...b.secondary, href: v } }), { max: 300 })}
            </div></>)}
          {(b.type === "courseGrid" || b.type === "instructorGrid") && (<>
            {field("Heading", b.heading, (v) => set(key, { ...b, heading: v }), { max: 100 })}
            <label className="block"><span className="label">How many to show (1 to 12)</span><input className="input w-32" type="number" min={1} max={12} value={b.limit} onChange={(e) => set(key, { ...b, limit: Math.min(12, Math.max(1, Number(e.target.value) || 1)) })} /></label></>)}
          {(b.type === "testimonials" || b.type === "faq" || b.type === "eventList") && field("Heading", b.heading, (v) => set(key, { ...b, heading: v }), { max: 100 })}
          {b.type === "cta" && (<>
            {field("Heading", b.heading, (v) => set(key, { ...b, heading: v }), { max: 140 })}
            {field("Text", b.body, (v) => set(key, { ...b, body: v }), { area: true, max: 300 })}
            <div className="grid gap-3 sm:grid-cols-2">
              {field("Button text", b.button.label, (v) => set(key, { ...b, button: { ...b.button, label: v } }), { max: 60 })}
              {field("Button link", b.button.href, (v) => set(key, { ...b, button: { ...b.button, href: v } }), { max: 300 })}
            </div></>)}
          {b.type === "stats" && (<>
            {b.items.map((it, n) => (
              <div key={n} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                {field(`Number ${n + 1}`, it.value, (v) => set(key, { ...b, items: b.items.map((x, m) => (m === n ? { ...x, value: v } : x)) }), { max: 20 })}
                {field("Label", it.label, (v) => set(key, { ...b, items: b.items.map((x, m) => (m === n ? { ...x, label: v } : x)) }), { max: 60 })}
                <button type="button" className="btn-outline min-h-[40px] px-4 text-sm" onClick={() => set(key, { ...b, items: b.items.filter((_, m) => m !== n) })} aria-label={`Remove number ${n + 1}`}>Remove</button>
              </div>))}
            {b.items.length < 6 && <button type="button" className="btn-outline min-h-[40px] px-4 text-sm" onClick={() => set(key, { ...b, items: [...b.items, { label: "", value: "" }] })}>Add a number</button>}</>)}
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" className="btn-outline min-h-[40px] px-4 text-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move section ${i + 1} up`}>Move up</button>
            <button type="button" className="btn-outline min-h-[40px] px-4 text-sm" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move section ${i + 1} down`}>Move down</button>
            <button type="button" className="btn-outline min-h-[40px] px-4 text-sm" onClick={() => { if (window.confirm("Remove this section?")) setItems((xs) => xs.filter((x) => x.key !== key)); }} aria-label={`Remove section ${i + 1}`}>Remove</button>
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-end gap-3">
        <label><span className="label">Add a section</span>
          <select className="input" value={adding} onChange={(e) => setAdding(e.target.value as EditorBlock["type"])}>{(Object.keys(LABEL) as EditorBlock["type"][]).map((t) => <option key={t} value={t}>{LABEL[t]}</option>)}</select></label>
        <button type="button" className="btn-primary" onClick={() => setItems((xs) => [...xs, { key: ++seq, block: fresh(adding) }])}>Add section</button>
      </div>
    </div>
  );
}
