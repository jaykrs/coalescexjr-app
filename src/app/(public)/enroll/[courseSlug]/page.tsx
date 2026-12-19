import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { fmtDateTime, fmtPrice } from "@/lib/format";
import { CheckoutForm } from "@/components/forms/CheckoutForm";
import { payuConfig } from "@/lib/payu/client";
import { bankEnabled, getOfflineSettings, upiEnabled } from "@/modules/payments/offline-settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Enroll", robots: { index: false } };

export default async function EnrollPage({ params }: { params: Promise<{ courseSlug: string }> }) {
  const { courseSlug } = await params;
  const course = await db.course.findFirst({
    where: { slug: courseSlug, status: "PUBLISHED" },
    include: { cohorts: { where: { startsOn: { gte: new Date() } }, orderBy: { startsOn: "asc" } } },
  });
  if (!course) notFound();

  const user = await getCurrentUser();
  const next = encodeURIComponent(`/enroll/${course.slug}`);
  if (!user || user.role !== "PARENT") {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-5 py-16">
        <h1 className="text-3xl font-black text-navy-800">Enroll in {course.title}</h1>
        <p className="text-lg text-navy-600">Enrollment is done by a parent or guardian. Please log in or create a parent account to continue.</p>
        <div className="flex gap-3"><Link className="btn-primary" href={`/login?next=${next}`}>Log in</Link><Link className="btn-outline" href={`/register?next=${next}`}>Create parent account</Link></div>
      </div>
    );
  }

  const offline = await getOfflineSettings();
  const methods = { online: payuConfig() !== null, upi: upiEnabled(offline), bank: bankEnabled(offline) };
  const children = await db.studentProfile.findMany({ where: { parents: { some: { parent: { userId: user.id } } } }, select: { id: true, displayName: true } });
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-5 py-14">
      <h1 className="text-3xl font-black text-navy-800">Enroll in {course.title}</h1>
      <p className="text-2xl font-black text-navy-800">{fmtPrice(course.price.toString(), course.currency)}</p>
      <CheckoutForm
        kids={children}
        methods={methods}
        cohorts={course.cohorts.map((c) => ({ id: c.id, label: `${c.name} · starts ${fmtDateTime(c.startsOn, c.timezone)}` }))}
      />
    </div>
  );
}
