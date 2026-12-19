# Database

Schema: `prisma/schema.prisma` (PostgreSQL). UUID keys, enums for every lifecycle, `Decimal(12,2)` for money, indexes on slug/status/cohort/student/due date/scheduled time, unique constraints on slugs, order reference, payment `txnId`, webhook `eventKey` and one enrollment per student per cohort.

Groups: identity (User, Session, PasswordReset, Parent/Student/Instructor profiles, ParentStudent) · catalogue (Subject, GradeLevel, Course, Module, Lesson) · delivery (Cohort, Enrollment, LiveSession, Attendance) · assessment (Assignment, Submission, Grade, GradeHistory) · commerce (Coupon, Order, OrderItem, Payment, PaymentWebhookEvent, Invoice, Refund) · growth (Lead, DemoBooking, LeadActivity) · CMS (CmsPage, Revision, BlogPost, Event, Testimonial, Faq, Redirect, NavigationItem, MediaAsset, SiteSetting) · compliance (CookieConsent, ConsentPolicyVersion, AnalyticsEvent, AuditLog) · Notification.

Setup: `npx prisma migrate dev --name init`. The client uses the `pg` driver adapter (`src/lib/db.ts`).

Retention (to decide and implement): anonymise leads after a set period, purge analytics events after a set period, keep audit/financial records per accounting rules. Row-level security is not enabled; access control is enforced in `src/modules/access`.

## Phase 2 additions
`Payment.method/reference/paidOn/payerNote/reviewedBy/reviewedAt/rejectReason` with `@@unique([method, reference])` (a UTR cannot be reused); `Refund.paymentId/reference/failureReason/processedBy/processedAt`; `Notification.kind/link`; `User.emailNotifications`; `Invoice` (one per order, unique `orderId`, unique `number`). No migration is committed: run `npx prisma migrate dev --name init` against your database.

`InvoiceSequence(fy, last)` is the per-financial-year counter. `Invoice` also stores `taxRatePct`, `taxableValue`, `taxAmount`, `sellerTaxId` as a snapshot at issue time.
