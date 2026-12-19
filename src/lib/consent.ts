export const CONSENT_POLICY_VERSION = "2026-12-01";
export const CONSENT_COOKIE = "cxj_consent";

export type ConsentState = { v: string; analytics: boolean; marketing: boolean; functional: boolean; at: string };

export function parseConsent(raw: string | undefined): ConsentState | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(decodeURIComponent(raw)) as ConsentState;
    if (c.v !== CONSENT_POLICY_VERSION) return null; // policy changed: ask again
    return c;
  } catch {
    return null;
  }
}
