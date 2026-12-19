import Link from "next/link";
import { db } from "@/lib/db";

export async function NotificationLink({ userId }: { userId: string }) {
  const unread = await db.notification.count({ where: { userId, readAt: null } }).catch(() => 0);
  return (
    <Link href="/notifications" className="btn-outline min-h-[44px]">
      Notifications{unread > 0 && <span className="ml-2 rounded-full bg-coral-500 px-2 text-sm text-navy-900"><span className="sr-only">, </span>{unread}<span className="sr-only"> unread</span></span>}
    </Link>
  );
}
