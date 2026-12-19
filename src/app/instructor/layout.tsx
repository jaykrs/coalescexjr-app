import { PortalShell } from "@/components/layout/PortalShell";
import { requirePortal } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function InstructorLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePortal("instructor");
  return (
    <PortalShell title="Instructor" user={user} nav={[
      { href: "/instructor", label: "Dashboard" },
      { href: "/instructor/courses", label: "My courses" },
      { href: "/instructor/sessions", label: "Live classes" },
      { href: "/instructor/grading", label: "Grading" },
    ]}>{children}</PortalShell>
  );
}
