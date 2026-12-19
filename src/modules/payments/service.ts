import { Prisma, type PaymentMethod } from "@prisma/client";
import { db } from "@/lib/db";
import { payuConfig, refundWithPayu, verifyPaymentWithPayu } from "@/lib/payu/client";
import { requestHash, verifyResponseHash } from "@/lib/payu/hash";
import { financialYear, formatInvoiceNumber, parseRatePct, taxStrings } from "./invoice-rules";
import { notifyRoles, notifyUser } from "@/modules/notifications/notify";
import { T } from "@/modules/notifications/templates";
import { computeTotals, newReference, toMinor } from "./pricing";
import { canReview, canSubmitProof, normaliseReference, orderStatusAfterRefund, validateRefund } from "./rules";

export class PaymentError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

/** Sensitive fields are redacted before the raw gateway response is stored. */
const REDACT = ["hash", "cardnum", "card_no", "name_on_card", "cvv", "expiry_month", "expiry_year", "bank_ref_num"];
export function redact(params: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(params).map(([k, v]) => [k, REDACT.includes(k.toLowerCase()) ? "[redacted]" : v]));
}

export type CheckoutInput = { parentUserId: string; studentId: string; cohortId: string; couponCode?: string };
type Tx = Prisma.TransactionClient;

// ───────── Shared: create the pending enrollment, order and payment ─────────

async function createPendingOrder(input: CheckoutInput, method: PaymentMethod) {
  return db.$transaction(
    async (tx) => {
      const parent = await tx.parentProfile.findUnique({ where: { userId: input.parentUserId }, include: { user: true } });
      if (!parent) throw new PaymentError("FORBIDDEN", "Parent profile not found.");

      const link = await tx.parentStudent.findUnique({ where: { parentId_studentId: { parentId: parent.id, studentId: input.studentId } } });
      if (!link) throw new PaymentError("FORBIDDEN", "This child is not linked to your account.");

      const cohort = await tx.cohort.findUnique({ where: { id: input.cohortId }, include: { course: true } });
      if (!cohort || cohort.course.status !== "PUBLISHED") throw new PaymentError("NOT_FOUND", "Course batch not found.");

      const now = new Date();
      if (cohort.enrollOpens && cohort.enrollOpens > now) throw new PaymentError("CLOSED", "Enrollment has not opened yet.");
      if (cohort.enrollCloses && cohort.enrollCloses < now) throw new PaymentError("CLOSED", "Enrollment has closed.");

      const existing = await tx.enrollment.findUnique({ where: { studentId_cohortId: { studentId: input.studentId, cohortId: cohort.id } } });
      if (existing && (existing.status === "ACTIVE" || existing.status === "COMPLETED")) {
        throw new PaymentError("DUPLICATE", "This child is already enrolled in this batch.");
      }

      const taken = await tx.enrollment.count({ where: { cohortId: cohort.id, status: { in: ["ACTIVE", "PENDING_PAYMENT"] }, NOT: { studentId: input.studentId } } });
      if (taken >= cohort.capacity) throw new PaymentError("FULL", "This batch is full.");

      const coupon = input.couponCode ? await tx.coupon.findUnique({ where: { code: input.couponCode.toUpperCase() } }) : null;
      const totals = computeTotals([cohort.course.price.toString()], coupon && { ...coupon, amountOff: coupon.amountOff?.toString() ?? null });
      if (toMinor(totals.total) <= 0) throw new PaymentError("ZERO_TOTAL", "Nothing to pay for this order.");

      await tx.enrollment.upsert({
        where: { studentId_cohortId: { studentId: input.studentId, cohortId: cohort.id } },
        create: { studentId: input.studentId, cohortId: cohort.id, status: "PENDING_PAYMENT" },
        update: { status: "PENDING_PAYMENT" },
      });

      const order = await tx.order.create({
        data: {
          reference: newReference("ORD"), parentId: parent.id, status: "PENDING", currency: cohort.course.currency,
          subtotal: totals.subtotal, discount: totals.discount, total: totals.total, couponId: coupon?.id,
          items: { create: { cohortId: cohort.id, studentId: input.studentId, unitPrice: cohort.course.price } },
        },
      });
      const txnId = newReference(method === "PAYU" ? "TXN" : "OFF");
      const payment = await tx.payment.create({ data: { orderId: order.id, txnId, method, amount: totals.total, currency: order.currency, status: "INITIATED" } });
      return { order, payment, txnId, amount: totals.total, parentUser: parent.user };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/** Creates the order's invoice once. Number comes from a per-financial-year counter incremented in the same transaction. */
async function issueInvoice(tx: Tx, orderId: string, total: string) {
  if (await tx.invoice.findUnique({ where: { orderId }, select: { id: true } })) return;
  const now = new Date();
  const fy = financialYear(now);
  const counter = await tx.invoiceSequence.upsert({ where: { fy }, create: { fy, last: 1 }, update: { last: { increment: 1 } } });
  const sellerTaxId = (process.env.INVOICE_SELLER_TAX_ID ?? "").trim();
  // Tax is shown only when both a rate and a seller tax ID are configured.
  const rate = sellerTaxId ? parseRatePct(process.env.INVOICE_GST_RATE_PCT) : 0;
  const tax = taxStrings(toMinor(total), rate);
  await tx.invoice.create({
    data: { orderId, number: formatInvoiceNumber(process.env.INVOICE_PREFIX || "CXJ", fy, counter.last), total, issuedAt: now, taxRatePct: rate, taxableValue: tax.taxableValue, taxAmount: tax.taxAmount, sellerTaxId: sellerTaxId || null },
  });
}

// ───────── Shared: settle a payment as paid (PayU verified, or offline confirmed by an admin) ─────────

/** Returns true if this call settled the payment, false if it was already settled. */
async function settlePaid(tx: Tx, paymentId: string, patch: Prisma.PaymentUpdateManyMutationInput): Promise<boolean> {
  const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: { include: { items: true } } } });
  const claimed = await tx.payment.updateMany({ where: { id: paymentId, status: { not: "SUCCESS" } }, data: { ...patch, status: "SUCCESS", verifiedAt: new Date() } });
  if (claimed.count === 0) return false;
  await tx.order.update({ where: { id: payment.orderId }, data: { status: "PAID", paidAt: new Date() } });
  for (const item of payment.order.items) {
    await tx.enrollment.update({ where: { studentId_cohortId: { studentId: item.studentId, cohortId: item.cohortId } }, data: { status: "ACTIVE", accessStartsAt: new Date() } });
  }
  if (payment.order.couponId) await tx.coupon.update({ where: { id: payment.order.couponId }, data: { usedCount: { increment: 1 } } });
  await issueInvoice(tx, payment.orderId, payment.amount.toString());
  return true;
}

async function failOrder(tx: Tx, paymentId: string, status: "FAILED" | "CANCELLED" | "REJECTED", patch: Prisma.PaymentUpdateManyMutationInput = {}): Promise<boolean> {
  const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: { include: { items: true } } } });
  const claimed = await tx.payment.updateMany({ where: { id: paymentId, status: { notIn: ["SUCCESS", "FAILED", "CANCELLED", "REJECTED"] } }, data: { ...patch, status } });
  if (claimed.count === 0) return false;
  await tx.order.update({ where: { id: payment.orderId }, data: { status: status === "CANCELLED" ? "CANCELLED" : "FAILED" } });
  for (const item of payment.order.items) {
    await tx.enrollment.updateMany({ where: { studentId: item.studentId, cohortId: item.cohortId, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED" } });
  }
  return true;
}

async function parentUserIdOf(orderId: string): Promise<string | null> {
  const o = await db.order.findUnique({ where: { id: orderId }, select: { parent: { select: { userId: true } } } });
  return o?.parent.userId ?? null;
}

// ───────── Online: PayU ─────────

export async function initiateCheckout(input: CheckoutInput) {
  const cfg = payuConfig();
  if (!cfg) throw new PaymentError("PAYMENTS_NOT_CONFIGURED", "Online payments are not configured yet. Please choose UPI or bank transfer.");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const result = await createPendingOrder(input, "PAYU");

  const fields = {
    key: cfg.key,
    txnid: result.txnId,
    amount: result.amount,
    productinfo: "Course enrollment",
    firstname: result.parentUser.name.split(" ")[0]?.slice(0, 40) || "Parent",
    email: result.parentUser.email,
    phone: result.parentUser.phone ?? "",
    surl: `${appUrl}/api/v1/payu/callback`,
    furl: `${appUrl}/api/v1/payu/callback`,
    udf1: result.order.reference,
  };
  return { action: `${cfg.base}/_payment`, fields: { ...fields, hash: requestHash(fields, cfg.salt) }, orderReference: result.order.reference };
}

export type ProcessOutcome =
  | { state: "paid" | "failed" | "pending" | "duplicate"; orderReference?: string }
  | { state: "rejected"; reason: string };

/**
 * Handles a PayU redirect or server callback. Never trusts the browser: verifies the hash and amount
 * and confirms with PayU server-side. Idempotent: a repeated callback for a settled payment changes nothing.
 */
export async function processPayuResponse(params: Record<string, string>): Promise<ProcessOutcome> {
  const cfg = payuConfig();
  if (!cfg) return { state: "rejected", reason: "not_configured" };

  const valid = verifyResponseHash(params, cfg.salt);
  const eventKey = `${params.txnid}:${params.status}:${params.mihpayid ?? ""}`;
  try {
    await db.paymentWebhookEvent.create({ data: { eventKey, txnId: params.txnid, payload: redact(params), valid } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const settled = await db.payment.findUnique({ where: { txnId: params.txnid }, include: { order: true } });
      return { state: "duplicate", orderReference: settled?.order.reference };
    }
    throw e;
  }
  if (!valid) return { state: "rejected", reason: "bad_hash" };

  const payment = await db.payment.findUnique({ where: { txnId: params.txnid }, include: { order: true } });
  if (!payment || payment.method !== "PAYU") return { state: "rejected", reason: "unknown_txn" };
  const orderReference = payment.order.reference;
  if (payment.status === "SUCCESS") return { state: "duplicate", orderReference };

  const status = (params.status ?? "").toLowerCase();
  const parentUserId = await parentUserIdOf(payment.orderId);

  if (status === "success") {
    if (toMinor(params.amount ?? "0") !== toMinor(payment.amount.toString())) return { state: "rejected", reason: "amount_mismatch" };
    const confirmed = await verifyPaymentWithPayu(payment.txnId);
    if (!confirmed.ok) return { state: "pending", orderReference }; // never mark paid unverified
    if (confirmed.status.toLowerCase() !== "success" || toMinor(confirmed.amount) !== toMinor(payment.amount.toString())) {
      return { state: "rejected", reason: "verify_mismatch" };
    }
    const settled = await db.$transaction((tx) => settlePaid(tx, payment.id, { providerRef: params.mihpayid, rawResponse: redact(params) }));
    if (settled && parentUserId) await notifyUser(parentUserId, T.paymentReceived(orderReference, payment.amount.toString()));
    return { state: "paid", orderReference };
  }

  if (status === "pending") return { state: "pending", orderReference };

  const failed = await db.$transaction((tx) => failOrder(tx, payment.id, status === "usercancelled" ? "CANCELLED" : "FAILED", { rawResponse: redact(params) }));
  if (failed && parentUserId) await notifyUser(parentUserId, T.paymentFailed(orderReference));
  return { state: "failed", orderReference };
}

// ───────── Offline: UPI and bank transfer ─────────

export async function initiateOfflineCheckout(input: CheckoutInput, method: "UPI" | "BANK_TRANSFER") {
  const result = await createPendingOrder(input, method);
  return { orderReference: result.order.reference };
}

async function loadOfflinePayment(orderReference: string) {
  const payment = await db.payment.findFirst({
    where: { order: { reference: orderReference }, method: { in: ["UPI", "BANK_TRANSFER"] } },
    orderBy: { createdAt: "desc" },
    include: { order: { include: { parent: true } } },
  });
  return payment;
}

/** The parent tells us which transfer they made. Nothing is activated until an admin confirms. */
export async function submitOfflineProof(parentUserId: string, orderReference: string, input: { reference: string; paidOn: Date; note?: string }) {
  const payment = await loadOfflinePayment(orderReference);
  if (!payment || payment.order.parent.userId !== parentUserId) throw new PaymentError("NOT_FOUND", "Order not found.");
  if (!canSubmitProof(payment.status)) throw new PaymentError("LOCKED", "This payment has already been reviewed.");
  const ref = normaliseReference(input.reference);
  if (!ref) throw new PaymentError("BAD_REFERENCE", "Enter the UTR or bank reference (6 to 30 letters or numbers).");
  if (input.paidOn.getTime() > Date.now() + 86_400_000) throw new PaymentError("BAD_DATE", "The payment date cannot be in the future.");

  try {
    await db.payment.update({
      where: { id: payment.id },
      data: { reference: ref, paidOn: input.paidOn, payerNote: input.note?.slice(0, 300), status: "AWAITING_CONFIRMATION" },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new PaymentError("DUPLICATE_REFERENCE", "This reference has already been used for another order. Please check it or contact us.");
    }
    throw e;
  }
  await notifyUser(parentUserId, T.offlineProofSubmitted(orderReference, payment.amount.toString()));
  await notifyRoles(["ADMIN", "SUPER_ADMIN"], T.adminProofWaiting(orderReference, payment.amount.toString()));
}

/** Admin confirms the money arrived. Same settlement transaction as an online payment. */
export async function confirmOfflinePayment(adminId: string, paymentId: string) {
  const payment = await db.payment.findUnique({ where: { id: paymentId }, include: { order: true } });
  if (!payment || payment.method === "PAYU") throw new PaymentError("NOT_FOUND", "Payment not found.");
  if (!canReview(payment.status)) throw new PaymentError("LOCKED", "This payment is not waiting for confirmation.");
  const settled = await db.$transaction((tx) => settlePaid(tx, payment.id, { reviewedBy: adminId, reviewedAt: new Date() }));
  const parentUserId = await parentUserIdOf(payment.orderId);
  if (settled && parentUserId) await notifyUser(parentUserId, T.offlineConfirmed(payment.order.reference));
  return { settled };
}

export async function rejectOfflinePayment(adminId: string, paymentId: string, reason: string) {
  const payment = await db.payment.findUnique({ where: { id: paymentId }, include: { order: true } });
  if (!payment || payment.method === "PAYU") throw new PaymentError("NOT_FOUND", "Payment not found.");
  if (!canReview(payment.status)) throw new PaymentError("LOCKED", "This payment is not waiting for confirmation.");
  const done = await db.$transaction((tx) => failOrder(tx, payment.id, "REJECTED", { reviewedBy: adminId, reviewedAt: new Date(), rejectReason: reason.slice(0, 300) }));
  const parentUserId = await parentUserIdOf(payment.orderId);
  if (done && parentUserId) await notifyUser(parentUserId, T.offlineRejected(payment.order.reference, reason.slice(0, 300)));
  return { rejected: done };
}

// ───────── Refunds ─────────

export async function requestRefund(adminId: string, orderId: string, amount: string, reason: string) {
  return db.$transaction(
    async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { refunds: true, payments: { where: { status: "SUCCESS" }, take: 1 } } });
      if (!order || !["PAID", "PARTIALLY_REFUNDED"].includes(order.status)) throw new PaymentError("NOT_REFUNDABLE", "Only paid orders can be refunded.");
      const check = validateRefund(order.total.toString(), order.refunds.map((r) => ({ amount: r.amount.toString(), status: r.status })), amount);
      if (!check.ok) throw new PaymentError("BAD_AMOUNT", check.error);
      return tx.refund.create({ data: { orderId, paymentId: order.payments[0]?.id, amount: check.amount, reason: reason.slice(0, 300), requestedBy: adminId } });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/**
 * Marks a refund processed. For PayU payments it first asks PayU to refund; if that fails the refund stays
 * REQUESTED (with the failure reason) so an admin can retry or settle manually with a bank reference.
 * Offline payments are refunded outside the system, so a reference is required.
 */
export async function processRefund(adminId: string, refundId: string, manualReference?: string) {
  const refund = await db.refund.findUnique({ where: { id: refundId }, include: { payment: true, order: { include: { items: true, refunds: true } } } });
  if (!refund) throw new PaymentError("NOT_FOUND", "Refund not found.");
  if (refund.status === "PROCESSED") throw new PaymentError("LOCKED", "Already processed.");

  let reference = manualReference?.trim() || null;
  if (refund.payment?.method === "PAYU" && !reference) {
    const res = await refundWithPayu(refund.payment.providerRef ?? "", refund.amount.toString(), refund.id);
    if (!res.ok) {
      await db.refund.update({ where: { id: refund.id }, data: { failureReason: res.reason } });
      throw new PaymentError("GATEWAY_REFUND_FAILED", `PayU did not accept the refund (${res.reason}). Retry, or refund from the PayU dashboard and enter its reference here.`);
    }
    reference = res.reference;
  }
  if (!reference) throw new PaymentError("REFERENCE_REQUIRED", "Enter the bank or UPI reference of the refund you sent.");

  await db.$transaction(async (tx) => {
    const claimed = await tx.refund.updateMany({ where: { id: refund.id, status: { not: "PROCESSED" } }, data: { status: "PROCESSED", reference, processedBy: adminId, processedAt: new Date(), failureReason: null } });
    if (claimed.count === 0) return;
    const all = await tx.refund.findMany({ where: { orderId: refund.orderId } });
    const next = orderStatusAfterRefund(refund.order.total.toString(), all.map((r) => ({ amount: r.amount.toString(), status: r.status })));
    await tx.order.update({ where: { id: refund.orderId }, data: { status: next } });
    if (next === "REFUNDED") {
      for (const item of refund.order.items) {
        await tx.enrollment.updateMany({ where: { studentId: item.studentId, cohortId: item.cohortId, status: "ACTIVE" }, data: { status: "CANCELLED" } });
      }
    }
  });
  const parentUserId = await parentUserIdOf(refund.orderId);
  if (parentUserId) await notifyUser(parentUserId, T.refundProcessed(refund.order.reference, refund.amount.toString()));
}
