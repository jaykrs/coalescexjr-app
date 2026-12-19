import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { fillDailySeries, type DayRow } from "./series";

type Raw = { day: string; value: number }[];

/** Daily money collected (confirmed payments) in IST, last `days` days. */
export async function revenueSeries(days: number): Promise<DayRow[]> {
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await db.$queryRaw<Raw>(Prisma.sql`
    SELECT to_char(("verifiedAt" AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day, SUM(amount)::float8 AS value
    FROM "Payment" WHERE status = 'SUCCESS' AND "verifiedAt" >= ${since} GROUP BY 1`);
  return fillDailySeries(rows, days);
}

/** Daily new accounts, optionally for one role. */
export async function signupSeries(days: number, role?: "PARENT" | "STUDENT" | "INSTRUCTOR"): Promise<DayRow[]> {
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await db.$queryRaw<Raw>(Prisma.sql`
    SELECT to_char(("createdAt" AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day, COUNT(*)::float8 AS value
    FROM "User" WHERE "createdAt" >= ${since} ${role ? Prisma.sql`AND role = ${role}::"Role"` : Prisma.empty} GROUP BY 1`);
  return fillDailySeries(rows, days);
}

export async function paymentSummary(days: number) {
  const since = new Date(Date.now() - days * 86_400_000);
  const [byMethod, outcomes, refunds, waiting, awaitingProof, allTime] = await Promise.all([
    db.payment.groupBy({ by: ["method"], where: { status: "SUCCESS", verifiedAt: { gte: since } }, _sum: { amount: true }, _count: true }),
    db.payment.groupBy({ by: ["status"], where: { method: "PAYU", createdAt: { gte: since }, status: { in: ["SUCCESS", "FAILED", "CANCELLED"] } }, _count: true }),
    db.refund.aggregate({ where: { status: "PROCESSED", processedAt: { gte: since } }, _sum: { amount: true }, _count: true }),
    db.payment.aggregate({ where: { status: "AWAITING_CONFIRMATION" }, _sum: { amount: true }, _count: true }),
    db.payment.count({ where: { status: "INITIATED", method: { in: ["UPI", "BANK_TRANSFER"] } } }),
    db.payment.aggregate({ where: { status: "SUCCESS" }, _sum: { amount: true } }),
  ]);
  const num = (d: Prisma.Decimal | null | undefined) => Number(d ?? 0);
  const gross = byMethod.reduce((s, m) => s + num(m._sum.amount), 0);
  const success = outcomes.find((o) => o.status === "SUCCESS")?._count ?? 0;
  const unsuccessful = outcomes.filter((o) => o.status !== "SUCCESS").reduce((s, o) => s + o._count, 0);
  return {
    gross,
    refunded: num(refunds._sum.amount),
    refundCount: refunds._count,
    net: gross - num(refunds._sum.amount),
    byMethod: byMethod.map((m) => ({ method: m.method, amount: num(m._sum.amount), count: m._count })),
    onlineSuccess: success,
    onlineUnsuccessful: unsuccessful,
    waitingCount: waiting._count,
    waitingAmount: num(waiting._sum.amount),
    awaitingProof,
    allTime: num(allTime._sum.amount),
  };
}

export async function onboardingSummary(days: number) {
  const since = new Date(Date.now() - days * 86_400_000);
  const [parents, newParents, parentsWithChild, parentsEnrolled, students, newStudents, instructorsVerified, instructorsPending, staff] = await Promise.all([
    db.user.count({ where: { role: "PARENT" } }),
    db.user.count({ where: { role: "PARENT", createdAt: { gte: since } } }),
    db.parentProfile.count({ where: { children: { some: {} } } }),
    db.parentProfile.count({ where: { children: { some: { student: { enrollments: { some: { status: "ACTIVE" } } } } } } }),
    db.studentProfile.count(),
    db.studentProfile.count({ where: { createdAt: { gte: since } } }),
    db.instructorProfile.count({ where: { verified: true } }),
    db.instructorProfile.count({ where: { verified: false } }),
    db.user.count({ where: { role: { in: ["SUPER_ADMIN", "ADMIN", "CONTENT_EDITOR", "SUPPORT"] }, status: "ACTIVE" } }),
  ]);
  return { parents, newParents, parentsWithChild, parentsEnrolled, students, newStudents, instructorsVerified, instructorsPending, staff };
}
