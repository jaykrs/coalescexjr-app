import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { fmtPrice } from "@/lib/format";
import { ActionForm } from "@/components/forms/ActionForm";
import { Empty, Table } from "@/components/layout/PortalShell";
import { processRefundAction, requestRefundAction } from "@/modules/payments/actions";
import { refundableMinor } from "@/modules/payments/rules";
import { fromMinor } from "@/modules/payments/pricing";

export default async function OrderDetail({ params }: { params: Promise<{ orderId: string }> }) {
  const user = await requirePortal("admin");
  if (!can(user.role, "payments:view")) redirect("/admin");
  const orderId = z.string().uuid().safeParse((await params).orderId);
  if (!orderId.success) notFound();

  const order = await db.order.findUnique({
    where: { id: orderId.data },
    include: {
      parent: { include: { user: { select: { name: true, email: true } } } },
      payments: { orderBy: { createdAt: "asc" } },
      refunds: { orderBy: { createdAt: "asc" } },
      invoice: true,
      items: { include: { cohort: { include: { course: { select: { title: true } } } } } },
    },
  });
  if (!order) notFound();

  const canRefund = can(user.role, "refunds:manage");
  const left = refundableMinor(order.total.toString(), order.refunds.map((r) => ({ amount: r.amount.toString(), status: r.status })));
  const refundable = ["PAID", "PARTIALLY_REFUNDED"].includes(order.status) && left > 0;

  return (
    <>
      <p><Link href="/admin/payments">← All payments</Link></p>
      <h1 className="font-mono text-2xl font-black text-navy-800">{order.reference}</h1>
      <p className="text-lg">{order.parent.user.name} ({order.parent.user.email}) · {fmtPrice(order.total.toString(), order.currency)} · <strong>{order.status.toLowerCase().replace("_", " ")}</strong>{order.invoice ? <> · <Link href={`/admin/payments/${order.id}/invoice`} className="font-bold underline">{order.invoice.number}</Link></> : " · no invoice yet"}</p>
      <ul className="list-disc pl-6">{order.items.map((i) => <li key={i.id}>{i.cohort.course.title}, {i.cohort.name}</li>)}</ul>

      <h2 className="text-xl font-black text-navy-800">Payment attempts</h2>
      <Table head={["Method", "Amount", "Status", "Reference", "Reviewed", "Note"]}>
        {order.payments.map((p) => (
          <tr key={p.id}><td>{p.method.replace("_", " ").toLowerCase()}</td><td>{fmtPrice(p.amount.toString(), p.currency)}</td><td>{p.status.toLowerCase().replace("_", " ")}</td>
            <td className="font-mono text-sm">{p.reference ?? p.providerRef ?? ""}</td><td>{p.reviewedAt?.toLocaleDateString("en-IN") ?? ""}</td><td>{p.rejectReason ?? p.payerNote ?? ""}</td></tr>
        ))}
      </Table>

      <h2 className="text-xl font-black text-navy-800">Refunds</h2>
      {order.refunds.length === 0 ? <Empty title="No refunds on this order" /> : order.refunds.map((r) => {
        const method = order.payments.find((p) => p.id === r.paymentId)?.method;
        return (
          <div key={r.id} className="space-y-3 rounded-2xl border-2 border-[#E3E6F5] bg-white p-5">
            <p className="font-bold">{fmtPrice(r.amount.toString(), order.currency)} · {r.status.toLowerCase()} · {r.reason}</p>
            {r.reference && <p className="text-navy-600">Reference <span className="font-mono">{r.reference}</span></p>}
            {r.failureReason && <p className="font-bold text-[#B42318]">Last attempt failed: {r.failureReason}</p>}
            {r.status !== "PROCESSED" && canRefund && (
              <ActionForm action={processRefundAction} submitLabel={method === "PAYU" ? "Refund through PayU" : "Mark refund processed"} className="flex flex-wrap items-end gap-3">
                <input type="hidden" name="refundId" value={r.id} />
                <div><label className="label" htmlFor={`ref-${r.id}`}>{method === "PAYU" ? "Or enter a reference if you refunded from the PayU dashboard" : "Reference of the transfer you sent back"}</label><input id={`ref-${r.id}`} name="reference" className="input min-w-[260px]" required={method !== "PAYU"} /></div>
              </ActionForm>
            )}
          </div>
        );
      })}

      {canRefund && refundable && (
        <section className="max-w-xl rounded-2xl border-2 border-[#E3E6F5] bg-white p-6">
          <h3 className="mb-3 text-lg font-black text-navy-800">New refund (up to {fmtPrice(fromMinor(left), order.currency)})</h3>
          <ActionForm action={requestRefundAction} submitLabel="Create refund">
            <input type="hidden" name="orderId" value={order.id} />
            <div><label className="label" htmlFor="amount">Amount</label><input id="amount" name="amount" required inputMode="decimal" defaultValue={fromMinor(left)} className="input" /></div>
            <div><label className="label" htmlFor="reason">Reason</label><input id="reason" name="reason" required minLength={3} maxLength={300} className="input" /></div>
          </ActionForm>
          <p className="mt-3 text-sm text-navy-600">A full refund also cancels the enrollment. The parent is notified when the refund is processed.</p>
        </section>
      )}
    </>
  );
}
