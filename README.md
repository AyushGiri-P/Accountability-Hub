# Accountability Hub

A local-first workspace where student teams plan projects, assign tasks, submit
work with evidence, and review contributions. The dashboard shows what is done
and how effort is distributed, so "who actually contributed" is answerable from
data instead of memory.

Built with **Next.js 16 (App Router, Cache Components)**, **React 19**,
**TypeScript**, **Prisma 6** and a **local file-based SQLite database**. No
database server, no Docker, no Supabase, no cloud database, and no browser-side
persistence of application data.

## Contents

- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Features](#features)
- [Database](#database)
- [API](#api)
- [Verification](#verification)
- [Limitations](#limitations)

## Quick start

Prerequisites: Node.js 20.12+ and npm. Nothing else — SQLite is embedded in the
app and the database file is created automatically.

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file
cp .env.example .env        # Windows: Copy-Item .env.example .env

# 3. Create database/app.db and apply the initial migration
npm run db:deploy

# 4. Run the app
npm run dev
```

Open <http://localhost:3000>, register an account, then create a project. The
database starts empty — there is no demo seeding.

You do **not** need to create `database/app.db` manually: `db:deploy` runs the
committed SQLite migration and the file is created for you.

Production-style run:

```bash
npm run build
npm start
```

## Environment variables

Copy `.env.example` to `.env`. Every variable is read on the server only.

| Variable                     | Required | Purpose                                                     |
| ---------------------------- | -------- | ----------------------------------------------------------- |
| `DATABASE_URL`               | yes      | SQLite connection string — `file:./app.db`                  |
| `AUTH_SECRET`                | yes      | HMAC key that signs the `ah_session` cookie                 |
| `CREDENTIALS_ENCRYPTION_KEY` | yes      | AES-256-GCM key for stored integration tokens               |
| `GITHUB_TOKEN`               | no       | Enables the GitHub activity client                          |
| `GOOGLE_DRIVE_API_KEY`       | no       | Enables the Google Drive activity client                    |
| `FIGMA_ACCESS_TOKEN`         | no       | Enables the Figma activity client                           |

The path in `DATABASE_URL` is resolved relative to `database/schema.prisma`, so
`file:./app.db` always means `database/app.db` — never the project root.

Generate real secrets before deploying:

```bash
openssl rand -base64 32
```

The integration clients report `isConfigured() === false` and are never used
until their credentials are present. Nothing silently falls back to fake data.

## Scripts

| Command               | Description                                   |
| --------------------- | --------------------------------------------- |
| `npm run dev`         | Start the dev server                          |
| `npm run build`       | Production build (type-check included)        |
| `npm start`           | Serve the production build                    |
| `npm run lint`        | ESLint                                        |
| `npm run typecheck`   | `tsc --noEmit`                                |
| `npm run db:validate` | `prisma validate`                             |
| `npm run db:generate` | Regenerate the Prisma client                  |
| `npm run db:migrate`  | Create/apply a migration in development       |
| `npm run db:deploy`   | Apply committed migrations (creates `app.db`) |
| `npm run db:studio`   | Open Prisma Studio                            |

All `db:*` scripts read `prisma.config.ts`, which points Prisma at
`database/schema.prisma` and `database/migrations`, so no `--schema` flag is
needed.

Back up the database file at any time:

```powershell
./infrastructure/scripts/backup-db.ps1
```

```bash
./infrastructure/scripts/backup-db.sh
```

## Architecture

Requests flow in one direction: **UI → Server Actions / Route Handlers →
modules → database → SQLite**. Components never import Prisma, and only module
services talk to the database.

```text
src/app (pages, actions, route handlers)
   │
   ▼
src/modules (auth, institutions, students, projects, tasks,
             contributions, activities, analytics)
   │                     ▲
   ▼                     │ normalized data only
src/lib/prisma.ts     src/intelligence (pure, provider-neutral)
   │                     ▲
   ▼                     │
SQLite (database/app.db)  src/integrations (GitHub / Drive / Figma readers)
```

Key rules:

- **Validation** happens at the edge with Zod (`src/lib/validations`), shared by
  forms, Server Actions and route handlers.
- **SQLite has no enum type**, so enum-backed columns are `String`. The allowed
  values live in `src/types/enums.ts` with matching Zod schemas in
  `src/lib/validations/enums.ts`.
- **No frontend database access.** Domain objects come from module services and
  are typed in `src/types`; `src/lib/mappers.ts` translates stored strings to UI
  labels.
- **One Prisma client.** `src/lib/prisma.ts` exports a server-only singleton
  cached on `globalThis` for hot reload. `src/services/database.ts` adds shared
  health-check, transaction and error-classification helpers without creating a
  second client.
- **Server-only code** is marked with `import "server-only"` (services, Prisma
  client, crypto).
- **Error handling** is centralized: services throw typed errors, `jsonError()`
  maps them to `{ error: { code, message, fields? } }`.
- **Sessions** are signed httpOnly cookies. `getCurrentUser` is request-cached,
  and actions/handlers are the authorization boundary (`requireUser` /
  `requireApiUser`).

Full detail: [`docs/architecture.md`](docs/architecture.md).

### Rendering and caching

`next.config.ts` enables `cacheComponents` and `partialPrefetching`. Pages
render a static shell and stream request-specific content:

- DB-backed sections sit inside `<Suspense>` and call `connection()` before
  reading the session or database.
- GET route handlers call `connection()` through `requireApiUser()`, so they are
  never prerendered.
- Mutations call `revalidatePath()`.
- Client hooks that need route/theme state (`usePathname`) are also inside
  `<Suspense>` boundaries.

## Project structure

```text
.
├── database/                  # SQLite: schema, migrations and local app.db
│   ├── app.db                 # created by db:deploy / db:migrate (git-ignored)
│   ├── schema.prisma
│   ├── migrations/
│   └── archive/postgresql/    # historical PostgreSQL migration (not applied)
├── infrastructure/
│   ├── README.md
│   └── scripts/               # backup-db (ps1/sh)
├── docs/
│   ├── architecture.md
│   ├── database.md
│   ├── api.md
│   └── product.md
├── prisma.config.ts           # schema + migrations paths for the Prisma CLI
├── .env.example
└── src/
    ├── app/
    │   ├── (auth)/            # login, register
    │   ├── (dashboard)/       # dashboard, projects, tasks, contributions,
    │   │                      # students, analytics
    │   ├── api/               # auth, projects, tasks, contributions,
    │   │                      # students, activities, analytics
    │   ├── layout.tsx
    │   └── globals.css
    ├── components/
    │   ├── ui/                # Badge, Button, Card, Fields
    │   ├── layout/            # Header, Sidebar, ThemeProvider
    │   ├── shared/            # PageHeader, EmptyState, feedback, loading
    │   ├── auth/
    │   ├── dashboard/
    │   ├── projects/
    │   ├── tasks/
    │   ├── contributions/
    │   └── students/
    ├── modules/
    │   ├── auth/              # service + Server Actions
    │   ├── institutions/
    │   ├── students/
    │   ├── projects/
    │   ├── tasks/
    │   ├── contributions/
    │   ├── activities/
    │   └── analytics/         # service + pure fairness calculation
    ├── lib/
    │   ├── prisma.ts          # single server-only Prisma client
    │   ├── mappers.ts         # stored strings ↔ UI labels
    │   ├── api/http.ts        # JSON parse/validate/error mapping
    │   ├── auth/              # cookie, session, guards
    │   ├── utils/             # crypto, env, dates, errors, cn
    │   └── validations/       # Zod schemas + enum value schemas
    ├── services/
    │   └── database.ts        # health check, transactions, Prisma errors
    ├── intelligence/          # normalizer, classifier, matcher, analysis
    ├── integrations/          # GitHub, Google Drive, Figma readers
    ├── types/                 # domain, enums, analytics, api, actions
    ├── hooks/
    └── proxy.ts               # cookie-presence routing guard
```

## Features

- Register/sign in with email + password (scrypt hashes, signed sessions).
- Create and edit projects with deadline, status, leader and members.
- Create and edit tasks with priority, status, due date and effort points.
- Assign tasks and update status from the task list.
- Manage students (members) with roles.
- Submit contributions with typed evidence links; add more evidence later.
- Review contributions (`Approved` / `Needs Changes`) with reviewer + timestamp.
- Dashboard stats, open commitments, weekly progress, fairness monitor.
- Activity normalization and advisory task matching, independent of provider.
- Credential-gated GitHub / Google Drive / Figma clients (no fake data).

## Database

Prisma models: `Institution`, `User`, `Project`, `ProjectMember`, `Task`,
`TaskAssignment`, `Contribution`, `WorkEvidence`, `TaskEvidence`,
`ConnectedAccount`, `ActivityRecord`. UUID primary keys, foreign keys with
explicit `onDelete` behaviour, unique and lookup indexes, timestamps.

- SQLite file: `database/app.db`
- Schema: `database/schema.prisma`
- Migrations: `database/migrations/`
- Enums are stored as validated strings (see `src/types/enums.ts`)

```bash
npm run db:migrate     # development: create + apply a new migration
npm run db:deploy      # apply committed migrations (creates app.db)
npm run db:studio      # inspect data
```

See [`docs/database.md`](docs/database.md) for the ER diagram, enum mapping and
referential actions. Passwords and OAuth tokens are never stored in plaintext.

### Migrating from PostgreSQL

The old PostgreSQL/Docker setup was removed. There was no live PostgreSQL data
in this environment, so no rows needed exporting. If you have an existing
PostgreSQL database with data, export it first (for example with `pg_dump` /
CSV), apply the SQLite migration, then import the rows through Prisma scripts —
do not point Prisma at the old migration history. The previous SQL is archived
at `database/archive/postgresql/` for reference only.

## API

JSON route handlers under `/api`, plus Server Actions for form mutations.
Success responses are `{ "data": ... }`; failures are
`{ "error": { "code", "message", "fields?" } }`.

| Resource        | Endpoints |
| --------------- | --------- |
| Auth            | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/session` |
| Institutions    | `GET/POST /api/institutions` |
| Students        | `GET/POST /api/students`, `GET/PATCH/DELETE /api/students/:id` |
| Projects        | `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/:id`, `POST/DELETE /api/projects/:id/members` |
| Tasks           | `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id` |
| Contributions   | `GET/POST /api/contributions`, `GET/DELETE /api/contributions/:id`, `POST /api/contributions/:id/evidence`, `PATCH /api/contributions/:id/review` |
| Activities      | `GET/POST /api/activities` |
| Analytics       | `GET /api/analytics/dashboard`, `GET /api/analytics/fairness` |

See [`docs/api.md`](docs/api.md) for request bodies and query parameters.

## Verification

Run locally:

```bash
npm run db:validate
npm run db:generate
npm run typecheck
npm run lint
npm run build
```

The following were actually executed against the SQLite database in this
repository:

- `prisma validate` and `prisma generate` — passed.
- `prisma migrate dev --name init` — created `database/app.db` and
  `database/migrations/20261202083618_init/migration.sql`.
- Table check — all 11 application tables plus `_prisma_migrations` exist.
- `tsc --noEmit` and `eslint` — passed.
- `next build` — 25 routes, no prerender errors.
- End-to-end API run — register, login, session, institution, student, project,
  member, task, assignment, status updates, contribution, evidence, review,
  dashboard analytics and fairness all succeeded (HTTP 200/201 as expected).
- Restart check — after stopping and restarting `next start`, the account,
  project, completed task, approved contribution and fairness report were still
  present.
- Authenticated pages — `/dashboard`, `/projects`, `/tasks`, `/contributions`,
  `/students`, `/analytics` and `/projects/:id` all returned HTTP 200.

## Limitations

- No email verification, password reset or invitation flow.
- Stateless sessions: logout clears the cookie, but there is no revocation list.
- Institution filtering is applied in services, but there is no per-project
  role-permission matrix yet.
- Evidence is link-based; no file uploads or object storage.
- Integrations are read-only clients and are not scheduled by a background job.
- SQLite is single-file and serialises writes; it is intended for local and
  small single-instance deployments, not horizontally scaled servers.

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — layers, request flows, caching
- [`docs/database.md`](docs/database.md) — schema, relations, enums, migrations
- [`docs/api.md`](docs/api.md) — endpoints, payloads, errors
- [`docs/product.md`](docs/product.md) — personas, workflows, fairness rules
- [`infrastructure/README.md`](infrastructure/README.md) — SQLite backup helpers