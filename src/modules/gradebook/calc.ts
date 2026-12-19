export type GradeItem = { marks: number; maxMarks: number; weight: number; released: boolean };

/**
 * Weighted percentage across assessments. Unreleased grades are excluded when
 * `onlyReleased` is set (student and parent views never see draft grades).
 */
export function weightedPercent(items: GradeItem[], onlyReleased: boolean): number | null {
  const used = items.filter((i) => (!onlyReleased || i.released) && i.maxMarks > 0 && i.weight > 0);
  const totalWeight = used.reduce((s, i) => s + i.weight, 0);
  if (totalWeight === 0) return null;
  const score = used.reduce((s, i) => s + (i.marks / i.maxMarks) * i.weight, 0);
  return Math.round((score / totalWeight) * 10000) / 100;
}

export function letterGrade(percent: number): string {
  if (percent >= 90) return "A+";
  if (percent >= 80) return "A";
  if (percent >= 70) return "B";
  if (percent >= 60) return "C";
  if (percent >= 50) return "D";
  return "Needs support";
}

export type SubmissionTiming = "ON_TIME" | "LATE" | "REJECTED";

export function submissionTiming(now: Date, dueAt: Date, allowLate: boolean): SubmissionTiming {
  if (now <= dueAt) return "ON_TIME";
  return allowLate ? "LATE" : "REJECTED";
}

export function marksValid(marks: number, maxMarks: number): boolean {
  return Number.isFinite(marks) && marks >= 0 && marks <= maxMarks;
}
