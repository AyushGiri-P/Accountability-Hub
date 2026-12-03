# Accountability Hub

A local-first workspace where student teams plan projects, assign tasks, submit work with evidence, and review contributions. The dashboard shows what is done and how effort is distributed, so "who actually contributed" is answerable from data instead of memory.

Built with **Next.js 16 (App Router, Cache Components)**, **React 19**, **TypeScript**, **Prisma 6**, and a **local file-based SQLite database**. No database server, Docker, Supabase, cloud database, or browser-side persistence of application data is required.

## Contents

- [Quick Start](#quick-start)
- [Prerequisites](#prerequisites)
- [Environment Variables](#environment-variables)
- [Scripts](#scripts)
- [Roles and Authorization](#roles-and-authorization)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Features](#features)
- [Database](#database)
- [API](#api)
- [Verification](#verification)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)
- [Documentation](#documentation)

## Prerequisites

Before setting up the project, install:

| Requirement | Version |
|---|---|
| Node.js | 20.12 or later |
| npm | Included with Node.js |
| Git | Latest stable version |

Verify your installations:

```powershell
node --version
npm --version
git --version
```

No separate SQLite installation, database server, or Docker setup is required.

## Quick Start

Note:
If you have already cloned the project before, pull the latest changes from GitHub and run npm.cmd run db:deploy whenever new database migrations are committed.

Follow these steps to run Accountability Hub on a fresh device.

### Step 1: Clone the repository

Open a terminal and navigate to the folder where you want the project.

```powershell
git clone https://github.com/AyushGiri-P/Accountability-Hub
cd AccountabilityHub
```

### Step 2: Install dependencies

```powershell
npm.cmd install
```

This installs the dependencies listed in `package.json`.

### Step 3: Configure environment variables

Create your local environment file from the example:

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure the application secrets.

The following values are provided as development placeholders in `.env.example`:

```env
AUTH_SECRET="dev-only-auth-secret-change-me-in-production"
CREDENTIALS_ENCRYPTION_KEY="dev-only-credentials-key-change-me"
```

**Replace both placeholders with securely generated secrets.**

You can generate each secret using Node.js:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Run the command twice and use the two generated values for the respective environment variables.

Keep your `.env` file private. Never commit it to GitHub or share its secrets with teammates.

See [Environment Variables](#environment-variables) for details.

### Step 4: Initialize the database

Run:

```powershell
npm.cmd run db:deploy
```

This applies all committed Prisma migrations and automatically creates the SQLite database file:

```text
database/app.db
```

**Important:** Every fresh device must run this command before starting the application.

Do not manually create `app.db`. Do not copy another teammate's database file. Each developer gets their own local database.

### Step 5: Create the first institution owner

Run:

```powershell
npm.cmd run db:bootstrap-owner -- --email owner@example.edu --name "Ada Lovelace" --institution "Example University" --password "change-me-now"
```

Replace the example values with your own:

- Email: your institution owner's login email.
- Name: the owner's display name.
- Institution: your institution's name.
- Password: a strong initial password.

This is a one-time local CLI operation that creates the first institution and its OWNER account.

Keep the initial credentials private.

### Step 6: Start the development server

```powershell
npm.cmd run dev
```

Open:

http://localhost:3000

Sign in using the owner credentials created in Step 5.

**Setup complete!**

### Optional: Production-style local run

To test the optimized production build:

```powershell
npm.cmd run build
npm.cmd start
```

Open http://localhost:3000.

## Environment Variables

Copy `.env.example` to `.env` before starting the project.

All environment variables are read on the server only.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | SQLite connection string (`file:./app.db`) |
| `AUTH_SECRET` | Yes | HMAC key used to sign the `ah_session` cookie |
| `CREDENTIALS_ENCRYPTION_KEY` | Yes | AES-256-GCM key for stored integration credentials |
| `GITHUB_TOKEN` | No | Enables the GitHub activity client |
| `GOOGLE_DRIVE_API_KEY` | No | Enables the Google Drive activity client |
| `FIGMA_ACCESS_TOKEN` | No | Enables the Figma activity client |

### Database path

The `DATABASE_URL` path is resolved relative to `database/schema.prisma`.

Therefore:

```env
DATABASE_URL="file:./app.db"
```

always points to:

```text
database/app.db
```

It does not point to the project root.

### Secret generation

Generate secure secrets with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Use separate generated values for `AUTH_SECRET` and `CREDENTIALS_ENCRYPTION_KEY`.

Never reuse development placeholder values in production.

### Optional integrations

GitHub, Google Drive, and Figma integrations are disabled until their respective credentials are configured.

The integration clients report `isConfigured() === false` when credentials are missing. They do not silently fall back to fake data.

## Scripts

Run these commands from the project root.

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create an optimized production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm run db:validate` | Validate the Prisma schema |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:migrate` | Create and apply a development migration |
| `npm run db:deploy` | Apply committed database migrations |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:bootstrap-owner` | Create the initial institution OWNER |
| `npm run test:authz` | Run RBAC and authorization tests |

In Windows PowerShell, use `npm.cmd` instead of `npm` if PowerShell blocks the npm execution script.

### Database commands: Important distinction

- `db:deploy` is used when setting up a fresh device or deploying an existing application. It applies migrations already committed to the repository.
- `db:migrate` is used during development when creating and applying a new database migration after changing the Prisma schema.
- `db:generate` regenerates the Prisma Client after schema changes.

The Prisma CLI configuration in `prisma.config.ts` points to:

- Schema: `database/schema.prisma`
- Migrations: `database/migrations`

No additional `--schema` argument is required.

### Database backup

To back up the local SQLite database:

PowerShell:

```powershell
./infrastructure/scripts/backup-db.ps1
```

Bash:

```bash
./infrastructure/scripts/backup-db.sh
```

## Roles and Authorization

Authorization is enforced on the server in the service layer and at every Server Action / Route Handler boundary. Frontend visibility is only a usability convenience.

### Institution roles

| Role | Summary |
|---|---|
| `OWNER` | Full institution control, ownership transfer, manages all users |
| `ADMIN` | Manages faculty/students, projects, tasks, reviews and reports |
| `FACULTY` | Manages projects they created, lead or supervise and their tasks/reviews |
| `STUDENT` | Sees own projects, tasks and contributions and moves own assigned tasks |

Only the local `db:bootstrap-owner` command can create the first `OWNER`.

Public registration always creates an unprivileged `STUDENT` account with no institution.

Invitations are single-use, expiring, email-matched and may only grant `FACULTY` or `STUDENT`.

### Capability matrix

| Capability | OWNER | ADMIN | FACULTY | STUDENT |
|---|---|---|---|---|
| Institution settings | Yes | Yes | No | No |
| Manage users / invitations | Yes | Yes | No | No |
| Create/remove students | Yes | Yes | No | No |
| View students | All | All | Authorized projects | Project teammates |
| Create projects | Yes | Yes | Yes | No |
| Manage project members | All | All | Authorized projects | No |
| Create/edit/delete tasks | All | All | Authorized projects | No |
| Assign tasks | All | All | Authorized projects | No |
| Update task status | All | All | Authorized projects | Own assigned tasks |
| Submit contributions | Yes | Yes | Yes | Yes, as self |
| Review contributions | All | All | Authorized projects | Never |
| Analytics | Institution | Institution | Authorized projects | Own/authorized scope |

Project membership roles (`PROJECT_LEAD`, `FACULTY`, `MEMBER`) are a separate dimension. A project lead is not an institution administrator.

Institution isolation is derived from the signed session, never from a client-supplied `institutionId`.

Cross-institution resources are reported as `404` so their existence is not disclosed.

Sensitive operations are written to an append-only audit log (`AuditLog`) readable by `OWNER` and `ADMIN` only.

## Architecture

Requests flow in one direction:

**UI → Server Actions / Route Handlers → modules → database → SQLite**

Components never import Prisma. Only module services communicate with the database.

```text
src/app (pages, actions, route handlers)
   |
   v
src/modules (auth, institutions, students, projects, tasks,
             contributions, activities, analytics)
   |
   v
src/lib/prisma.ts          src/intelligence (pure, provider-neutral)
   |                                  ^
   v                                  |
SQLite (database/app.db)      src/integrations
                              (GitHub / Drive / Figma readers)
```

### Key architectural rules

- **Validation:** Happens at the edge with Zod (`src/lib/validations`), shared by forms, Server Actions and route handlers.
- **SQLite enums:** SQLite has no native enum type, so enum-backed columns are stored as strings. Allowed values live in `src/types/enums.ts` with matching Zod schemas in `src/lib/validations/enums.ts`.
- **No frontend database access:** Domain objects come from module services and are typed in `src/types`. `src/lib/mappers.ts` translates stored strings to UI labels.
- **One Prisma client:** `src/lib/prisma.ts` exports a server-only singleton cached on `globalThis` for hot reload.
- **Database helpers:** `src/services/database.ts` provides shared health-check, transaction and error-classification helpers without creating a second Prisma client.
- **Server-only code:** Marked with `import "server-only"` where appropriate, including services, Prisma client and crypto utilities.
- **Error handling:** Services throw typed errors. `jsonError()` maps them to `{ error: { code, message, fields? } }`.
- **Sessions:** Signed httpOnly cookies. `getCurrentUser` is request-cached.
- **Authorization:** Authentication (`requireUser` / `requireApiUser`) is separate from authorization. Sensitive operations use centralized helpers in `src/lib/auth/authorization.ts`.
- **Permission matrix:** Lives in `src/lib/auth/permissions.ts`. The server re-reads the actor's role from SQLite for every protected operation and never trusts role/institution IDs supplied by the browser.

Full details: [`docs/architecture.md`](docs/architecture.md).

### Rendering and caching

`next.config.ts` enables `cacheComponents` and `partialPrefetching`.

Pages render a static shell and stream request-specific content:

- DB-backed sections sit inside `<Suspense>` and call `connection()` before reading the session or database.
- GET route handlers call `connection()` through `requireApiUser()`, so they are never prerendered.
- Mutations call `revalidatePath()`.
- Client hooks that need route/theme state (`usePathname`) are also inside `<Suspense>` boundaries.

## Project Structure

```text
.
├── database/
│   ├── app.db                 # Local SQLite database (git-ignored)
│   ├── schema.prisma
│   ├── migrations/
│   └── archive/postgresql/    # Historical PostgreSQL migration
├── infrastructure/
│   ├── README.md
│   └── scripts/               # Database backup helpers
├── docs/
│   ├── architecture.md
│   ├── database.md
│   ├── api.md
│   └── product.md
├── prisma.config.ts
├── vitest.config.ts
├── tests/
├── scripts/                   # Owner bootstrap CLI
├── .env.example
└── src/
    ├── app/
    │   ├── (auth)/
    │   ├── (dashboard)/
    │   ├── api/
    │   ├── layout.tsx
    │   └── globals.css
    ├── components/
    │   ├── ui/
    │   ├── layout/
    │   ├── shared/
    │   ├── auth/
    │   ├── dashboard/
    │   ├── projects/
    │   ├── tasks/
    │   ├── contributions/
    │   └── students/
    ├── modules/
    │   ├── auth/
    │   ├── institutions/
    │   ├── students/
    │   ├── projects/
    │   ├── tasks/
    │   ├── contributions/
    │   ├── activities/
    │   ├── analytics/
    │   ├── audit/
    │   └── invitations/
    ├── lib/
    │   ├── prisma.ts
    │   ├── mappers.ts
    │   ├── api/
    │   ├── auth/
    │   ├── utils/
    │   └── validations/
    ├── services/
    ├── intelligence/
    ├── integrations/
    ├── types/
    ├── hooks/
    └── proxy.ts
```

## Features

- Register and sign in with email and password using scrypt password hashes and signed sessions.
- Server-enforced RBAC: OWNER, ADMIN, FACULTY and STUDENT, with project-level authorization and institution isolation.
- One-time owner bootstrap and single-use, expiring institution invitations.
- Create and edit projects with deadlines, status, leaders and members.
- Create and edit tasks with priority, status, due date and effort points.
- Assign tasks and update task status.
- Manage institution users and roles (OWNER/ADMIN only).
- Submit contributions with typed evidence links and add more evidence later.
- Review contributions (`Approved` / `Needs Changes`) with reviewer and timestamp.
- Dashboard statistics, open commitments, weekly progress and fairness monitoring.
- Append-only audit logging for sensitive authorization-related operations.
- Activity feed: newest events on the dashboard, project activity on project pages and a full personal History page (`/history`).
- Activity normalization and advisory task matching, independent of provider.
- Credential-gated GitHub, Google Drive and Figma clients.

## Database

Prisma models include:

`Institution`, `User`, `Project`, `ProjectMember`, `Task`, `TaskAssignment`, `Contribution`, `WorkEvidence`, `TaskEvidence`, `ConnectedAccount`, `ActivityRecord`, `ProjectActivity`, `Invitation` and `AuditLog`.

The database uses UUID primary keys, foreign keys with explicit `onDelete` behaviour, unique and lookup indexes, and timestamps.

### Database configuration

| Item | Location |
|---|---|
| SQLite file | `database/app.db` |
| Prisma schema | `database/schema.prisma` |
| Migrations | `database/migrations/` |
| Prisma configuration | `prisma.config.ts` |

Additional details:

- Enums are stored as validated strings (`src/types/enums.ts`).
- Institution roles are canonical stored values: `OWNER`, `ADMIN`, `FACULTY`, `STUDENT`.
- Project membership roles are separate: `PROJECT_LEAD`, `FACULTY`, `MEMBER`.
- The `20261203035647_rbac_roles` migration normalizes legacy role strings without changing users or relationships.

### Database migrations

For development:

```powershell
npm.cmd run db:migrate
```

For a fresh installation or an existing environment receiving committed migrations:

```powershell
npm.cmd run db:deploy
```

To inspect the database:

```powershell
npm.cmd run db:studio
```

To check migration status:

```powershell
npx.cmd prisma migrate status
```

**Important for team members:** Whenever a new database migration is committed and pulled from GitHub, run `npm.cmd run db:deploy` before using the application.

Never delete or reset the database simply because a table is missing. First check migration status and apply the pending migrations.

See [`docs/database.md`](docs/database.md) for the ER diagram, enum mapping and referential actions.

### Migrating from PostgreSQL

The old PostgreSQL/Docker setup was removed. There was no live PostgreSQL data in this environment, so no rows needed exporting.

If you have an existing PostgreSQL database with data, export it first (for example with `pg_dump` / CSV), apply the SQLite migration, then import the rows through Prisma scripts. Do not point Prisma at the old migration history.

The previous SQL is archived at `database/archive/postgresql/` for reference only.

## API

JSON route handlers under `/api`, plus Server Actions for form mutations.

Success responses:

```json
{ "data": "..." }
```

Failure responses:

```json
{ "error": { "code": "...", "message": "...", "fields": {} } }
```

### API resources

| Resource | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/session` |
| Institutions | `GET/POST /api/institutions` |
| Invitations | `GET/POST /api/invitations`, `DELETE /api/invitations/:id` |
| Audit log | `GET /api/audit-logs` |
| History / feed | `GET /api/history`, `GET /api/projects/:id/activity` |
| Students | `GET/POST /api/students`, `GET/PATCH/DELETE /api/students/:id` |
| Projects | `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/:id`, `POST/DELETE /api/projects/:id/members` |
| Tasks | `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id` |
| Contributions | `GET/POST /api/contributions`, `GET/DELETE /api/contributions/:id`, `POST /api/contributions/:id/evidence`, `PATCH /api/contributions/:id/review` |
| Activities | `GET/POST /api/activities` |
| Analytics | `GET /api/analytics/dashboard`, `GET /api/analytics/fairness` |

See [`docs/api.md`](docs/api.md) for request bodies and query parameters.

## Verification

Before submitting changes or merging a pull request, run:

```powershell
npm.cmd run db:validate
npm.cmd run db:generate
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test:authz
npm.cmd run build
```

The project has previously been verified with:

- Prisma schema validation and Prisma Client generation.
- SQLite migration creation and deployment.
- TypeScript checks and ESLint.
- Authorization integration tests.
- Production build and authenticated route checks.
- End-to-end API workflows covering registration, login, projects, tasks, contributions, evidence, reviews and analytics.
- Restart checks confirming local data persistence.

Run the verification commands yourself after making changes; previous verification results do not automatically guarantee that a new version is working.

## Troubleshooting

### 1. Error: The table does not exist in the current database

Example:

```text
The table `main.ProjectActivity` does not exist
in the current database.
```

**Cause:** A database migration has not been applied.

**Solution:**

```powershell
npx.cmd prisma migrate status
npm.cmd run db:deploy
```

Restart the development server afterward.

### 2. Prisma reports pending migrations

Example:

```text
Following migration have not yet been applied:
20261203120000_activity_feed
```

**Solution:**

```powershell
npm.cmd run db:deploy
```

This applies the committed migrations without creating a new migration.

### 3. Missing environment variables

If the application reports missing environment variables:

1. Confirm that `.env` exists in the project root.
2. Confirm that it was created from `.env.example`.
3. Check that `DATABASE_URL`, `AUTH_SECRET` and `CREDENTIALS_ENCRYPTION_KEY` are present.
4. Replace the development placeholders with valid secrets.
5. Restart the development server.

### 4. Prisma cannot connect to the database

Check:

- `DATABASE_URL` is set to `file:./app.db`.
- The Prisma schema is located at `database/schema.prisma`.
- The `.env` file is in the project root.
- The `database` directory is available and writable.

The SQLite database is created automatically when migrations are deployed.

### 5. Port 3000 is already in use

Stop the other development server or use another available port:

```powershell
npm.cmd run dev -- -p 3001
```

Then open http://localhost:3001.

### 6. npm is blocked in PowerShell

If PowerShell reports that running scripts is disabled, use the Windows command shim:

```powershell
npm.cmd install
npm.cmd run dev
```

You do not need to change your system execution policy.

### 7. Prisma Client is out of date

After pulling changes that modify the Prisma schema, run:

```powershell
npm.cmd run db:generate
npm.cmd run db:deploy
```

Restart the development server afterward.

## Limitations

- No email delivery for invitations: the inviter copies the one-time token to the invitee manually.
- No email verification or password reset flow.
- Stateless sessions: logout clears the cookie, but there is no revocation list.
- Ownership transfer is available through the owner-only Server Action; there is no dedicated institution-settings screen yet.
- Evidence is link-based; no file uploads or object storage.
- Integrations are read-only clients and are not scheduled by a background job.
- SQLite is single-file and serializes writes. It is intended for local and small single-instance deployments, not horizontally scaled servers.

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — Layers, request flows and caching.
- [`docs/database.md`](docs/database.md) — Schema, relations, enums and migrations.
- [`docs/api.md`](docs/api.md) — Endpoints, payloads and errors.
- [`docs/product.md`](docs/product.md) — Personas, workflows and fairness rules.
- [`infrastructure/README.md`](infrastructure/README.md) — SQLite backup helpers.