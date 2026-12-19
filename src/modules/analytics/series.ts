export type DayRow = { day: string; value: number };

/** ISO date (YYYY-MM-DD) of an instant in a timezone. */
export function dayKey(d: Date, timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Fill gaps so a chart always has one point per day, oldest first. */
export function fillDailySeries(rows: DayRow[], days: number, now = new Date(), timeZone = "Asia/Kolkata"): DayRow[] {
  const byDay = new Map(rows.map((r) => [r.day, r.value]));
  const out: DayRow[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKey(new Date(now.getTime() - i * 86_400_000), timeZone);
    out.push({ day: key, value: byDay.get(key) ?? 0 });
  }
  return out;
}

export function sum(rows: DayRow[]): number {
  return rows.reduce((s, r) => s + r.value, 0);
}

export function pct(part: number, whole: number): string {
  return whole === 0 ? "0%" : `${Math.round((part / whole) * 100)}%`;
}
