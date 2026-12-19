import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);

export const leadSchema = z.object({
  kind: z.enum(["demo", "contact", "newsletter", "course_interest"]),
  name: text(80).min(1).optional(),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: text(20).regex(/^[+\d][\d\s-]{6,18}$/).optional().or(z.literal("").transform(() => undefined)),
  childGrade: text(20).optional(),
  message: text(1000).optional(),
  courseSlug: text(120).optional(),
  consent: z.literal(true, { errorMap: () => ({ message: "Consent is required" }) }),
  recaptchaToken: z.string().max(4000).optional(),
  website: z.string().max(0).optional(), // honeypot: must stay empty
  sourcePage: text(300).optional(),
  utmSource: text(100).optional(),
  utmMedium: text(100).optional(),
  utmCampaign: text(100).optional(),
});
export type LeadInput = z.infer<typeof leadSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(1).max(128),
});

export const registerParentSchema = z.object({
  name: text(80).min(1),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: text(20).optional(),
  password: z.string().min(10).max(128),
  consent: z.literal(true),
  recaptchaToken: z.string().max(4000).optional(),
});

export const childSchema = z.object({
  displayName: text(60).min(1),
  gradeLevelId: z.string().uuid().optional(),
  birthYear: z.number().int().min(2005).max(new Date().getFullYear()).optional(),
  guardianConsent: z.literal(true),
});

export const checkoutSchema = z.object({
  cohortId: z.string().uuid(),
  studentId: z.string().uuid(),
  couponCode: text(40).optional(),
});

export const consentSchema = z.object({
  analytics: z.boolean(),
  marketing: z.boolean(),
  functional: z.boolean(),
});

export const analyticsEventSchema = z.object({
  name: z.enum([
    "course_view", "demo_request_started", "demo_request_submitted", "checkout_started",
    "payment_success", "lesson_started", "lesson_completed", "assignment_submitted", "class_joined",
  ]),
  path: text(300).optional(),
  props: z.record(z.union([z.string().max(100), z.number(), z.boolean()])).optional(),
});

/** Keys that must never reach analytics. */
const FORBIDDEN = /name|email|phone|grade|marks|text|answer|address/i;
export function stripSensitiveProps(
  props: Record<string, string | number | boolean> | undefined,
): Record<string, string | number | boolean> | undefined {
  if (!props) return undefined;
  return Object.fromEntries(Object.entries(props).filter(([k]) => !FORBIDDEN.test(k)));
}
