import type { Metadata } from "next";
import { LeadForm } from "@/components/forms/LeadForm";

export const metadata: Metadata = { title: "Contact us", alternates: { canonical: "/contact" } };

export default function Contact() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-5 py-14">
      <h1 className="text-4xl font-black text-navy-800">Contact us</h1>
      <p className="text-lg text-navy-600">Questions about courses, batches or fees? Send a note and we will reply by email.</p>
      <LeadForm kind="contact" submitLabel="Send message" />
    </div>
  );
}
