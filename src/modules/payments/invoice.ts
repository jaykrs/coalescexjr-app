import { db } from "@/lib/db";

/** Loads everything an invoice needs. Pass parentUserId to scope the lookup to that parent's own order. */
export async function loadInvoice(orderId: string, scope?: { parentUserId: string }) {
  const order = await db.order.findFirst({
    where: { id: orderId, ...(scope ? { parent: { userId: scope.parentUserId } } : {}) },
    include: {
      invoice: true,
      parent: { include: { user: { select: { name: true, email: true } } } },
      payments: { where: { status: "SUCCESS" }, orderBy: { verifiedAt: "desc" }, take: 1 },
      refunds: { where: { status: "PROCESSED" }, orderBy: { createdAt: "asc" } },
      items: { include: { cohort: { include: { course: { select: { title: true } } } } } },
    },
  });
  // An invoice exists only after a payment was verified (PayU) or confirmed by an admin (UPI / bank transfer).
  if (!order || !order.invoice) return null;
  const students = await db.studentProfile.findMany({ where: { id: { in: order.items.map((i) => i.studentId) } }, select: { id: true, displayName: true } });
  const nameOf = new Map(students.map((s) => [s.id, s.displayName]));
  return { order, invoice: order.invoice, payment: order.payments[0] ?? null, lines: order.items.map((i) => ({ id: i.id, title: i.cohort.course.title, cohort: i.cohort.name, student: nameOf.get(i.studentId) ?? "Student", price: i.unitPrice.toString() })) };
}

