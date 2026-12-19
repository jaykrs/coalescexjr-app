import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { getCurrentUser } from "@/lib/auth/session";
import { PORTAL_HOME } from "@/lib/permissions";

const NAV = [
  { href: "/courses", label: "Courses" },
  { href: "/programs/coding", label: "Programs" },
  { href: "/events", label: "Events" },
  { href: "/about", label: "About" },
  { href: "/blogs", label: "Blog" },
];

export async function SiteHeader() {
  const user = await getCurrentUser().catch(() => null);
  return (
    <header className="border-b border-[#E3E6F5] bg-white">
      <div className="container-x flex flex-wrap items-center justify-between gap-4 py-4">
        <Logo />
        <nav aria-label="Main" className="order-3 flex w-full flex-wrap gap-x-7 gap-y-2 md:order-none md:w-auto">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-[17px] font-bold text-ink no-underline hover:text-teal-600">{n.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Link href={user ? PORTAL_HOME[user.role] : "/login"} className="btn-outline">{user ? "My portal" : "Login"}</Link>
          <Link href="/book-demo" className="btn-primary">Book a Demo</Link>
        </div>
      </div>
    </header>
  );
}
