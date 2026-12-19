import { NextResponse } from "next/server";
import { processPayuResponse } from "@/modules/payments/service";

/**
 * PayU posts the browser to surl/furl. We treat this as an untrusted hint:
 * processPayuResponse verifies the hash and confirms with PayU server-side.
 */
export async function POST(req: Request) {
  const form = await req.formData();
  const params: Record<string, string> = {};
  form.forEach((v, k) => {
    if (typeof v === "string") params[k] = v;
  });
  const base = process.env.NEXT_PUBLIC_APP_URL ?? new URL(req.url).origin;
  const outcome = await processPayuResponse(params);
  const ref = "orderReference" in outcome ? outcome.orderReference : undefined;
  const state = outcome.state === "duplicate" ? "paid" : outcome.state;
  const url = new URL(`/payment/status`, base);
  url.searchParams.set("state", state);
  if (ref) url.searchParams.set("ref", ref);
  return NextResponse.redirect(url, 303);
}
