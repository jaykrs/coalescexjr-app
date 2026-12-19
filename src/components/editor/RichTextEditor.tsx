"use client";

import { useEffect, useId, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";

/**
 * Rich text editor (Tiptap). Writes its HTML into a hidden input so it works inside any form or server action.
 * The server sanitizes again on save, so what is stored never depends on this component.
 * `onHtml` lets a parent that keeps state (the page block editor) receive changes.
 */
export function RichTextEditor({ name, label, defaultValue = "", onHtml, minHeight = 180 }: { name?: string; label: string; defaultValue?: string; onHtml?: (html: string) => void; minHeight?: number }) {
  const id = useId();
  const [html, setHtml] = useState(defaultValue);
  const editor = useEditor({
    immediatelyRender: false, // avoids a server/client mismatch in Next.js
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, horizontalRule: {} }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"], HTMLAttributes: { rel: "noopener noreferrer" } }),
    ],
    content: defaultValue,
    editorProps: { attributes: { id, role: "textbox", "aria-multiline": "true", "aria-label": label, class: "prose-cx space-y-3 px-4 py-3 outline-none [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:pl-3 [&_h2]:text-2xl [&_h2]:font-black [&_h3]:text-xl [&_h3]:font-extrabold [&_li]:ml-6 [&_ol]:list-decimal [&_ul]:list-disc", style: `min-height:${minHeight}px` } },
    onUpdate: ({ editor: e }) => { const v = e.isEmpty ? "" : e.getHTML(); setHtml(v); onHtml?.(v); },
  });
  useEffect(() => () => { editor?.destroy(); }, [editor]);

  const Btn = ({ label: l, on, run, children }: { label: string; on?: boolean; run: () => void; children: React.ReactNode }) => (
    <button type="button" aria-label={l} title={l} aria-pressed={on ?? false} onMouseDown={(e) => e.preventDefault()} onClick={run} className={`min-h-[40px] min-w-[40px] rounded-lg px-2 text-sm font-extrabold ${on ? "bg-navy-800 text-white" : "bg-white text-navy-800 hover:bg-navy-50"}`}>{children}</button>
  );
  const setLink = () => {
    if (!editor) return;
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link address (https://…). Leave empty to remove the link.", prev ?? "https://");
    if (url === null) return;
    if (url.trim() === "") { editor.chain().focus().extendMarkRange("link").unsetLink().run(); return; }
    if (!/^(https?:\/\/|mailto:)/i.test(url.trim())) { window.alert("The link must start with https:// or mailto:"); return; }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="overflow-hidden rounded-2xl border-2 border-[#C9CFEE] bg-white focus-within:border-navy-800">
        <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap gap-1 border-b-2 border-[#E3E6F5] bg-navy-50 p-1.5">
          {editor && (<>
            <Btn label="Bold" on={editor.isActive("bold")} run={() => editor.chain().focus().toggleBold().run()}>B</Btn>
            <Btn label="Italic" on={editor.isActive("italic")} run={() => editor.chain().focus().toggleItalic().run()}><em>I</em></Btn>
            <Btn label="Underline" on={editor.isActive("underline")} run={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></Btn>
            <Btn label="Strikethrough" on={editor.isActive("strike")} run={() => editor.chain().focus().toggleStrike().run()}><s>S</s></Btn>
            <Btn label="Heading" on={editor.isActive("heading", { level: 2 })} run={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</Btn>
            <Btn label="Subheading" on={editor.isActive("heading", { level: 3 })} run={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>H3</Btn>
            <Btn label="Bulleted list" on={editor.isActive("bulletList")} run={() => editor.chain().focus().toggleBulletList().run()}>• List</Btn>
            <Btn label="Numbered list" on={editor.isActive("orderedList")} run={() => editor.chain().focus().toggleOrderedList().run()}>1. List</Btn>
            <Btn label="Quote" on={editor.isActive("blockquote")} run={() => editor.chain().focus().toggleBlockquote().run()}>“ ”</Btn>
            <Btn label="Code" on={editor.isActive("code")} run={() => editor.chain().focus().toggleCode().run()}>{"</>"}</Btn>
            <Btn label="Divider line" run={() => editor.chain().focus().setHorizontalRule().run()}>—</Btn>
            <Btn label="Link" on={editor.isActive("link")} run={setLink}>Link</Btn>
            <Btn label="Undo" run={() => editor.chain().focus().undo().run()}>↶</Btn>
            <Btn label="Redo" run={() => editor.chain().focus().redo().run()}>↷</Btn>
          </>)}
        </div>
        <EditorContent editor={editor} />
      </div>
      {name && <input type="hidden" name={name} value={html} />}
    </div>
  );
}
