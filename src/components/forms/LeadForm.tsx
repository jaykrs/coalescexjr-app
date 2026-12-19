"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;

declare global {
  interface Window {
    grecaptcha?: { ready(cb: () => void): void; execute(key: string, o: { action: string }): Promise<string> };
  }
}

function useRecaptcha() {
  useEffect(() => {
    if (!SITE_KEY || document.getElementById("recaptcha-v3")) return;
    const s = document.createElement("script");
    s.id = "recaptcha-v3";
    s.src = `https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`;
    s.async = true;
    document.head.appendChild(s);
  }, []);
  return (action: string) =>
    new Promise<string | undefined>((resolve) => {
      if (!SITE_KEY || !window.grecaptcha) return resolve(undefined);
      window.grecaptcha.ready(() => window.grecaptcha!.execute(SITE_KEY, { action }).then(resolve, () => resolve(undefined)));
    });
}

function utm(): Record<string, string> {
  const p = new URLSearchParams(window.location.search);
  const out: Record<string, string> = { sourcePage: window.location.pathname };
  for (const k of ["utmSource:utm_source", "utmMedium:utm_medium", "utmCampaign:utm_campaign"]) {
    const [key, param] = k.split(":");
    const v = p.get(param);
    if (v) out[key] = v.slice(0, 100);
  }
  return out;
}

type Props = { kind: "demo" | "contact"; courseSlug?: string; submitLabel: string };

export function LeadForm({ kind, courseSlug, submitLabel }: Props) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const getToken = useRecaptcha();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    setErrors({});
    const body = {
      kind,
      courseSlug,
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      childGrade: String(form.get("childGrade") ?? "") || undefined,
      message: String(form.get("message") ?? "") || undefined,
      consent: form.get("consent") === "on",
      website: String(form.get("website") ?? ""),
      recaptchaToken: await getToken(kind),
      ...utm(),
    };
    const res = await fetch("/api/v1/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    if (res.ok) {
      setState("done");
      return;
    }
    setState("error");
    setErrors(json?.error?.fields ?? {});
    setMessage(json?.error?.message ?? "Something went wrong. Please try again.");
  }

  if (state === "done") {
    return (
      <div role="status" className="rounded-2xl bg-teal-50 p-8">
        <h2 className="text-2xl font-black text-navy-800">Thank you!</h2>
        <p className="mt-2 text-lg text-navy-600">We have your request and will get in touch soon.</p>
      </div>
    );
  }

  const err = (k: string) => errors[k] && <p id={`${k}-err`} className="mt-1 text-sm font-bold text-[#B42318]">{errors[k]}</p>;
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5" aria-describedby={state === "error" ? "form-err" : undefined}>
      {state === "error" && <p id="form-err" role="alert" className="rounded-xl bg-coral-100 p-4 font-bold text-[#7A1F13]">{message}</p>}
      <div>
        <label htmlFor="name" className="label">Parent or guardian name</label>
        <input id="name" name="name" required autoComplete="name" className="input" aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-err" : undefined} />
        {err("name")}
      </div>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="input" aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-err" : undefined} />
        {err("email")}
      </div>
      <div>
        <label htmlFor="phone" className="label">Phone (optional)</label>
        <input id="phone" name="phone" type="tel" autoComplete="tel" className="input" />
        {err("phone")}
      </div>
      {kind === "demo" && (
        <div>
          <label htmlFor="childGrade" className="label">Child&apos;s grade (optional)</label>
          <select id="childGrade" name="childGrade" className="input" defaultValue="">
            <option value="">Select a grade</option>
            {Array.from({ length: 10 }, (_, i) => <option key={i} value={`Grade ${i + 1}`}>Grade {i + 1}</option>)}
          </select>
          <p className="mt-1 text-sm text-navy-600">Please do not enter your child&apos;s name here.</p>
        </div>
      )}
      <div>
        <label htmlFor="message" className="label">Anything we should know? (optional)</label>
        <textarea id="message" name="message" rows={4} className="input py-3" />
      </div>
      {/* Honeypot: hidden from people and assistive tech */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="consent" required className="mt-1 h-5 w-5" />
        <span>I am a parent or guardian and agree to be contacted about this request, as described in the <Link href="/privacy-policy" className="font-bold underline">privacy policy</Link>.</span>
      </label>
      {err("consent")}
      <button type="submit" disabled={state === "sending"} className="btn-primary self-start text-lg disabled:opacity-60">
        {state === "sending" ? "Sending…" : submitLabel}
      </button>
      <p className="text-sm text-navy-600">Protected by reCAPTCHA. Google&apos;s <a href="https://policies.google.com/privacy" className="underline">Privacy Policy</a> and <a href="https://policies.google.com/terms" className="underline">Terms</a> apply. If it fails, email us instead.</p>
    </form>
  );
}

export function NewsletterForm() {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const getToken = useRecaptcha();
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    const res = await fetch("/api/v1/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "newsletter", email: String(form.get("email") ?? ""), consent: form.get("consent") === "on", website: String(form.get("website") ?? ""), recaptchaToken: await getToken("newsletter"), sourcePage: window.location.pathname }),
    });
    setState(res.ok ? "done" : "error");
  }
  if (state === "done") return <p role="status" className="text-lg font-bold text-white">You&apos;re subscribed. Thank you!</p>;
  return (
    <form onSubmit={onSubmit} className="flex min-w-[min(100%,380px)] flex-1 flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <label htmlFor="nl-email" className="sr-only">Parent email address</label>
        <input id="nl-email" name="email" type="email" required placeholder="Parent email address" className="input min-w-[220px] flex-1 rounded-full" />
        <button type="submit" disabled={state === "sending"} className="btn-sun disabled:opacity-60">Subscribe</button>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px]"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="flex items-start gap-2 text-sm text-[#D5DAF5]"><input type="checkbox" name="consent" required className="mt-1 h-5 w-5" /> I am a parent or guardian and agree to receive emails.</label>
      {state === "error" && <p role="alert" className="font-bold text-sun-400">That did not work. Please try again.</p>}
    </form>
  );
}
