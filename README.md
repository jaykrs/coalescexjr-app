# CoalesceX Jr

Kids K-12 learning platform: public website, CMS, and admin, instructor, student and parent portals in one Next.js (App Router) + TypeScript + Prisma + PostgreSQL app. Production domain: `coalescexjr.com` (configurable via `NEXT_PUBLIC_APP_URL`).

**Status: foundation plus a working vertical slice. See [PROGRESS.md](PROGRESS.md) for exactly what is built, tested and still pending.**

## Quick start

```bash
cp .env.example .env            # fill in values; AUTH_SECRET: openssl rand -base64 32
docker compose up -d            # local Postgres + Redis
npm install
npx prisma migrate dev --name init   # creates the first migration from prisma/schema.prisma
npm run db:seed                 # synthetic dev data (refuses to run in production)
npm run dev                     # http://localhost:3000
```

Dev logins (synthetic; password from `SEED_PASSWORD`, default in `prisma/seed.ts`): `superadmin@`, `admin@`, `editor@`, `instructor@`, `parent@`, `student@example.test`.

## Scripts
`npm run typecheck` · `npm run lint` · `npm test` · `npm run build`

## Needs your credentials (nothing is faked without them)
| Integration | Variables | Behaviour without them |
|---|---|---|
| PayU (sandbox by default) | `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_BASE_URL` | Checkout returns "payments not configured" |
| reCAPTCHA v3 | `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY` | Forms refuse to submit (fail closed) |
| GA4 / GTM | `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_GTM_ID` | Not loaded; also not loaded without consent |
| S3 / R2, email, video, meetings | see `.env.example` | Adapters not yet built (see PROGRESS.md) |

## Payments, invoices and refunds
See PROGRESS.md (Phase 2). Offline payment details (UPI ID, bank account) are set by an admin; seed data contains fake sample values only. Invoice header: `INVOICE_SELLER_NAME`, `INVOICE_SELLER_ADDRESS`, `INVOICE_SELLER_TAX_ID` in `.env`.

## Logo
`public/logo.svg` and `public/icon.svg` are an original mark in the CoalesceX family colours. The source logo at coalescex.com could not be downloaded from the build environment, so this is **not** a modified copy of it. Send the PNG and the mark can be adapted to match it more closely.

Docs: [ARCHITECTURE](ARCHITECTURE.md) · [DATABASE](DATABASE.md) · [API](API.md) · [SECURITY](SECURITY.md) · [DEPLOYMENT](DEPLOYMENT.md)
