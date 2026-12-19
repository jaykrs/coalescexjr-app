import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { fmtPrice } from "@/lib/format";
import { ActionForm } from "@/components/forms/ActionForm";
import { BarChart } from "@/components/dashboards/BarChart";
import { Empty, Stat, Table } from "@/components/layout/PortalShell";
import { pct } from "@/modules/analytics/series";
import { paymentSummary, revenueSeries } from "@/modules/analytics/queries";
import { confirmPaymentAction, rejectPaymentAction, saveOfflineSettingsAction } from "@/modules/payments/actions";
import { getOfflineSettings } from "@/modules/payments/offline-settings";

const METHOD: Record<string, string> = { PAYU: "Online (PayU)", UPI: "UPI", BANK_TRANSFER: "Bank transfer" };
const ORDER_STATUSES = ["PENDING", "PAID", "FAILED", "CANCELLED", "REFUNDED", "PARTIALLY_REFUNDED"] as const;

export default async function AdminPayments({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const user = await requirePortal("admin");
  if (!can(user.role, "payments:view")) redirect("/admin");
  const canManage = can(user.role, "payments:manage");
  const sp = await searchParams;
  const status = ORDER_STATUSES.find((s) => s === sp.status);
  const page = Math.max(1, Number(sp.page) || 1);
  const take = 25;
  const where = status ? { status } : {};

  const [summary, series, queue, orders, total, settings] = await Promise.all([
    paymentSummary(30),
    revenueSeries(30),
    db.payment.findMany({ where: { status: "AWAITING_CONFIRMATION" }, orderBy: { createdAt: "asc" }, include: { order: { select: { id: true, reference: true, parent: { select: { user: { select: { name: true, email: true } } } } } } } }),
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take, include: { payments: { orderBy: { createdAt: "desc" }, take: 1 }, invoice: true } }),
    db.order.count({ where }),
    getOfflineSettings(),
  ]);
  const money = (n: number) => fmtPrice(n);

  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Payments</h1>

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Collected, last 30 days" value={money(summary.gross)} tone="bg-teal-50" />
        <Stat label="Refunded, last 30 days" value={money(summary.refunded)} />
        <Stat label="Net, last 30 days" value={money(summary.net)} tone="bg-teal-50" />
        <Stat label="All-time collected" value={money(summary.allTime)} />
        <Stat label="Waiting for your confirmation" value={`${summary.waitingCount} (${money(summary.waitingAmount)})`} tone="bg-sun-100" />
        <Stat label="Offline orders awaiting parent's reference" value={summary.awaitingProof} />
        <Stat label="Online success rate, 30 days" value={pct(summary.onlineSuccess, summary.onlineSuccess + summary.onlineUnsuccessful)} />
        {summary.byMethod.map((m) => <Stat key={m.method} label={`${METHOD[m.method]} (${m.count} payments)`} value={money(m.amount)} />)}
      </dl>

      <BarChart title="Money collected per day (last 30 days)" rows={series} format={money} />

      <section aria-labelledby="queue" className="space-y-3">
        <h2 id="queue" className="text-xl font-black text-navy-800">Offline payments to confirm</h2>
        {queue.length === 0 ? <Empty title="Nothing waiting" hint="UPI and bank transfers appear here after a parent submits their reference." /> : queue.map((p) => (
          <div key={p.id} className="space-y-3 rounded-2xl border-2 border-[#E3E6F5] bg-white p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong className="text-lg text-navy-800">{fmtPrice(p.amount.toString(), p.currency)} · {METHOD[p.method]}</strong>
              <Link href={`/admin/payments/${p.order.id}`} className="font-mono text-sm">{p.order.reference}</Link>
            </div>
            <p>{p.order.parent.user.name} ({p.order.parent.user.email})</p>
            <p className="text-navy-600">Reference <strong className="font-mono text-ink">{p.reference}</strong> · paid on {p.paidOn?.toLocaleDateString("en-IN") ?? "not given"}{p.payerNote ? ` · note: ${p.payerNote}` : ""}</p>
            <p className="rounded-lg bg-sun-100 p-3 text-sm">Check your bank or UPI statement for this exact amount and reference before confirming. Confirming activates the enrollment and issues the receipt.</p>
            {canManage ? (
              <div className="flex flex-wrap items-start gap-6">
                <ActionForm action={confirmPaymentAction} submitLabel="Confirm money received" className="space-y-2"><input type="hidden" name="paymentId" value={p.id} /></ActionForm>
                <ActionForm action={rejectPaymentAction} submitLabel="Reject" className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="paymentId" value={p.id} />
                  <div><label className="label" htmlFor={`r-${p.id}`}>Reason for rejecting</label><input id={`r-${p.id}`} name="reason" required minLength={3} className="input min-w-[240px]" placeholder="e.g. Amount not received" /></div>
                </ActionForm>
              </div>
            ) : <p className="text-navy-600">You can view this but not confirm it.</p>}
          </div>
        ))}
      </section>

      <section aria-labelledby="orders" className="space-y-3">
        <h2 id="orders" className="text-xl font-black text-navy-800">Orders</h2>
        <form method="get" className="flex items-end gap-3">
          <div><label htmlFor="status" className="label">Status</label>
            <select id="status" name="status" defaultValue={status ?? ""} className="input"><option value="">All</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}</select></div>
          <button className="btn-primary" type="submit">Filter</button>
        </form>
        {orders.length === 0 ? <Empty title="No orders" /> : (
          <Table head={["Reference", "Total", "Method", "Order", "Payment", "Invoice", "Created"]}>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/payments/${o.id}`} className="font-mono text-sm">{o.reference}</Link></td>
                <td>{fmtPrice(o.total.toString(), o.currency)}</td><td>{o.payments[0] ? METHOD[o.payments[0].method] : ""}</td>
                <td>{o.status.toLowerCase().replace("_", " ")}</td><td>{o.payments[0]?.status.toLowerCase().replace("_", " ") ?? "none"}</td>
                <td>{o.invoice ? <Link href={`/admin/payments/${o.id}/invoice`} className="underline">{o.invoice.number}</Link> : "none"}</td><td>{o.createdAt.toLocaleDateString("en-IN")}</td>
              </tr>
            ))}
          </Table>
        )}
        <p className="text-navy-600">Page {page} of {Math.max(1, Math.ceil(total / take))}</p>
      </section>

      {canManage && (
        <section aria-labelledby="offline" className="max-w-2xl rounded-2xl border-2 border-[#E3E6F5] bg-white p-6">
          <h2 id="offline" className="mb-1 text-xl font-black text-navy-800">UPI and bank details shown to parents</h2>
          <p className="mb-4 text-navy-600">A method appears at checkout only when its details are filled in. Leave a method blank to switch it off.</p>
          <ActionForm action={saveOfflineSettingsAction} submitLabel="Save payment details">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label" htmlFor="upiId">UPI ID</label><input id="upiId" name="upiId" defaultValue={settings.upiId} className="input" placeholder="name@bank" /></div>
              <div><label className="label" htmlFor="upiPayeeName">UPI payee name</label><input id="upiPayeeName" name="upiPayeeName" defaultValue={settings.upiPayeeName} className="input" /></div>
              <div><label className="label" htmlFor="bankName">Bank name</label><input id="bankName" name="bankName" defaultValue={settings.bankName} className="input" /></div>
              <div><label className="label" htmlFor="accountName">Account holder</label><input id="accountName" name="accountName" defaultValue={settings.accountName} className="input" /></div>
              <div><label className="label" htmlFor="accountNumber">Account number</label><input id="accountNumber" name="accountNumber" defaultValue={settings.accountNumber} inputMode="numeric" className="input" /></div>
              <div><label className="label" htmlFor="ifsc">IFSC</label><input id="ifsc" name="ifsc" defaultValue={settings.ifsc} className="input" /></div>
            </div>
            <div><label className="label" htmlFor="instructions">Extra instructions (optional)</label><textarea id="instructions" name="instructions" defaultValue={settings.instructions} rows={3} className="input py-3" /></div>
          </ActionForm>
        </section>
      )}
    </>
  );
}
