# Sejoura

Hotel management platform: reservations, rooms, stays (check-in, check-out, payments), extra revenue and platform administration.

This is a demo project: all data is fictional and payments are simulated.

Status: **M2 delivered** (M1: authentication, accounts, roles, audit log, settings; M2: rooms with types, rates and states). Next modules: reservations, stays, revenue, dashboard, platform administration, polish. See [`docs/PROGRESS.md`](docs/PROGRESS.md).

## Stack

Next.js (App Router), TypeScript (strict), Supabase Auth + PostgreSQL, Prisma, Zod, Vitest.

## Architecture in one minute

Modular monolith. Each module follows `controllers → services → domain + repositories` and exposes a single `index.ts`.

```
src/
  app/                 pages and server actions (call controllers only)
  modules/auth/        accounts, roles, platform administrator, audit log, settings
  shared/              errors, clock, formats, database, security helpers, UI
prisma/                schema + hand-written SQL migrations (constraints, triggers, grants)
docs/                  design documents (schema, permissions, modules, contracts, acceptance)
```

Four roles: three hotel roles (Director, Reception, Housekeeping) and one global **Platform Administrator** who has no access to hotel business data. The audit log is append-only and hash-chained. Details: [`docs/permissions.md`](docs/permissions.md), [`docs/modules.md`](docs/modules.md), [`docs/security.md`](docs/security.md).

## Requirements

Node.js 22+ and a free [Supabase](https://supabase.com) project (hosted). Docker is only needed to run the integration tests locally (GitHub Actions runs them for you on every pull request).

## Setup (hosted Supabase project)

1. Create a project on supabase.com and note the database password you choose.
2. In **Authentication**, turn off public sign-ups (the application creates accounts itself).
3. Click **Connect** at the top of the project page and copy: the project URL, the publishable key, the secret key (Settings > API Keys) and the **Session pooler** connection string (IPv4 compatible).
4. Create your `.env`:

```bash
npm install
cp .env.example .env     # then fill every CHANGE_ME value (never commit this file)
npm run db:migrate       # applies the SQL migrations (schema "sejoura"); safe to run again
npm run db:grants        # creates the limited role "sejoura_app" and its privileges
npm run db:seed          # demo hotels and accounts (fictional)
npm run dev              # http://localhost:3000
```

`DATABASE_URL` uses the limited role `sejoura_app` (user name `sejoura_app.<project-ref>` through the pooler); `DIRECT_URL` is the owner connection used only by these scripts. `sslmode=no-verify` encrypts the connection without checking the certificate: fine for a demo, use the Supabase CA certificate for a real deployment.

Demo accounts (password = your `SEED_DEMO_PASSWORD`):

| Role | E-mail |
|---|---|
| Director | directrice@alizes.sejoura.test |
| Reception | reception@alizes.sejoura.test |
| Housekeeping | menage@alizes.sejoura.test |
| Director (other hotel) | directeur@ocean.sejoura.test |
| Platform Administrator | admin@sejoura.test |

Adding a team member creates their account with a temporary password shown once to the Director; the person changes it in Settings. To reset the demo data, run `DROP SCHEMA sejoura CASCADE;` in the Supabase SQL editor, then repeat the three `db:` commands.

Create a platform administrator (command line only, never from the web interface):

```bash
ADMIN_INITIAL_PASSWORD='a-long-initial-password' npm run admin:create -- --email someone@example.com --name "Full Name"
```

A fully local alternative exists (`npx supabase start`, see the end of `.env.example`).

## Tests

```bash
npm run check            # typecheck, lint, architecture rules, secret scan, unit + integration tests
npm run test:supabase    # real Supabase sessions and Data API checks (set SUPABASE_LOCAL=1; runs against the project in .env)
```

Integration tests need a throw-away PostgreSQL 16 database reachable with `TEST_DB_ADMIN_URL` (default `postgresql://postgres:postgres@127.0.0.1:5432/sejoura_test`). They drop and recreate the `sejoura` schema, so they refuse to run on any database whose name does not contain "test". Never point them at your Supabase project.

## Known limits (M1)

- The Content-Security-Policy still allows inline scripts (Next.js requires a nonce setup to remove this).
- Two-factor authentication for the Platform Administrator is recommended but not part of V1.
- The audit hash chain detects tampering; it does not prevent it for a database administrator.

## License

Demo project, no license granted yet.
