# Architecture

Modular monolith: one Next.js app, one PostgreSQL database.

```
src/app/(public)  marketing, catalogue, enrol, payment status     src/modules/*  domain logic
src/app/(auth)    login, register                                  src/lib/*      auth, db, permissions, payu, recaptcha, security
src/app/admin|instructor|student|parent   portals (server components + server actions)
src/app/api/v1    route handlers: leads, auth, students, payu, webhooks, consent, analytics, health
```

Rules: pages stay thin; business rules live in `modules/` (pure functions where possible so they are unit-testable); every portal page calls `requirePortal()`; every mutation re-checks permission and ownership server-side.

## Permission matrix
| Capability | Super admin | Admin | Content editor | Instructor | Student | Parent | Support |
|---|---|---|---|---|---|---|---|
| Users/roles/settings | ✔ | users only | | | | | |
| CMS | ✔ | ✔ | ✔ | | | | |
| Courses/cohorts/enrollments | ✔ | ✔ | | author own | | | |
| Schedule classes, grade, release | ✔ | ✔ | | own batches | | | |
| Payments, refunds | ✔ | ✔ | | | | own only | |
| Leads | ✔ | ✔ | | | | | ✔ |
| Own data | | | | | ✔ | linked children | |

Student/parent grade views read only rows with `releasedAt` set. Instructors are limited to cohorts they are assigned to (`canManageCohort`). Parents are limited to linked children (`canAccessStudent`).

## Key flows
- **Checkout:** server loads price from DB → serializable transaction (capacity, duplicate, coupon) → pending enrollment/order/payment → signed PayU form. **Settlement:** hash verified → amount matched → PayU `verify_payment` confirms → single transaction activates enrollment and creates invoice; duplicates are no-ops.
- **Consent:** cookie holds categories + policy version; `OptionalScripts` (server component) renders GA4/GTM only when consented and configured; consent is also logged.
