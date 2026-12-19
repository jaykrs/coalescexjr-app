import { PortalShell } from "@/components/layout/PortalShell";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePortal("admin");
  const nav = [
    { href: "/admin", label: "Dashboard", show: true },
    { href: "/admin/leads", label: "Leads and demos", show: can(user.role, "leads:manage") },
    { href: "/admin/courses", label: "Courses", show: can(user.role, "courses:manage") },
    { href: "/admin/enrollments", label: "Enrollments", show: can(user.role, "enrollments:manage") },
    { href: "/admin/payments", label: "Payments", show: can(user.role, "payments:view") },
    { href: "/admin/onboarding", label: "Users onboarded", show: can(user.role, "reports:view") },
    { href: "/admin/users", label: "Users", show: can(user.role, "users:manage") },
    { href: "/admin/cms", label: "Website (CMS)", show: can(user.role, "cms:manage") },
    { href: "/admin/audit", label: "Audit log", show: can(user.role, "audit:view") },
  ].filter((n) => n.show);
  return <PortalShell title="Admin" user={user} nav={nav}>{children}</PortalShell>;
}
