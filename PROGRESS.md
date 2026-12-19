# Progress (honest status)

Legend: ✅ built and verified here · 🟡 built, not exercised against a live database/provider · ⛔ not built

## Verified in this environment
- ✅ `tsc --noEmit` clean, `next build` passes (lint included)
- ✅ 24 unit tests pass: PayU request/response hashing, pricing and coupons, gradebook maths and late policy, scheduling conflicts/join window/timezones/DST, permission matrix, CMS sanitizing, reCAPTCHA decision logic, rate limiting, form schemas, analytics PII stripping

## Not verified here (no Postgres, no provider credentials, Prisma engine host blocked)
- 🟡 Every database-backed flow: auth, leads, checkout, PayU settlement, grading, portals. No migration file has been generated yet; run `npx prisma migrate dev --name init`.
- 🟡 PayU: hash algorithm is unit-tested; the live round trip and `verify_payment` call are untested without merchant credentials. Confirm field names against current PayU docs before go-live.
- ⛔ Integration/E2E/authorization tests against a real DB (planned; `canAccessStudent`, `canManageCohort` are the IDOR choke points to test first)

## By phase
**Phase 1 Foundation** ✅ project, design tokens, logo, schema (≈60 models), Argon2id auth, hashed server-side sessions, RBAC matrix, audit log, seed
**Phase 2 Public site/CMS** 🟡 home, catalogue (search/filter/sort), course detail + JSON-LD, instructors, events, blogs, landing pages, demo/contact/newsletter with server-side reCAPTCHA + honeypot + rate limit, cookie consent with gated GA4/GTM, sitemap/robots, CMS page save/publish with sanitized blocks and revisions
⛔ CMS: visual block editor, media library, menus, redirects, banners, scheduling UI, revision restore UI, blog admin
**Phase 3 Learning** 🟡 instructor scheduling with conflict detection, student submission (late/resubmit policy), grading with audit history, grade release, student/parent views of released grades only, join window
⛔ Course/module/lesson authoring UI, drag-and-drop ordering, file uploads + object storage, signed URLs, video provider, quizzes, attendance marking UI, rubrics, report cards, waitlists, certificates, installments
**Phase 4 Payments** 🟡 server-priced checkout, signed PayU form, hash + amount + server-confirmation before marking paid, idempotent callback/webhook, invoice on verified success
⛔ Refund and reconciliation workflows, receipts as PDF, email/in-app notification delivery and templates
**Phase 5 Hardening** 🟡 security headers, rate limits, Dockerfile
⛔ OpenAPI reference, CSP, Redis-backed rate limiting, E2E/a11y/responsive test suites, admin analytics charts, CSV exports, password-reset and invitation flows

## Assumptions
- Roles are an enum on `User` (not Role/Permission tables); the permission matrix lives in `src/lib/permissions`.
- Self-registration creates PARENT accounts only; staff and students are provisioned by admins/parents.
- In-memory rate limiter is single-instance; swap for Redis before running multiple instances.
- Policy pages ship as placeholders and have not been legally reviewed (DPDP Act etc.).

## Phase 2 (payments, refunds, notifications, dashboards, authoring, invoices)

Built (type-checked, linted, `next build` passes, 37 unit tests pass):
- Payment methods: PayU, UPI, bank transfer. Offline: parent submits a UTR, admin confirms or rejects at `/admin/payments`. Confirmation runs the same `settlePaid` transaction as PayU success.
- Invoices: one row per paid order, created inside `settlePaid` (so PayU and admin-confirmed offline payments both produce one; idempotent via `orderId` unique). Number is sequential per Indian financial year (April to March), e.g. `CXJ/2026-27/000001`, from an `InvoiceSequence` counter incremented inside the settlement transaction. Optional GST: if `INVOICE_SELLER_TAX_ID` and `INVOICE_GST_RATE_PCT` are both set, the tax portion of the (tax-inclusive) price is stored on the invoice at issue time. PDF download at `/api/v1/invoices/[orderId]/pdf` (own orders for parents, `payments:view` for staff). Viewable and printable at `/parent/invoices/[orderId]` (scoped to the parent's own orders) and `/admin/payments/[orderId]/invoice`. Shows refunds and net. Header comes from `INVOICE_SELLER_*` env vars.
- Refunds (request, process, PayU adapter or manual completion), notifications (in-app plus email abstraction), payments and onboarding dashboards, course authoring and publish workflow, student lesson pages with "mark as done".

NOT verified: nothing has run against a real database, PayU, Resend or reCAPTCHA. No migration file exists: run `npx prisma migrate dev --name init`. The PayU refund call and the Resend adapter are untested.

Known gaps and decisions:
- Invoice tax support is basic: one flat rate, prices treated as tax-inclusive, no CGST/SGST/IGST split (no buyer state is collected), no HSN/SAC code, no credit notes for refunds (refunds are shown on the invoice). Numbering is sequential but unaudited. Have an accountant review the layout and numbering before using it as a tax invoice. Not legal advice.
- PDF uses standard fonts: non-Latin characters (for example Devanagari names) print as `?` in the PDF; the on-screen invoice shows them correctly. Embedding a Unicode font would fix this.
- The invoice is not emailed as an attachment: the "payment confirmed" notification points to the receipt page.
- After pulling this change run a new migration: it adds `InvoiceSequence` and the tax columns on `Invoice`.
- Instructors cannot edit published lessons; admins publish.
- Reordering uses up/down buttons (no drag and drop). No file upload or video hosting for lessons (https links only). No quizzes. No CMS visual editor.
- Mockup boards for Courses, Course detail and Book demo were never produced. The logo is an original mark, not the CoalesceX logo.

## Phase 3 (page and course editing, sitemap)
- Rich text editor (Tiptap) for CMS page text, course descriptions and lesson text. Output is sanitized again on the server. Toolbar is keyboard and screen-reader labelled.
- CMS pages: create, edit, delete (with confirmation), archive, noindex, SEO fields, section editor (banner, text, course list, instructor list, testimonials, questions, events, call to action, numbers) with reorder, last 10 versions with restore. Previously a page could only be re-saved by retyping its slug, and doing so replaced every section with one text block: that is fixed. Reserved addresses (courses, api, admin...) are refused.
- Courses: description and lesson text use the editor; older plain-text descriptions still display correctly; admins can delete a course only if nobody enrolled or ordered it (otherwise archive).
- Fixed: lesson type "RESOURCE" did not exist in the database enum (saving one would have failed). It is now "DOCUMENT". Link `rel="noopener noreferrer"` was being stripped by the sanitizer.
- Sitemap: `/sitemap.xml` (priorities, change frequencies, last-modified; excludes noindex, drafts, empty subjects/grades) and a visitor-facing `/site-map` page, both fed by one function. Linked from the footer and robots.txt.
- Verified: type check, lint, `next build`, 46 unit tests, and the editor itself in a real browser (typing, bold, headings, lists, add/move sections, form value). NOT verified: saving, deleting or restoring against a database (none available), and the sitemap output with real data.
- Not built: image upload inside the editor, drag-and-drop section ordering (buttons instead), scheduled publishing in the editor.
