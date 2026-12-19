# Deployment

1. Provision PostgreSQL 15+ (managed, with backups and point-in-time recovery) and set `DATABASE_URL`.
2. Set every variable in `.env.example` via your secret manager. `NEXT_PUBLIC_*` values are public; everything else is server-only. Use a long random `AUTH_SECRET`.
3. `npx prisma migrate deploy` (commit the migration created with `migrate dev --name init` first).
4. Build and run: `docker build -t coalescexjr .` then run with env vars on port 3000 behind TLS (the app sets HSTS).
5. **PayU:** start with `PAYU_BASE_URL=https://test.payu.in` and sandbox keys. Set success/failure URLs to `https://<domain>/api/v1/payu/callback` and the server notification URL to `https://<domain>/api/v1/webhooks/payu` in the PayU dashboard. Switch to the production base URL and keys only after sandbox tests pass.
6. **reCAPTCHA v3:** register the domain, set both keys.
7. Health check: `GET /api/v1/health`. Ship logs to your aggregator; set alerts on 5xx and on payments left `PENDING`.
8. Run more than one instance only after replacing the in-memory rate limiter with Redis.
