import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { loadInvoice } from "@/modules/payments/invoice";
import { buildInvoicePdf } from "@/modules/payments/invoice-pdf";

export const dynamic = "force-dynamic";

/** Parents get their own invoices only; staff need payments:view. Anything else is a 404, so ids cannot be probed. */
export async function GET(_req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const id = z.string().uuid().safeParse((await params).orderId);
  if (!id.success) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const data = user.role === "PARENT" ? await loadInvoice(id.data, { parentUserId: user.id })
    : can(user.role, "payments:view") ? await loadInvoice(id.data) : null;
  if (!data) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const pdf = await buildInvoicePdf(data);
  const file = data.invoice.number.replace(/[^A-Za-z0-9-]+/g, "-");
  return new NextResponse(Buffer.from(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="invoice-${file}.pdf"`, "Cache-Control": "private, no-store" } });
}
