import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePortal } from "@/lib/auth/session";
import { can } from "@/lib/permissions";
import { PageForm } from "@/components/editor/PageForm";

export default async function NewPage() {
  const user = await requirePortal("admin");
  if (!can(user.role, "cms:manage")) redirect("/admin");
  return (
    <>
      <p><Link href="/admin/cms">← All pages</Link></p>
      <h1 className="text-3xl font-black text-navy-800">New page</h1>
      <div className="max-w-4xl"><PageForm blocks={[{ type: "richText", html: "" }]} /></div>
    </>
  );
}
