import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Payment status", robots: { index: false } };

const COPY: Record<string, { title: string; body: string; tone: string }> = {
  paid: { title: "Payment received", body: "Thank you! Your child's enrollment is active and your receipt is in your parent dashboard.", tone: "bg-teal-50" },
  pending: { title: "Payment pending", body: "Your bank has not confirmed the payment yet. We will activate the enrollment as soon as it is verified. You do not need to pay again.", tone: "bg-sun-100" },
  failed: { title: "Payment did not go through", body: "No money was taken for this order, or it will be returned by your bank. You can try again.", tone: "bg-coral-100" },
  rejected: { title: "We could not verify this payment", body: "For your safety we did not activate the enrollment. If you were charged, please contact us with your order reference.", tone: "bg-coral-100" },
};

export default async function Status({ searchParams }: { searchParams: Promise<{ state?: string; ref?: string }> }) {
  const { state = "pending", ref } = await searchParams;
  const c = COPY[state] ?? COPY.pending;
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <div className={`${c.tone} space-y-3 rounded-3xl p-8`} role="status">
        <h1 className="text-3xl font-black text-navy-800">{c.title}</h1>
        <p className="text-lg text-navy-600">{c.body}</p>
        {ref && <p className="font-bold">Order reference: {ref}</p>}
        <div className="flex gap-3 pt-2"><Link className="btn-primary" href="/parent">Go to dashboard</Link><Link className="btn-outline" href="/courses">Browse courses</Link></div>
      </div>
    </div>
  );
}
