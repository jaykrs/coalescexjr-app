import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { fmtPrice } from "@/lib/format";
import { ActionForm } from "@/components/forms/ActionForm";
import { getOfflineSettings } from "@/modules/payments/offline-settings";
import { canSubmitProof } from "@/modules/payments/rules";
import { submitProofAction } from "@/modules/payments/actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Complete your payment", robots: { index: false } };

export default async function OfflinePayment({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const user = await getCurrentUser();
  if (!user || user.role !== "PARENT") redirect(`/login?next=${encodeURIComponent(`/payment/offline/${reference}`)}`);

  // Scoped to the logged-in parent: another parent's order reference returns 404.
  const payment = await db.payment.findFirst({
    where: { method: { in: ["UPI", "BANK_TRANSFER"] }, order: { reference, parent: { userId: user.id } } },
    orderBy: { createdAt: "desc" },
    include: { order: true },
  });
  if (!payment) notFound();
  const s = await getOfflineSettings();
  const amount = payment.amount.toString();
  const upiLink = `upi://pay?pa=${encodeURIComponent(s.upiId)}&pn=${encodeURIComponent(s.upiPayeeName || "CoalesceX Jr")}&am=${amount}&cu=${payment.currency}&tn=${encodeURIComponent(reference)}`;

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-5 py-14">
      <h1 className="text-3xl font-black text-navy-800">Complete your {payment.method === "UPI" ? "UPI" : "bank"} payment</h1>
      <div className="rounded-2xl bg-navy-50 p-6">
        <p className="text-lg">Amount to pay</p>
        <p className="text-4xl font-black text-navy-800">{fmtPrice(amount, payment.currency)}</p>
        <p className="mt-2 text-navy-600">Order reference <strong className="font-mono text-ink">{reference}</strong>. Please put it in the payment remarks.</p>
      </div>

      {payment.status === "SUCCESS" && <p role="status" className="rounded-2xl bg-teal-50 p-5 text-lg font-bold">Payment confirmed. The enrollment is active. <Link href="/parent" className="underline">Go to dashboard</Link></p>}
      {payment.status === "REJECTED" && <p role="alert" className="rounded-2xl bg-coral-100 p-5 text-lg"><strong>We could not confirm this payment.</strong> {payment.rejectReason} <Link href="/contact" className="font-bold underline">Contact us</Link></p>}
      {payment.status === "AWAITING_CONFIRMATION" && <p role="status" className="rounded-2xl bg-sun-100 p-5 text-lg"><strong>Waiting for confirmation.</strong> We have your reference ({payment.reference}). We confirm within one working day after the money reaches our account. You can correct the details below if there was a typo.</p>}

      {canSubmitProof(payment.status) && (
        <>
          {payment.method === "UPI" ? (
            <section className="space-y-2 rounded-2xl border-2 border-[#E3E6F5] p-6">
              <h2 className="text-xl font-black text-navy-800">1. Pay by UPI</h2>
              <p>UPI ID: <strong className="font-mono">{s.upiId}</strong>{s.upiPayeeName ? ` (${s.upiPayeeName})` : ""}</p>
              <a href={upiLink} className="btn-primary">Open my UPI app</a>
              <p className="text-sm text-navy-600">On a computer, copy the UPI ID and pay from your phone. Pay exactly {fmtPrice(amount, payment.currency)}.</p>
            </section>
          ) : (
            <section className="space-y-1 rounded-2xl border-2 border-[#E3E6F5] p-6">
              <h2 className="text-xl font-black text-navy-800">1. Transfer by NEFT / IMPS</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="font-bold">Account name</dt><dd>{s.accountName}</dd>
                <dt className="font-bold">Bank</dt><dd>{s.bankName}</dd>
                <dt className="font-bold">Account number</dt><dd className="font-mono">{s.accountNumber}</dd>
                <dt className="font-bold">IFSC</dt><dd className="font-mono">{s.ifsc}</dd>
              </dl>
              <p className="pt-2 text-sm text-navy-600">Transfer exactly {fmtPrice(amount, payment.currency)}.</p>
            </section>
          )}
          {s.instructions && <p className="text-navy-600">{s.instructions}</p>}
          <section className="rounded-2xl border-2 border-[#E3E6F5] p-6">
            <h2 className="mb-3 text-xl font-black text-navy-800">2. Tell us the reference</h2>
            <ActionForm action={submitProofAction} submitLabel="I have paid, send for confirmation">
              <input type="hidden" name="orderReference" value={reference} />
              <div><label className="label" htmlFor="reference">UTR / transaction reference</label><input id="reference" name="reference" required minLength={6} maxLength={40} defaultValue={payment.reference ?? ""} className="input font-mono" autoComplete="off" /><p className="mt-1 text-sm text-navy-600">Find it in your UPI app or bank statement. 6 to 30 letters or numbers.</p></div>
              <div><label className="label" htmlFor="paidOn">Date you paid</label><input id="paidOn" name="paidOn" type="date" required max={new Date().toISOString().slice(0, 10)} defaultValue={payment.paidOn?.toISOString().slice(0, 10)} className="input" /></div>
              <div><label className="label" htmlFor="note">Note (optional)</label><input id="note" name="note" maxLength={300} className="input" /></div>
            </ActionForm>
          </section>
        </>
      )}
    </div>
  );
}
