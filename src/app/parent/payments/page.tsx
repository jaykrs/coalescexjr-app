import Link from "next/link";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/session";
import { fmtPrice } from "@/lib/format";
import { Empty, Table } from "@/components/layout/PortalShell";

const STATUS: Record<string, string> = {
  PENDING: "Payment pending", PAID: "Paid", FAILED: "Failed", CANCELLED: "Cancelled", REFUNDED: "Refunded", PARTIALLY_REFUNDED: "Partly refunded", CREATED: "Created",
};

export default async function ParentPayments() {
  const user = await requirePortal("parent");
  // Orders are scoped to this parent's own profile.
  const orders = await db.order.findMany({
    where: { parent: { userId: user.id } },
    orderBy: { createdAt: "desc" },
    include: { invoice: true, refunds: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  return (
    <>
      <h1 className="text-3xl font-black text-navy-800">Fees and receipts</h1>
      {orders.length === 0 ? <Empty title="No payments yet" /> : (
        <Table head={["Date", "Reference", "Amount", "Status", "Receipt or next step"]}>
          {orders.map((o) => {
            const p = o.payments[0];
            const offline = p && p.method !== "PAYU";
            const refunded = o.refunds.filter((r) => r.status === "PROCESSED").reduce((s, r) => s + Number(r.amount), 0);
            let status = STATUS[o.status] ?? o.status.toLowerCase();
            if (offline && o.status === "PENDING") status = p.status === "AWAITING_CONFIRMATION" ? "Waiting for confirmation" : p.status === "INITIATED" ? "Waiting for your payment details" : status;
            if (p?.status === "REJECTED") status = "Could not be confirmed";
            return (
              <tr key={o.id}>
                <td>{o.createdAt.toLocaleDateString("en-IN")}</td>
                <td className="font-mono text-sm">{o.reference}</td>
                <td>{fmtPrice(o.total.toString(), o.currency)}{refunded > 0 && <><br /><span className="text-sm text-navy-600">Refunded {fmtPrice(refunded, o.currency)}</span></>}</td>
                <td>{status}</td>
                <td>
                  {o.invoice ? <Link href={`/parent/invoices/${o.id}`} className="font-bold underline">View invoice {o.invoice.number}</Link> : offline && p && (p.status === "INITIATED" || p.status === "AWAITING_CONFIRMATION" || p.status === "REJECTED")
                    ? <Link href={`/payment/offline/${o.reference}`} className="font-bold underline">{p.status === "INITIATED" ? "Complete payment" : "View details"}</Link>
                    : "Available after payment"}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
