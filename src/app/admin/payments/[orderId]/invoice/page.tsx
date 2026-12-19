import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { loadInvoice } from "@/modules/payments/invoice";
import { InvoiceView } from "@/components/billing/InvoiceView";

export default async function AdminInvoice({ params }: { params: Promise<{ orderId: string }> }) {
  const user = await requirePortal("admin");
  if (!can(user.role, "payments:view")) redirect("/admin");
  const id = z.string().uuid().safeParse((await params).orderId);
  if (!id.success) notFound();
  const data = await loadInvoice(id.data);
  if (!data) notFound();
  return (<><p className="print:hidden"><Link href={`/admin/payments/${id.data}`}>← Order</Link></p><InvoiceView data={data} /></>);
}
