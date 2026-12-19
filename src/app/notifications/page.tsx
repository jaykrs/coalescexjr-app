import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { PORTAL_HOME } from "@/lib/permissions";
import { Logo } from "@/components/ui/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

async function markAllRead() {
  "use server";
  const user = await requireUser();
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/notifications");
}

async function setEmailPreference(fd: FormData) {
  "use server";
  const user = await requireUser();
  await db.user.update({ where: { id: user.id }, data: { emailNotifications: fd.get("email") === "on" } });
  revalidatePath("/notifications");
}

export default async function Notifications() {
  const user = await requireUser();
  const [items, me] = await Promise.all([
    db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.user.findUniqueOrThrow({ where: { id: user.id }, select: { emailNotifications: true } }),
  ]);
  const unread = items.filter((n) => !n.readAt).length;
  return (
    <main id="main" className="mx-auto max-w-2xl space-y-6 px-5 py-10">
      <Logo />
      <p><Link href={PORTAL_HOME[user.role]}>← Back to my portal</Link></p>
      <h1 className="text-3xl font-black text-navy-800">Notifications</h1>

      <form action={setEmailPreference} className="flex flex-wrap items-center gap-4 rounded-2xl bg-navy-50 p-4">
        <label className="flex items-center gap-3 font-bold"><input type="checkbox" name="email" defaultChecked={me.emailNotifications} className="h-5 w-5" /> Also email me about payments, refunds and grades</label>
        <button type="submit" className="btn-outline min-h-[44px]">Save</button>
      </form>

      {unread > 0 && <form action={markAllRead}><button type="submit" className="btn-primary min-h-[44px]">Mark all {unread} as read</button></form>}
      {items.length === 0 ? <p className="rounded-2xl border-2 border-dashed border-[#C9CFEE] p-8 text-center text-lg">Nothing yet. Updates about payments, refunds and grades will show here.</p> : (
        <ul className="space-y-3">
          {items.map((n) => (
            <li key={n.id} className={`rounded-2xl border-2 p-4 ${n.readAt ? "border-[#E3E6F5] bg-white" : "border-navy-800 bg-sun-100"}`}>
              <p className="font-black text-navy-800">{n.readAt ? "" : <span className="sr-only">Unread: </span>}{n.title}</p>
              <p>{n.body}</p>
              <p className="mt-1 text-sm text-navy-600">{n.createdAt.toLocaleString("en-IN")}{n.link ? <> · <Link href={n.link} className="font-bold underline">Open</Link></> : null}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
