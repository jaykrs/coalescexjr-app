"use client";

import { useEffect, useState } from "react";
import { CONSENT_COOKIE, CONSENT_POLICY_VERSION, parseConsent, type ConsentState } from "@/lib/consent";

const EVENT = "cxj:open-cookie-settings";

function readCookie(name: string): string | undefined {
  return document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.split("=")[1];
}

function visitorId(): string {
  const key = "cxj_vid";
  let id = readCookie(key);
  if (!id) {
    id = crypto.randomUUID();
    document.cookie = `${key}=${id}; path=/; max-age=31536000; SameSite=Lax`;
  }
  return id;
}

async function persist(c: Pick<ConsentState, "analytics" | "marketing" | "functional">) {
  const state: ConsentState = { v: CONSENT_POLICY_VERSION, ...c, at: new Date().toISOString() };
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(state))}; path=/; max-age=15552000; SameSite=Lax`;
  fetch("/api/v1/consent", {
    method: "POST",
    headers: { "content-type": "application/json", "x-visitor-id": visitorId() },
    body: JSON.stringify(c),
  }).catch(() => undefined);
  window.location.reload(); // re-render so optional scripts load or unload per the new choice
}

export function CookieSettingsButton() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(EVENT))} className="text-left text-[#D5DAF5] underline hover:text-white">
      Cookie settings
    </button>
  );
}

export function CookieBanner() {
  const [open, setOpen] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [functional, setFunctional] = useState(false);

  useEffect(() => {
    const current = parseConsent(readCookie(CONSENT_COOKIE));
    if (current) {
      setAnalytics(current.analytics);
      setMarketing(current.marketing);
      setFunctional(current.functional);
    } else setOpen(true);
    const reopen = () => { setOpen(true); setCustomize(true); };
    window.addEventListener(EVENT, reopen);
    return () => window.removeEventListener(EVENT, reopen);
  }, []);

  if (!open) return null;
  return (
    <div role="dialog" aria-label="Cookie consent" aria-modal="false" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-3xl rounded-2xl border-2 border-navy-800 bg-white p-5 shadow-xl">
      <p className="text-base leading-relaxed">
        We use essential cookies to run the site. Analytics, marketing and preference cookies stay off unless you choose them.
        We never use behavioural advertising on children.
      </p>
      {customize && (
        <fieldset className="mt-4 grid gap-3">
          <legend className="sr-only">Cookie categories</legend>
          <label className="flex items-center gap-3"><input type="checkbox" checked disabled className="h-5 w-5" /> <span><strong>Strictly necessary</strong> (always on)</span></label>
          <label className="flex items-center gap-3"><input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="h-5 w-5" /> <span><strong>Analytics</strong> (anonymous usage statistics)</span></label>
          <label className="flex items-center gap-3"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="h-5 w-5" /> <span><strong>Marketing</strong> (campaign measurement)</span></label>
          <label className="flex items-center gap-3"><input type="checkbox" checked={functional} onChange={(e) => setFunctional(e.target.checked)} className="h-5 w-5" /> <span><strong>Functional preferences</strong></span></label>
        </fieldset>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        {customize ? (
          <button type="button" className="btn-primary" onClick={() => persist({ analytics, marketing, functional })}>Save choices</button>
        ) : (
          <button type="button" className="btn-outline" onClick={() => setCustomize(true)}>Customize</button>
        )}
        <button type="button" className="btn-outline" onClick={() => persist({ analytics: false, marketing: false, functional: false })}>Reject optional</button>
        <button type="button" className="btn-primary" onClick={() => persist({ analytics: true, marketing: true, functional: true })}>Accept all</button>
      </div>
    </div>
  );
}
