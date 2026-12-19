# API (`/api/v1`)

Envelope: `{ ok: true, data }` or `{ ok: false, error: { code, message, requestId, fields? } }`. Errors never include stack traces.

| Method + path | Auth | Purpose | Notes |
|---|---|---|---|
| POST `/leads` | public | demo/contact/newsletter lead | Zod, reCAPTCHA (action = kind), honeypot, 5 per 10 min per IP, consent required |
| POST `/auth/register` | public | create PARENT account | reCAPTCHA `register`, 5 per hour per IP |
| POST `/auth/login` | public | session cookie | 10 per 15 min per IP, 8 per account |
| POST `/auth/logout` | session | revoke session | |
| POST `/students` | parent | add child (guardian consent) | |
| POST `/payu/initiate` | parent | signed PayU form | server-side price, 10 per 10 min |
| POST `/payu/callback` | PayU browser post | verify and redirect to `/payment/status` | never trusted on its own |
| POST `/webhooks/payu` | PayU server | verify + settle | idempotent via unique event key |
| POST `/consent` | public | log consent record | needs `x-visitor-id` |
| POST `/analytics/events` | public | first-party funnel event | allowlisted names, PII keys stripped |
| GET `/health` | public | DB liveness | |

Not yet built: users, courses, cohorts, enrollments, assignments, gradebooks, invoices, CMS media endpoints and a generated OpenAPI document. Portal mutations currently use server actions.
