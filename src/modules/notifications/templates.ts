/**
 * Notification templates. Email subjects and bodies are deliberately generic:
 * no child names, grades or marks. Details are shown only after login.
 */
export type Tpl = { kind: string; title: string; body: string; link?: string; subject: string; text: string };

const app = () => process.env.NEXT_PUBLIC_APP_URL ?? "https://coalescexjr.com";
const email = (lines: string[], path?: string) => [...lines, "", path ? `Open your dashboard: ${app()}${path}` : "", "", "CoalesceX Jr"].join("\n").trim();

export const T = {
  paymentReceived: (ref: string, amount: string): Tpl => ({
    kind: "payment", title: "Payment received", body: `We received ${amount} for order ${ref}. The enrollment is now active.`, link: "/parent/payments",
    subject: "Your payment was received", text: email([`Thank you. We received your payment for order ${ref}.`, "The enrollment is now active."], "/parent/payments"),
  }),
  paymentFailed: (ref: string): Tpl => ({
    kind: "payment", title: "Payment did not go through", body: `Order ${ref} was not completed. You can try again from the course page.`, link: "/parent/payments",
    subject: "Your payment did not go through", text: email([`Order ${ref} was not completed. No enrollment was activated.`], "/parent/payments"),
  }),
  offlineProofSubmitted: (ref: string, amount: string): Tpl => ({
    kind: "payment", title: "Payment proof submitted", body: `Order ${ref} (${amount}) is waiting for confirmation. We will confirm once the money is received.`, link: "/parent/payments",
    subject: "We received your payment details", text: email([`We have your payment details for order ${ref}.`, "We will confirm once the transfer reaches our account."], "/parent/payments"),
  }),
  offlineConfirmed: (ref: string): Tpl => ({
    kind: "payment", title: "Payment confirmed", body: `Order ${ref} is confirmed and the enrollment is active. Your receipt is ready.`, link: "/parent/payments",
    subject: "Your payment is confirmed", text: email([`Your payment for order ${ref} is confirmed.`, "The enrollment is active and your receipt is available."], "/parent/payments"),
  }),
  offlineRejected: (ref: string, reason: string): Tpl => ({
    kind: "payment", title: "Payment could not be confirmed", body: `Order ${ref}: ${reason}`, link: "/parent/payments",
    subject: "We could not confirm your payment", text: email([`We could not confirm the payment for order ${ref}.`, `Reason: ${reason}`, "Please contact us or place the order again."], "/parent/payments"),
  }),
  refundProcessed: (ref: string, amount: string): Tpl => ({
    kind: "refund", title: "Refund processed", body: `A refund of ${amount} for order ${ref} has been processed. It can take a few working days to reach you.`, link: "/parent/payments",
    subject: "Your refund has been processed", text: email([`A refund of ${amount} for order ${ref} has been processed.`, "It can take a few working days to appear in your account."], "/parent/payments"),
  }),
  gradeReleased: (assignmentTitle: string): Tpl => ({
    kind: "grade", title: "A grade was released", body: `Results for "${assignmentTitle}" are now available.`, link: "/student/grades",
    subject: "A new grade is available", text: email(["A new grade has been released."], "/parent"),
  }),
  adminProofWaiting: (ref: string, amount: string): Tpl => ({
    kind: "admin", title: "Offline payment to confirm", body: `Order ${ref} (${amount}) has payment proof waiting for review.`, link: "/admin/payments",
    subject: "An offline payment needs review", text: email([`Order ${ref} (${amount}) is waiting for confirmation.`], "/admin/payments"),
  }),
  courseSubmitted: (title: string): Tpl => ({
    kind: "admin", title: "Course ready for review", body: `"${title}" was submitted for review.`, link: "/admin/courses",
    subject: "A course is ready for review", text: email([`"${title}" was submitted for review.`], "/admin/courses"),
  }),
} as const;
