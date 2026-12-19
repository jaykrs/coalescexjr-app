import type { Role } from "@prisma/client";

export type Status = "DRAFT" | "REVIEW" | "PUBLISHED" | "ARCHIVED";

const ADMIN_ROLES: Role[] = ["SUPER_ADMIN", "ADMIN"];
export const isAdminRole = (r: Role) => ADMIN_ROLES.includes(r);

/** Instructors may only move content between Draft and Review. Admins can also publish and archive. */
export function allowedStatuses(role: Role): Status[] {
  return isAdminRole(role) ? ["DRAFT", "REVIEW", "PUBLISHED", "ARCHIVED"] : role === "INSTRUCTOR" ? ["DRAFT", "REVIEW"] : [];
}

/** An instructor cannot pull back content that an admin already published or archived. */
export function canChangeStatus(role: Role, current: Status, next: Status): boolean {
  if (!allowedStatuses(role).includes(next)) return false;
  if (!isAdminRole(role) && (current === "PUBLISHED" || current === "ARCHIVED")) return false;
  return true;
}

export type PublishFacts = { price: number; publishedLessons: number; instructors: number; title: string; summary: string };

/** Reasons a course cannot be published yet. Empty means it can go live. */
export function publishBlockers(f: PublishFacts): string[] {
  const out: string[] = [];
  if (!f.title.trim() || !f.summary.trim()) out.push("Add a title and summary.");
  if (!(f.price > 0)) out.push("Set a price above zero.");
  if (f.instructors < 1) out.push("Assign at least one instructor.");
  if (f.publishedLessons < 1) out.push("Publish at least one lesson.");
  return out;
}

export function slugify(input: string): string {
  return input.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

/** One entry per line, trimmed, blanks removed, capped. */
export function splitLines(input: string, max = 12): string[] {
  return input.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, max).map((l) => l.slice(0, 200));
}

/** Neighbour to swap with when moving an item up or down in a position-ordered list. */
export function swapTarget<T extends { id: string; position: number }>(items: T[], id: string, dir: "up" | "down"): T | null {
  const sorted = [...items].sort((a, b) => a.position - b.position);
  const i = sorted.findIndex((x) => x.id === id);
  if (i < 0) return null;
  return sorted[dir === "up" ? i - 1 : i + 1] ?? null;
}

/** Only https links are accepted for external lesson content. */
export function safeExternalUrl(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
