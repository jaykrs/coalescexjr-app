import { PortalShell } from "@/components/layout/PortalShell";
import { requirePortal } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePortal("student");
  return (
    <PortalShell title="Student" user={user} nav={[
      { href: "/student", label: "My learning" },
      { href: "/student/assignments", label: "Assignments" },
      { href: "/student/grades", label: "My grades" },
    ]}>{children}</PortalShell>
  );
}
