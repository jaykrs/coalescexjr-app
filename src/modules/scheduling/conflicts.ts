export type Slot = { startsAt: Date; endsAt: Date };

/** Half-open interval overlap: back-to-back sessions do not conflict. */
export function overlaps(a: Slot, b: Slot): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

export function findConflicts<T extends Slot>(candidate: Slot, existing: T[]): T[] {
  return existing.filter((e) => overlaps(candidate, e));
}

/** Students may join from `joinWindowMins` before the start until the session ends. */
export function canJoin(now: Date, s: Slot, joinWindowMins: number): boolean {
  const opens = new Date(s.startsAt.getTime() - joinWindowMins * 60_000);
  return now >= opens && now <= s.endsAt;
}

/** Display a UTC instant in a named IANA timezone (handles DST). */
export function formatInZone(date: Date, timeZone: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
    ...opts,
  }).format(date);
}
