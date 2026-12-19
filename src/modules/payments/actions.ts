"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import type { ActionResult } from "@/modules/learning/actions";
import { KEY, offlineSettingsSchema } from "./offline-settings";
import { confirmOfflinePayment, PaymentError, processRefund, rejectOfflinePayment, requestRefund, submitOfflineProof } from "./service";

const fail = (error: string): ActionResult => ({ ok: false, error });
const message = (e: unknown) => (e instanceof PaymentError ? e.message : "Something went wrong. Please try again.");

async function adminWith(permission: "payments:manage" | "refunds:manage") {
  const user = await getCurrentUser();
  return user && can(user.role, permission) ? user : null;
}

const id = z.string().uuid();

export async function confirmPaymentAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminWith("payments:manage");
  if (!admin) return fail("You do not have permission to confirm payments.");
  const paymentId = id.safeParse(fd.get("paymentId"));
  if (!paymentId.success) return fail("Invalid payment.");
  try {
    const { settled } = await confirmOfflinePayment(admin.id, paymentId.data);
    await audit(admin.id, "payment.offline_confirm", "Payment", paymentId.data);
    revalidatePath("/admin/payments");
    return { ok: true, message: settled ? "Confirmed. Enrollment is active and the receipt was issued." : "Already confirmed." };
  } catch (e) {
    return fail(message(e));
  }
}

export async function rejectPaymentAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminWith("payments:manage");
  if (!admin) return fail("You do not have permission to review payments.");
  const p = z.object({ paymentId: id, reason: z.string().trim().min(3, "Tell the parent why it was rejected.").max(300) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Please check the form.");
  try {
    await rejectOfflinePayment(admin.id, p.data.paymentId, p.data.reason);
    await audit(admin.id, "payment.offline_reject", "Payment", p.data.paymentId, { reason: p.data.reason });
    revalidatePath("/admin/payments");
    return { ok: true, message: "Rejected. The parent has been notified." };
  } catch (e) {
    return fail(message(e));
  }
}

export async function requestRefundAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminWith("refunds:manage");
  if (!admin) return fail("You do not have permission to create refunds.");
  const p = z.object({ orderId: id, amount: z.string().trim(), reason: z.string().trim().min(3, "Add a short reason.").max(300) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Please check the form.");
  try {
    const r = await requestRefund(admin.id, p.data.orderId, p.data.amount, p.data.reason);
    await audit(admin.id, "refund.request", "Refund", r.id, { amount: p.data.amount });
    revalidatePath(`/admin/payments/${p.data.orderId}`);
    return { ok: true, message: "Refund created. Process it below once ready." };
  } catch (e) {
    return fail(message(e));
  }
}

export async function processRefundAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminWith("refunds:manage");
  if (!admin) return fail("You do not have permission to process refunds.");
  const p = z.object({ refundId: id, reference: z.string().trim().max(60).optional() }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Invalid refund.");
  try {
    await processRefund(admin.id, p.data.refundId, p.data.reference || undefined);
    await audit(admin.id, "refund.process", "Refund", p.data.refundId);
    revalidatePath("/admin/payments", "layout");
    return { ok: true, message: "Refund marked as processed and the parent was notified." };
  } catch (e) {
    return fail(message(e));
  }
}

export async function saveOfflineSettingsAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const admin = await adminWith("payments:manage");
  if (!admin) return fail("You do not have permission to change payment details.");
  const p = offlineSettingsSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Please check the form.");
  await db.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: p.data }, update: { value: p.data } });
  // Bank details shown to parents: log who changed them, without storing the values in the audit trail.
  await audit(admin.id, "settings.offline_payment", "SiteSetting", KEY);
  revalidatePath("/admin/payments");
  return { ok: true, message: "Saved. Parents will see these details at checkout." };
}

export async function submitProofAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user || user.role !== "PARENT") return fail("Please log in as a parent.");
  const p = z.object({ orderReference: z.string().min(6).max(60), reference: z.string().max(60), paidOn: z.coerce.date(), note: z.string().max(300).optional() }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("Please enter the reference and the date you paid.");
  try {
    await submitOfflineProof(user.id, p.data.orderReference, { reference: p.data.reference, paidOn: p.data.paidOn, note: p.data.note });
    revalidatePath(`/payment/offline/${p.data.orderReference}`);
    return { ok: true, message: "Thanks. We will confirm once the money reaches our account." };
  } catch (e) {
    return fail(message(e));
  }
}
