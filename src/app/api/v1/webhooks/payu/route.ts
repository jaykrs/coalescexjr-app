import { NextResponse } from "next/server";
import { processPayuResponse } from "@/modules/payments/service";

/**
 * Server-to-server PayU notification. Same verification path as the callback:
 * hash check, amount check, server-side confirmation and idempotent settlement.
 * Configure this URL in the PayU dashboard (see DEPLOYMENT.md).
 */
export async function POST(req: Request) {
  const type = req.headers.get("content-type") ?? "";
  const params: Record<string, string> = {};
  if (type.includes("application/json")) {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    for (const [k, v] of Object.entries(body)) if (v !== null && v !== undefined) params[k] = String(v);
  } else {
    (await req.formData()).forEach((v, k) => {
      if (typeof v === "string") params[k] = v;
    });
  }
  const outcome = await processPayuResponse(params);
  // 200 for anything we have recorded so PayU does not retry forever; rejected stays 400.
  return NextResponse.json({ state: outcome.state }, { status: outcome.state === "rejected" ? 400 : 200 });
}
