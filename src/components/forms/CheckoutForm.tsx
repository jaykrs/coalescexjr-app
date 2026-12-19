"use client";

import Link from "next/link";
import { useRef, useState } from "react";

type Method = "PAYU" | "UPI" | "BANK_TRANSFER";
type Props = {
  kids: { id: string; displayName: string }[];
  cohorts: { id: string; label: string }[];
  methods: { online: boolean; upi: boolean; bank: boolean };
};
type Checkout = { action: string; fields: Record<string, string> };

export function CheckoutForm({ kids, cohorts, methods }: Props) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const payuForm = useRef<HTMLFormElement>(null);
  const [childName, setChildName] = useState("");
  const [consent, setConsent] = useState(false);
  const [localKids, setLocalKids] = useState(kids);
  const first: Method = methods.online ? "PAYU" : methods.upi ? "UPI" : "BANK_TRANSFER";
  const [method, setMethod] = useState<Method>(first);
  const noMethod = !methods.online && !methods.upi && !methods.bank;

  async function addChild() {
    setError("");
    const res = await fetch("/api/v1/students", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName: childName, guardianConsent: consent }) });
    const json = await res.json();
    if (!res.ok) return setError(json?.error?.message ?? "Could not add child.");
    setLocalKids([...localKids, { id: json.data.id, displayName: childName }]);
    setChildName("");
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const body = { studentId: f.get("studentId"), cohortId: f.get("cohortId"), couponCode: String(f.get("coupon") ?? "") || undefined };
    const url = method === "PAYU" ? "/api/v1/payu/initiate" : "/api/v1/payments/offline/initiate";
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(method === "PAYU" ? body : { ...body, method }) });
    const json = await res.json();
    if (!res.ok) {
      setBusy(false);
      return setError(json?.error?.message ?? "Could not start payment.");
    }
    if (method !== "PAYU") return window.location.assign(json.data.redirect);
    setCheckout(json.data);
    setTimeout(() => payuForm.current?.submit(), 0); // submit the server-signed form to PayU
  }

  if (cohorts.length === 0) return <p className="rounded-2xl bg-sun-100 p-6 text-lg">No batches are open for enrollment right now. <Link className="font-bold underline" href="/book-demo">Ask us about upcoming dates.</Link></p>;
  if (noMethod) return <p className="rounded-2xl bg-sun-100 p-6 text-lg">Payments are not set up yet. Please <Link className="font-bold underline" href="/contact">contact us</Link> to enroll.</p>;

  const option = (value: Method, title: string, hint: string, show: boolean) =>
    show && (
      <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 ${method === value ? "border-navy-800 bg-navy-50" : "border-[#E3E6F5]"}`}>
        <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} className="mt-1 h-5 w-5" />
        <span><strong className="text-navy-800">{title}</strong><br /><span className="text-navy-600">{hint}</span></span>
      </label>
    );

  return (
    <>
      <form onSubmit={onSubmit} className="space-y-5">
        {error && <p role="alert" className="rounded-xl bg-coral-100 p-4 font-bold text-[#7A1F13]">{error}</p>}
        <div>
          <label htmlFor="studentId" className="label">Child</label>
          <select id="studentId" name="studentId" required className="input" defaultValue="">
            <option value="" disabled>Select a child</option>
            {localKids.map((k) => <option key={k.id} value={k.id}>{k.displayName}</option>)}
          </select>
        </div>
        <fieldset className="space-y-3 rounded-2xl bg-navy-50 p-5">
          <legend className="px-1 font-extrabold text-navy-800">Add a child</legend>
          <label htmlFor="childName" className="label">First name or nickname</label>
          <input id="childName" value={childName} onChange={(e) => setChildName(e.target.value)} className="input" />
          <label className="flex items-start gap-3"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5" /> I am this child&apos;s parent or legal guardian and consent to creating their learning profile.</label>
          <button type="button" className="btn-outline" disabled={!childName || !consent} onClick={addChild}>Add child</button>
        </fieldset>
        <div>
          <label htmlFor="cohortId" className="label">Batch</label>
          <select id="cohortId" name="cohortId" required className="input" defaultValue={cohorts[0]?.id}>
            {cohorts.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="coupon" className="label">Coupon code (optional)</label>
          <input id="coupon" name="coupon" className="input" autoCapitalize="characters" />
        </div>
        <fieldset className="space-y-3">
          <legend className="label">How would you like to pay?</legend>
          {option("PAYU", "Pay online", "Cards, net banking, UPI apps and wallets through PayU. Instant confirmation.", methods.online)}
          {option("UPI", "Pay by UPI transfer", "Pay from any UPI app, then send us the reference. We confirm within one working day.", methods.upi)}
          {option("BANK_TRANSFER", "Bank transfer (NEFT / IMPS)", "Transfer to our bank account, then send us the reference. We confirm within one working day.", methods.bank)}
        </fieldset>
        <button type="submit" disabled={busy} className="btn-primary text-lg disabled:opacity-60">
          {busy ? "Please wait…" : method === "PAYU" ? "Continue to payment" : "Get payment details"}
        </button>
        <p className="text-sm text-navy-600">The amount is calculated on our server. For UPI and bank transfer, a seat is held for you but the enrollment starts only after we confirm the money has arrived. We never see or store your card details.</p>
      </form>
      {checkout && (
        <form ref={payuForm} method="post" action={checkout.action} className="hidden">
          {Object.entries(checkout.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        </form>
      )}
    </>
  );
}
