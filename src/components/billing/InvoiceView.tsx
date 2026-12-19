import { fmtPrice } from "@/lib/format";
import { PrintButton } from "@/components/billing/PrintButton";
import type { loadInvoice } from "@/modules/payments/invoice";
import { sellerDetails } from "@/modules/payments/invoice-rules";

type Loaded = NonNullable<Awaited<ReturnType<typeof loadInvoice>>>;
const METHOD = { PAYU: "Online (PayU)", UPI: "UPI", BANK_TRANSFER: "Bank transfer" } as const;

export function InvoiceView({ data }: { data: Loaded }) {
  const { order, invoice, payment, lines } = data;
  const seller = sellerDetails();
  const refunded = order.refunds.reduce((s, r) => s + Number(r.amount), 0);
  const cur = order.currency;
  return (
    <article aria-label={`Invoice ${invoice.number}`} className="mx-auto max-w-3xl space-y-6 rounded-2xl border-2 border-[#E3E6F5] bg-white p-8 print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-2xl font-black text-navy-800">{seller.name}</p>
          {seller.address && <p className="whitespace-pre-line text-navy-600">{seller.address}</p>}
          {invoice.sellerTaxId && <p className="text-navy-600">Tax ID: {invoice.sellerTaxId}</p>}
        </div>
        <div className="text-right">
          <h1 className="text-3xl font-black text-navy-800">Invoice</h1>
          <p className="font-mono font-bold">{invoice.number}</p>
          <p className="text-navy-600">Issued {invoice.issuedAt.toLocaleDateString("en-IN", { dateStyle: "long" })}</p>
        </div>
      </header>

      <section aria-label="Billed to">
        <p className="text-sm font-extrabold uppercase tracking-wide text-navy-600">Billed to</p>
        <p className="font-bold">{order.parent.user.name}</p>
        <p className="text-navy-600">{order.parent.user.email}</p>
      </section>

      <table className="w-full text-left">
        <thead className="border-b-2 border-[#E3E6F5] text-sm text-navy-600"><tr><th scope="col" className="py-2">Course</th><th scope="col">Student</th><th scope="col" className="text-right">Amount</th></tr></thead>
        <tbody className="divide-y divide-[#E3E6F5]">
          {lines.map((l) => (
            <tr key={l.id}><td className="py-3">{l.title}<br /><span className="text-sm text-navy-600">{l.cohort}</span></td><td>{l.student}</td><td className="text-right">{fmtPrice(l.price, cur)}</td></tr>
          ))}
        </tbody>
        <tfoot className="text-right">
          <tr><td colSpan={2} className="pt-3 text-navy-600">Subtotal</td><td className="pt-3">{fmtPrice(order.subtotal.toString(), cur)}</td></tr>
          {Number(order.discount) > 0 && <tr><td colSpan={2} className="text-navy-600">Discount</td><td>-{fmtPrice(order.discount.toString(), cur)}</td></tr>}
          {Number(invoice.taxRatePct) > 0 && invoice.taxableValue && <tr><td colSpan={2} className="text-navy-600">Taxable value</td><td>{fmtPrice(invoice.taxableValue.toString(), cur)}</td></tr>}
          {Number(invoice.taxRatePct) > 0 && <tr><td colSpan={2} className="text-navy-600">GST @ {Number(invoice.taxRatePct)}% (included in total)</td><td>{fmtPrice(invoice.taxAmount.toString(), cur)}</td></tr>}
          <tr className="font-black"><td colSpan={2}>Total paid</td><td>{fmtPrice(invoice.total.toString(), cur)}</td></tr>
          {refunded > 0 && <tr><td colSpan={2} className="text-navy-600">Refunded</td><td>-{fmtPrice(refunded, cur)}</td></tr>}
          {refunded > 0 && <tr className="font-black"><td colSpan={2}>Net</td><td>{fmtPrice(Number(invoice.total) - refunded, cur)}</td></tr>}
        </tfoot>
      </table>

      {payment && (
        <section aria-label="Payment">
          <p className="text-sm font-extrabold uppercase tracking-wide text-navy-600">Payment</p>
          <p>{METHOD[payment.method]}{payment.reference ? <> · reference <span className="font-mono">{payment.reference}</span></> : payment.providerRef ? <> · reference <span className="font-mono">{payment.providerRef}</span></> : null}</p>
          <p className="text-navy-600">Order <span className="font-mono">{order.reference}</span> · {payment.method === "PAYU" ? "verified with the payment gateway" : "confirmed by our team"}{order.paidAt ? ` on ${order.paidAt.toLocaleDateString("en-IN")}` : ""}</p>
        </section>
      )}

      {!invoice.sellerTaxId && <p className="text-sm text-navy-600">This is a payment receipt. It carries no tax details because no business tax ID was configured when it was issued.</p>}
      <div className="flex flex-wrap gap-3 print:hidden"><a className="btn btn-outline" href={`/api/v1/invoices/${order.id}/pdf`}>Download PDF</a><PrintButton /></div>
    </article>
  );
}
