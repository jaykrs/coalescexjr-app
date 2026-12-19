import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";

export function requestId(): string {
  return crypto.randomUUID();
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error: { code, message, requestId: requestId(), ...extra } }, { status });
}

export function validationFail(err: ZodError) {
  const fields = Object.fromEntries(err.issues.map((i) => [i.path.join(".") || "_", i.message]));
  return fail(422, "VALIDATION_ERROR", "Please check the highlighted fields.", { fields });
}

/** Returns a 429 response when the caller exceeds the limit, else null. */
export function limited(req: Request, bucket: string, limit: number, windowMs: number) {
  const r = rateLimit(`${bucket}:${clientIp(req)}`, limit, windowMs);
  if (r.ok) return null;
  const res = fail(429, "RATE_LIMITED", "Too many attempts. Please try again shortly.");
  res.headers.set("Retry-After", String(r.retryAfterSec));
  return res;
}

/** Same-origin check for cookie-authenticated mutations (CSRF defence in depth to SameSite=Lax). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients; cookies still SameSite=Lax
  const host = req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export async function audit(actorId: string | null, action: string, entity: string, entityId?: string, metadata?: object, ip?: string) {
  const { db } = await import("@/lib/db");
  await db.auditLog.create({ data: { actorId, action, entity, entityId, metadata, ip } });
}
