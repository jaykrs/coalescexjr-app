import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import type { Tpl } from "./templates";

/**
 * Creates the in-app notification and, when the user allows it, sends the email.
 * Never throws: a notification problem must not roll back or block a payment or grade.
 */
export async function notifyUser(userId: string, tpl: Tpl): Promise<void> {
  try {
    const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, emailNotifications: true, status: true } });
    if (!user || user.status !== "ACTIVE") return;
    await db.notification.create({ data: { userId, kind: tpl.kind, title: tpl.title, body: tpl.body, link: tpl.link } });
    if (user.emailNotifications) await sendEmail({ to: user.email, subject: tpl.subject, text: tpl.text });
  } catch (err) {
    console.error("[notify] failed", err);
  }
}

export async function notifyRoles(roles: Role[], tpl: Tpl): Promise<void> {
  try {
    const users = await db.user.findMany({ where: { role: { in: roles }, status: "ACTIVE" }, select: { id: true } });
    await Promise.all(users.map((u) => notifyUser(u.id, tpl)));
  } catch (err) {
    console.error("[notify] failed", err);
  }
}
