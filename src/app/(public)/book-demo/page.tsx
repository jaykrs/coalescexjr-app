import type { Metadata } from "next";
import { LeadForm } from "@/components/forms/LeadForm";

export const metadata: Metadata = { title: "Book a free demo", description: "Try a free live class with CoalesceX Jr.", alternates: { canonical: "/book-demo" } };

export default async function BookDemo({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const { course } = await searchParams;
  return (
    <div className="container-x flex flex-wrap gap-12 py-14">
      <div className="min-w-[min(100%,320px)] flex-1 space-y-4">
        <h1 className="text-4xl font-black text-navy-800">Book a free demo class</h1>
        <p className="text-lg leading-relaxed text-navy-600">See how a live class feels. A friendly instructor will walk your child through a short activity, and you can ask us anything.</p>
        <ul className="list-disc space-y-1 pl-6 text-lg">
          <li>No payment needed</li>
          <li>Parents or guardians only, please</li>
          <li>We only ask for what we need</li>
        </ul>
      </div>
      <div className="min-w-[min(100%,380px)] flex-1 rounded-3xl border-2 border-[#E3E6F5] bg-white p-7">
        <LeadForm kind="demo" courseSlug={course} submitLabel="Request my free demo" />
      </div>
    </div>
  );
}
