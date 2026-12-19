import { PortalShell } from "@/components/layout/PortalShell";
import { requirePortal } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePortal("parent");
  return (
    <PortalShell title="Parent" user={user} nav={[
      { href: "/parent", label: "My children" },
      { href: "/parent/payments", label: "Fees and receipts" },
    ]}>{children}</PortalShell>
  );
}
