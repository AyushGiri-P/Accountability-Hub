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

# 3. Create database/app.db and apply migrations
npm run db:deploy

# 4. Create the first institution owner (one-time, local CLI only)
npm run db:bootstrap-owner -- --email owner@example.edu --name "Ada Lovelace" --institution "Example University" --password "change-me-now"

# 5. Run the app
npm run dev
```

Open <http://localhost:3000> and sign in with the bootstrapped owner. Public
registration always creates an unprivileged **STUDENT** account with no
institution; to join an institution as faculty or student, the owner or an
administrator must issue a one-time invitation. The database starts empty — there
is no demo seeding.

You do **not** need to create `database/app.db` manually: `db:deploy` runs the
committed SQLite migrations and the file is created for you.

Production-style run:

```bash
npm run build
npm start
```

## Roles and authorization

Authorization is enforced on the server in the service layer **and** at every
Server Action / Route Handler boundary. Frontend visibility is only a usability
convenience.

### Institution roles

| Role      | Summary                                                                 |
| --------- | ----------------------------------------------------------------------- |
| `OWNER`   | Full institution control, ownership transfer, manages all users.        |
| `ADMIN`   | Manages faculty/students, projects, tasks, reviews and reports.          |
| `FACULTY` | Manages projects they created/lead/supervise and their tasks/reviews.   |
| `STUDENT` | Sees own projects/tasks/contributions and moves own assigned tasks.     |

Only the local `db:bootstrap-owner` command can create the first `OWNER`. Public
registration cannot select a role or institution, cannot create an institution,
and can never create an `OWNER` or `ADMIN`. Invitations are single-use,
expiring, email-matched and may only grant `FACULTY` or `STUDENT`.

| Capability                  | OWNER | ADMIN | FACULTY                      | STUDENT                        |
| --------------------------- | :---: | :---: | ---------------------------- | ------------------------------ |
| Institution settings        |  yes  |  yes  | no                           | no                             |
| Manage users / invitations  |  yes  |  yes  | no                           | no                             |
| Create/remove students      |  yes  |  yes  | no                           | no                             |
| View students               |  all  |  all  | authorized projects only     | project teammates only         |
| Create projects             |  yes  |  yes  | yes                          | no                             |
| Manage project members      |  all  |  all  | authorized projects          | no                             |
| Create/edit/delete tasks    |  all  |  all  | authorized projects          | no                             |
| Assign tasks                |  all  |  all  | authorized projects          | no                             |
| Update task status          |  all  |  all  | authorized projects          | tasks assigned to self only    |
| Submit contributions        |  yes  |  yes  | yes                          | yes (always as self)           |
| Review contributions        |  all  |  all  | authorized projects          | never                          |
| Analytics                   |  inst |  inst | authorized projects          | own/authorized project scope   |

Project membership roles (`PROJECT_LEAD`, `FACULTY`, `MEMBER`) are a separate
dimension. A project lead is **not** an institution administrator.

Institution isolation is derived from the signed session, never from a
client-supplied `institutionId`. Cross-institution resources are reported as
`404` so their existence is not disclosed. Sensitive operations are written to
an append-only audit log (`AuditLog`) readable by `OWNER`/`ADMIN` only.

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
| `npm run db:bootstrap-owner` | One-time local creation of the first OWNER + institution |
| `npm run test:authz`  | Run the RBAC/authorization test suite          |

The `prisma`-backed `db:*` scripts read `prisma.config.ts`, which points Prisma at
`database/schema.prisma` and `database/migrations`, so no `--schema` flag is
needed. `db:bootstrap-owner` is a local Node CLI and never an HTTP endpoint.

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
- **Sessions** are signed httpOnly cookies. `getCurrentUser` is request-cached.
  Authentication (`requireUser` / `requireApiUser`) is separate from
  authorization: every sensitive operation calls the centralized helpers in
  `src/lib/auth/authorization.ts` (`requirePermission`, `requireRole`,
  `requireProjectAccess`, `requireTaskAccess`, `requireInstitutionAccess`).
- **Permission matrix** lives in `src/lib/auth/permissions.ts` (pure, shared with
  the UI). The server re-reads the actor's role from SQLite for every protected
  operation and never trusts role/institution IDs supplied by the browser.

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
├── vitest.config.ts           # authorization test harness
├── tests/                     # RBAC integration suite (Server Actions + API)
├── scripts/                   # one-time owner bootstrap CLI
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
    │   ├── analytics/         # service + pure fairness calculation
    │   ├── audit/             # append-only audit logging
    │   └── invitations/       # single-use invitation lifecycle
    ├── lib/
    │   ├── prisma.ts          # single server-only Prisma client
    │   ├── mappers.ts         # stored strings ↔ UI labels
    │   ├── api/http.ts        # JSON parse/validate/error mapping
    │   ├── auth/              # cookie, session, permissions, authorization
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
- Server-enforced RBAC: OWNER, ADMIN, FACULTY and STUDENT, with project-level
  authorization and institution isolation.
- One-time owner bootstrap plus single-use, expiring institution invitations.
- Create and edit projects with deadline, status, leader and members.
- Create and edit tasks with priority, status, due date and effort points.
- Assign tasks and update status from the task list.
- Manage institution users and roles (OWNER/ADMIN only), with deactivation
  preferred over deleting accounts that have contribution history.
- Submit contributions with typed evidence links; add more evidence later.
- Review contributions (`Approved` / `Needs Changes`) with reviewer + timestamp.
- Dashboard stats, open commitments, weekly progress, fairness monitor.
- Append-only audit logging for sensitive authorization-related operations.
- Activity normalization and advisory task matching, independent of provider.
- Credential-gated GitHub / Google Drive / Figma clients (no fake data).

## Database

Prisma models: `Institution`, `User`, `Project`, `ProjectMember`, `Task`,
`TaskAssignment`, `Contribution`, `WorkEvidence`, `TaskEvidence`,
`ConnectedAccount`, `ActivityRecord`, `Invitation`, `AuditLog`. UUID primary
keys, foreign keys with explicit `onDelete` behaviour, unique and lookup indexes,
timestamps.

- SQLite file: `database/app.db`
- Schema: `database/schema.prisma`
- Migrations: `database/migrations/`
- Enums are stored as validated strings (see `src/types/enums.ts`)
- Institution roles are canonical stored values: `OWNER`, `ADMIN`, `FACULTY`,
  `STUDENT` (migration `20261203035647_rbac_roles` normalises legacy
  `Owner`/`Admin`/`Member` without changing users or relationships)
- Project membership roles are separate: `PROJECT_LEAD`, `FACULTY`, `MEMBER`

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
| Institutions    | `GET/POST /api/institutions` (creation is bootstrap-only) |
| Invitations     | `GET/POST /api/invitations`, `DELETE /api/invitations/:id` |
| Audit log       | `GET /api/audit-logs` (OWNER/ADMIN only, read-only) |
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
npm run test:authz
npm run build
```

The following were actually executed against the SQLite database in this
repository:

- `prisma validate` and `prisma generate` — passed.
- `prisma migrate dev --name init` — created `database/app.db` and
  `database/migrations/20261202083618_init/migration.sql`.
- Table check — all 13 application tables plus `_prisma_migrations` exist.
- `prisma migrate deploy` for `20261203035647_rbac_roles` — applied; legacy role
  strings migrated without dropping users or relationships.
- `tsc --noEmit` and `eslint` — passed.
- `next build` — 33 routes, no prerender errors.
- `vitest run tests/authorization` — **21/21 tests passed**, covering tests
  1–15 from the RBAC specification plus ownership transfer, last-owner
  protection, institution isolation, direct service invocation and
  client-supplied role/attribution tampering. The suite exercises both Server
  Actions and API Route Handlers against a disposable SQLite database.
- End-to-end API run — register, login, session, institution, student, project,
  member, task, assignment, status updates, contribution, evidence, review,
  dashboard analytics and fairness all succeeded (HTTP 200/201 as expected).
- Restart check — after stopping and restarting `next start`, the account,
  project, completed task, approved contribution and fairness report were still
  present.
- Authenticated pages — `/dashboard`, `/projects`, `/tasks`, `/contributions`,
  `/students`, `/analytics` and `/projects/:id` all returned HTTP 200.

## Limitations

- No email delivery for invitations: the inviter copies the one-time token to
  the invitee manually.
- No email verification or password reset flow.
- Stateless sessions: logout clears the cookie, but there is no revocation list.
- Ownership transfer is available through the owner-only Server Action; there is
  no dedicated institution-settings screen yet.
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