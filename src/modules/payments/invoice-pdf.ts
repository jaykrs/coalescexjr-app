import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { loadInvoice } from "./invoice";
import { pdfSafe, sellerDetails } from "./invoice-rules";

type Loaded = NonNullable<Awaited<ReturnType<typeof loadInvoice>>>;

const money = (v: string | number, cur: string) => `${cur === "INR" ? "Rs." : cur} ${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function wrap(text: string, font: PDFFont, size: number, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of pdfSafe(text).split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > max && line) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export async function buildInvoicePdf(data: Loaded): Promise<Uint8Array> {
  const { order, invoice, payment, lines } = data;
  const seller = sellerDetails();
  const cur = order.currency;
  const doc = await PDFDocument.create();
  doc.setTitle(`Invoice ${invoice.number}`);
  doc.setProducer("CoalesceX Jr");
  const page = doc.addPage([595, 842]);
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.13, 0.3), grey = rgb(0.38, 0.4, 0.55);
  const L = 48, R = 547;
  let y = 790;
  const text = (t: string, x: number, size = 10, font = reg, color = ink) => page.drawText(pdfSafe(t), { x, y, size, font, color });
  const right = (t: string, size = 10, font = reg, color = ink) => { const s = pdfSafe(t); page.drawText(s, { x: R - font.widthOfTextAtSize(s, size), y, size, font, color }); };

  text(seller.name, L, 16, bold);
  right("INVOICE", 20, bold);
  y -= 16; right(invoice.number, 11, bold);
  y += 0;
  for (const l of wrap(seller.address, reg, 9, 260)) { text(l, L, 9, reg, grey); y -= 12; }
  const taxId = invoice.sellerTaxId;
  if (taxId) { text(`Tax ID: ${taxId}`, L, 9, reg, grey); y -= 12; }
  right(`Issued ${invoice.issuedAt.toLocaleDateString("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" })}`, 9, reg, grey);

  y -= 28; text("BILLED TO", L, 8, bold, grey);
  y -= 14; text(order.parent.user.name, L, 11, bold);
  y -= 13; text(order.parent.user.email, L, 9, reg, grey);

  y -= 32;
  page.drawLine({ start: { x: L, y: y + 14 }, end: { x: R, y: y + 14 }, thickness: 1, color: grey });
  text("Course", L, 9, bold); text("Student", 330, 9, bold); right("Amount", 9, bold);
  y -= 8; page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.5, color: grey });
  for (const l of lines) {
    y -= 16;
    const title = wrap(`${l.title} (${l.cohort})`, reg, 10, 270);
    const student = wrap(l.student, reg, 10, 130)[0] ?? "";
    title.forEach((t, i) => { if (i > 0) y -= 12; text(t, L, 10); if (i === 0) { text(student, 330, 10); right(money(l.price, cur)); } });
  }
  y -= 10; page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.5, color: grey });

  const row = (label: string, value: string, strong = false) => { y -= 16; page.drawText(pdfSafe(label), { x: 330, y, size: 10, font: strong ? bold : reg, color: strong ? ink : grey }); right(value, 10, strong ? bold : reg); };
  row("Subtotal", money(order.subtotal.toString(), cur));
  if (Number(order.discount) > 0) row("Discount", `-${money(order.discount.toString(), cur)}`);
  if (Number(invoice.taxRatePct) > 0 && invoice.taxableValue) {
    row("Taxable value", money(invoice.taxableValue.toString(), cur));
    row(`GST @ ${Number(invoice.taxRatePct)}% (included)`, money(invoice.taxAmount.toString(), cur));
  }
  row("Total paid", money(invoice.total.toString(), cur), true);
  const refunded = order.refunds.reduce((s, r) => s + Number(r.amount), 0);
  if (refunded > 0) { row("Refunded", `-${money(refunded, cur)}`); row("Net", money(Number(invoice.total) - refunded, cur), true); }

  if (payment) {
    y -= 34; text("PAYMENT", L, 8, bold, grey);
    const method = payment.method === "PAYU" ? "Online (PayU)" : payment.method === "UPI" ? "UPI" : "Bank transfer";
    const ref = payment.reference ?? payment.providerRef;
    y -= 14; text(`${method}${ref ? `, reference ${ref}` : ""}`, L, 10);
    y -= 13; text(`Order ${order.reference}${order.paidAt ? `, paid ${order.paidAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}` : ""}`, L, 9, reg, grey);
  }
  if (!invoice.sellerTaxId) { y -= 30; text("This is a payment receipt. It carries no tax details because no business tax ID was configured when it was issued.", L, 8, reg, grey); }
  return doc.save();
}
