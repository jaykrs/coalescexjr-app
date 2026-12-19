import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePortal } from "@/lib/auth/session";
import { loadInvoice } from "@/modules/payments/invoice";
import { InvoiceView } from "@/components/billing/InvoiceView";

export default async function ParentInvoice({ params }: { params: Promise<{ orderId: string }> }) {
  const user = await requirePortal("parent");
  const id = z.string().uuid().safeParse((await params).orderId);
  if (!id.success) notFound();
  // Scoped to this parent's own orders: someone else's order id returns 404.
  const data = await loadInvoice(id.data, { parentUserId: user.id });
  if (!data) notFound();
  return (<><p className="print:hidden"><Link href="/parent/payments">← Fees and receipts</Link></p><InvoiceView data={data} /></>);
}
