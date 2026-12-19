import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { NotificationLink } from "@/components/layout/NotificationLink";

export type NavItem = { href: string; label: string };

export function PortalShell({ title, user, nav, children }: { title: string; user: { id: string; name: string; role: string }; nav: NavItem[]; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-wrap bg-navy-50">
      <aside className="w-full print:hidden border-b border-[#E3E6F5] bg-white p-4 md:w-64 md:border-b-0 md:border-r">
        <Logo />
        <p className="mt-4 text-sm font-extrabold uppercase tracking-wide text-navy-600">{title}</p>
        <nav aria-label={`${title} navigation`} className="mt-2 flex flex-wrap gap-2 md:flex-col">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-xl px-3 py-2.5 font-bold text-navy-800 no-underline hover:bg-navy-50">{n.label}</Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1 md:flex-[1_1_600px]">
        <header className="flex flex-wrap items-center justify-between gap-3 print:hidden border-b border-[#E3E6F5] bg-white px-6 py-3">
          <span className="font-bold">{user.name} <span className="text-sm font-normal text-navy-600">({user.role.replace("_", " ").toLowerCase()})</span></span>
          <div className="flex gap-3"><NotificationLink userId={user.id} /><LogoutButton /></div>
        </header>
        <main id="main" className="space-y-6 p-6">{children}</main>
      </div>
    </div>
  );
}

export function Stat({ label, value, tone = "bg-white" }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className={`${tone} rounded-2xl border-2 border-[#E3E6F5] p-5`}>
      <dd className="text-3xl font-black text-navy-800">{value}</dd>
      <dt className="text-navy-600">{label}</dt>
    </div>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-[#C9CFEE] bg-white p-8 text-center">
      <p className="text-lg font-black text-navy-800">{title}</p>
      {hint && <p className="mt-1 text-navy-600">{hint}</p>}
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border-2 border-[#E3E6F5] bg-white">
      <table className="w-full min-w-[560px] text-left">
        <thead className="bg-navy-50 text-sm text-navy-600"><tr>{head.map((h) => <th key={h} scope="col" className="px-4 py-3 font-extrabold">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-[#E3E6F5] [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
    </div>
  );
}
