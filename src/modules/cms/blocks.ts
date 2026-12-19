import { z } from "zod";
import sanitizeHtml from "sanitize-html";

/** Safe, structured CMS blocks. No arbitrary HTML or scripts are ever stored or rendered. */
export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "strong", "em", "u", "s", "code", "pre", "hr", "ul", "ol", "li", "h2", "h3", "h4", "blockquote", "a"],
    allowedAttributes: { a: ["href", "title", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }) },
  });
}

/** Plain text of an HTML fragment, used to check that a rich text field is not just empty tags. */
export function htmlToText(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/&nbsp;|\s+/g, " ").trim();
}

const escapeHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Older content was saved as plain text with line breaks. Show it as paragraphs; real HTML passes through sanitized. */
export function toRichHtml(value: string): string {
  if (/<\/?[a-z][\s\S]*>/i.test(value)) return sanitizeRichText(value);
  return value.split(/\n{2,}/).map((para) => `<p>${escapeHtml(para.trim()).replace(/\n/g, "<br>")}</p>`).filter((x) => x !== "<p></p>").join("");
}

const link = z.object({ label: z.string().min(1).max(60), href: z.string().max(300) });

export const blockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hero"), heading: z.string().max(140), subheading: z.string().max(300), primary: link.optional(), secondary: link.optional() }),
  z.object({ type: z.literal("richText"), html: z.string().max(20000) }),
  z.object({ type: z.literal("courseGrid"), heading: z.string().max(100), limit: z.number().int().min(1).max(12).default(6) }),
  z.object({ type: z.literal("instructorGrid"), heading: z.string().max(100), limit: z.number().int().min(1).max(12).default(4) }),
  z.object({ type: z.literal("testimonials"), heading: z.string().max(100) }),
  z.object({ type: z.literal("faq"), heading: z.string().max(100) }),
  z.object({ type: z.literal("eventList"), heading: z.string().max(100) }),
  z.object({ type: z.literal("cta"), heading: z.string().max(140), body: z.string().max(300), button: link }),
  z.object({ type: z.literal("stats"), items: z.array(z.object({ label: z.string().max(60), value: z.string().max(20) })).max(6) }),
]);

export const blocksSchema = z.array(blockSchema).max(60);
export type Block = z.infer<typeof blockSchema>;

/** Validate and sanitize before persisting. Throws on invalid input. */
export function parseBlocks(input: unknown): Block[] {
  const blocks = blocksSchema.parse(input);
  return blocks.map((b) => (b.type === "richText" ? { ...b, html: sanitizeRichText(b.html) } : b));
}

/** Only same-site paths or http(s) URLs are allowed in links. */
export function safeHref(href: string): string {
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  try {
    const u = new URL(href);
    return u.protocol === "https:" || u.protocol === "http:" ? href : "#";
  } catch {
    return "#";
  }
}
