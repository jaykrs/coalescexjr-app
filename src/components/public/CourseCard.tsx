import Link from "next/link";
import { fmtPrice } from "@/lib/format";

export type CourseCardData = {
  slug: string;
  title: string;
  minAge: number;
  maxAge: number;
  level: string;
  deliveryMode: string;
  durationWeeks: number;
  price: string;
  currency: string;
  subject: { name: string };
  nextBatch: Date | null;
  instructorName: string | null;
};

const TONES = ["bg-teal-500", "bg-sun-400", "bg-coral-500", "bg-navy-800"];

export function CourseCard({ c, index }: { c: CourseCardData; index: number }) {
  return (
    <article className="card flex flex-col overflow-hidden">
      <div className={`${TONES[index % TONES.length]} flex h-36 items-end p-4`}>
        <span className="rounded-full bg-white px-3 py-1 text-sm font-extrabold text-navy-800">{c.subject.name}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-6">
        <h3 className="text-xl font-black text-navy-800">{c.title}</h3>
        <p className="text-navy-600">
          Ages {c.minAge} to {c.maxAge} · {c.level.toLowerCase()} · {c.deliveryMode.replace("_", " ").toLowerCase()} · {c.durationWeeks} weeks
        </p>
        {c.instructorName && <p className="text-navy-600">With {c.instructorName}</p>}
        <p className="text-navy-600">Next batch: {c.nextBatch ? c.nextBatch.toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }) : "Dates coming soon"}</p>
        <div className="mt-auto flex items-center justify-between pt-2">
          <strong className="text-xl text-navy-800">{fmtPrice(c.price, c.currency)}</strong>
          <Link href={`/courses/${c.slug}`} className="btn-primary min-h-[44px]">View course</Link>
        </div>
      </div>
    </article>
  );
}
