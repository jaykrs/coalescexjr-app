"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;

/** Only same-site relative paths are honoured, preventing open redirects. */
function safeNext(next: string | undefined, fallback: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== "register" || !SITE_KEY || document.getElementById("recaptcha-v3")) return;
    const s = document.createElement("script");
    s.id = "recaptcha-v3";
    s.src = `https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`;
    document.head.appendChild(s);
  }, [mode]);

  async function token() {
    if (mode !== "register" || !SITE_KEY || !window.grecaptcha) return undefined;
    return new Promise<string | undefined>((res) => window.grecaptcha!.ready(() => window.grecaptcha!.execute(SITE_KEY, { action: "register" }).then(res, () => res(undefined))));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    setFields({});
    const body =
      mode === "login"
        ? { email: f.get("email"), password: f.get("password") }
        : { name: f.get("name"), email: f.get("email"), phone: f.get("phone") || undefined, password: f.get("password"), consent: f.get("consent") === "on", recaptchaToken: await token() };
    const res = await fetch(`/api/v1/auth/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    if (res.ok) {
      window.location.assign(safeNext(next, json.data.redirect));
      return;
    }
    setBusy(false);
    setError(json?.error?.message ?? "Something went wrong.");
    setFields(json?.error?.fields ?? {});
  }

  const fe = (k: string) => fields[k] && <p className="mt-1 text-sm font-bold text-[#B42318]">{fields[k]}</p>;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <p role="alert" className="rounded-xl bg-coral-100 p-4 font-bold text-[#7A1F13]">{error}</p>}
      {mode === "register" && (
        <div><label htmlFor="name" className="label">Your name</label><input id="name" name="name" required autoComplete="name" className="input" />{fe("name")}</div>
      )}
      <div><label htmlFor="email" className="label">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" />{fe("email")}</div>
      {mode === "register" && (
        <div><label htmlFor="phone" className="label">Phone (optional)</label><input id="phone" name="phone" type="tel" autoComplete="tel" className="input" /></div>
      )}
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" required autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 10 : undefined} className="input" />
        {mode === "register" && <p className="mt-1 text-sm text-navy-600">At least 10 characters.</p>}
        {fe("password")}
      </div>
      {mode === "register" && (
        <label className="flex items-start gap-3"><input type="checkbox" name="consent" required className="mt-1 h-5 w-5" /> <span>I am a parent or legal guardian and agree to the <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy-policy" className="underline">privacy policy</Link>.</span></label>
      )}
      <button type="submit" disabled={busy} className="btn-primary w-full text-lg disabled:opacity-60">{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
    </form>
  );
}
