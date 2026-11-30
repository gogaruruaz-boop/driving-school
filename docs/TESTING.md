# Testing

| Layer | Command | What it covers |
| --- | --- | --- |
| Static | `npm run lint`, `npm run typecheck` | ESLint incl. React Compiler rules; strict TypeScript |
| Translations | `npm run i18n:check` | ka/en/ru catalogues have identical keys and no empty strings; every key used in `src/` exists (incl. server error codes and page metadata) |
| Unit | `npm run test:unit` | Availability engine, allocation, pricing, time/money/phone helpers |
| Integration | `npm run test:integration` | Real PostgreSQL: holds and confirmation, simultaneous requests for the same car (exactly one wins), automatic allocation never exceeding the number of cars, exclusion constraints and buffers, cancellation and rescheduling rules, maintenance conflicts flagged not changed, waiting-list single offer, idempotent payments and refunds, RLS, lesson feedback / mock exam scoping, instructor data isolation, QR check-in authorisation, reminder de-duplication, payment callbacks, role permissions |
| End-to-end | `npm run test:e2e` | Guest booking in Georgian, English and Russian; access for every role; language switching and hreflang; phone layouts |

## Integration tests

They need `TEST_DATABASE_URL` pointing to a **separate** database: the tests drop and recreate its
`public` schema, run all migrations and seed it.

```bash
createdb driving_school_test
```

```bash
npm run test:integration
```

## End-to-end tests

Playwright starts `next start` on port 3100 against the database in `DATABASE_URL` (migrated and seeded
locally, so the demo accounts exist) with rate limiting disabled for that test server only.

```bash
npm run build
```

```bash
npm run test:e2e -- --trace off
```

To run against an already running server: `E2E_BASE_URL=http://localhost:3000 npm run test:e2e`.
Note that a production build (`next start`) requires `SESSION_SECRET` (32+ characters) in `.env.local`.

## Continuous integration

`.github/workflows/ci.yml` runs lint, typecheck, translation checks, unit + integration tests against a
PostgreSQL 16 service, a production build and the Playwright suite on every pull request. It generates
throwaway secrets per run; no repository secrets are needed.
