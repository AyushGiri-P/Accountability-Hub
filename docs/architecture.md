# Architecture

Accountability Hub is a single Next.js 16 application with a layered,
server-first architecture. The goal is that each layer has one reason to change
and dependencies only ever point inward.

## Layers

```text
┌──────────────────────────────────────────────────────────────┐
│ Frontend (src/app, src/components)                           │
│  Server Components · Client Components · Server Actions      │
└───────────────────────────┬──────────────────────────────────┘
                            │ calls
┌───────────────────────────▼──────────────────────────────────┐
│ Transport (src/app/api/*, *.actions.ts)                       │
│  Route Handlers · Server Actions · Zod validation             │
└───────────────────────────┬──────────────────────────────────┘
                            │ calls
┌───────────────────────────▼──────────────────────────────────┐
│ Application modules (src/modules/*)                          │
│  auth · institutions · students · projects · tasks ·          │
│  contributions · activities · analytics                       │
└───────────────┬───────────────────────────┬──────────────────┘
                │ uses                      │ uses
┌───────────────▼──────────────┐ ┌──────────▼───────────────────┐
│ Database (src/lib/prisma.ts) │ │ Intelligence (src/intelligence)│
│  Prisma client · mappers     │ │  pure, provider-neutral        │
└───────────────┬──────────────┘ └──────────▲───────────────────┘
                │                            │ consumes normalized data
┌───────────────▼──────────────┐ ┌──────────┴───────────────────┐
│ SQLite (database/app.db)     │ │ Integrations (src/integrations)│
└──────────────────────────────┘ │  GitHub · Drive · Figma       │
                                 └───────────────────────────────┘
```

### Dependency rules

1. Components never import Prisma or `src/modules/*.service` directly. They
   receive plain domain objects (`src/types/domain.ts`) as props.
2. Pages and Server Components call module services; they never reach into
   `src/lib/prisma.ts` themselves.
3. Route Handlers and Server Actions are the only mutation entry points. They
   validate with Zod before calling a service.
4. Module services are the only code that talks to Prisma. Every service file
   starts with `import "server-only"`.
5. `src/intelligence` imports nothing from Prisma or integrations. It only
   understands `NormalizedActivity`, `MatchableTask` and plain strings/numbers.
6. Integrations convert provider payloads into `FetchedActivity`; the activities
   module normalizes and stores them. Provider-specific shapes never leak
   further inward.

## Request flows

### Reading a page

```text
Browser → proxy.ts (cookie presence fast-path)
        → (dashboard)/layout.tsx  <Suspense> → requireUser()
        → page.tsx                <Suspense> → connection()
        → module service → Prisma → SQLite (database/app.db)
        → domain objects → Server Components → HTML/RSC
```

With Cache Components enabled, anything that reads cookies, headers or the
database sits behind a `<Suspense>` boundary. The static shell (sidebar, header
skeleton, page chrome) is prerendered; request-specific data streams in.

### Mutating via a form

```text
<form action={serverAction}>
  → Zod parse (FormData)
  → requireUser()
  → module service → Prisma
  → revalidatePath(...)
  → ActionState { status, message, fields }
  → useActionState renders feedback
```

### Mutating via the API

```text
POST /api/<resource>
  → requireApiUser() (verifies the signed httpOnly cookie)
  → parseJson(request, schema)
  → module service → Prisma
  → { data } | { error: { code, message, fields? } }
```

## Folder responsibilities

| Path                     | Responsibility                                                        |
| ------------------------ | --------------------------------------------------------------------- |
| `src/app`                | Routing, layouts, pages, route handlers, `proxy.ts`                    |
| `src/components`         | Presentation only: `ui`, `layout`, `auth`, `dashboard`, `projects`, `tasks`, `contributions`, `students`, `shared` |
| `src/modules`            | Use cases: validation-aware service functions and Server Actions       |
| `src/lib/prisma.ts`      | Prisma client singleton (server-only)                                 |
| `src/lib/mappers.ts`     | Prisma → domain mappers (stored strings ↔ UI labels)                  |
| `src/services/database.ts` | Health check, transactions, Prisma error classification             |
| `src/lib/auth`           | Signed cookie sessions + central RBAC (`permissions`, `authorization`)   |
| `src/lib/validations`    | Zod schemas shared by forms, actions and route handlers               |
| `src/lib/utils`          | Crypto, env access, dates, errors, class names                        |
| `src/intelligence`       | Normalization, work classification, task matching, contribution scoring |
| `src/integrations`       | Thin read-only clients for external providers                          |
| `src/types`              | Canonical domain, analytics and API types                              |
| `src/hooks`              | Small client-side hooks (disclosure state)                             |
| `database`               | SQLite schema, database file and committed SQL migrations             |
| `infrastructure`         | SQLite backup helpers (no database server to provision)               |

## Authentication and authorization

- Public registration creates an unprivileged `STUDENT` account. It cannot
  choose a role or institution. The first `OWNER` and institution are created by
  the local one-time `npm run db:bootstrap-owner` command.
- `OWNER`/`ADMIN` issue single-use, expiring invitations for `FACULTY` or
  `STUDENT`; the invitation record (not the form) determines role and institution.
- Sessions are stateless: an HMAC-SHA256 signed payload stored in the
  `ah_session` httpOnly, `SameSite=Lax` cookie.
- `src/proxy.ts` performs a cheap cookie-presence redirect for UX. It is **not**
  the authorization boundary.
- Authentication (`requireUser` / `requireApiUser`) only answers "who is signed
  in?". Authorization answers "may they do this?" via
  `src/lib/auth/authorization.ts`:
  `requirePermission`, `requireRole`, `requireProjectAccess`,
  `requireTaskAccess` and `requireInstitutionAccess`.
- Services call the same helpers, so invoking a service directly cannot bypass
  the checks applied at the Server Action or Route Handler boundary.
- Institution scope and project ownership are resolved from SQLite on every
  protected operation. A client-supplied role, `institutionId`, `projectId` or
  `memberId` is never trusted.
- `getCurrentUser` is wrapped in React `cache()` so a layout and its page share
  one cookie read and one user query per request.

## Intelligence engine

```text
Provider payload
  → FetchedActivity               (src/integrations/shared)
  → normalizeActivity()           → NormalizedActivity { source, category, text, ... }
  → classifyWork()                → WorkCategory
  → matchActivitiesToTasks()      → ActivityTaskMatch[]   (token overlap score 0–1)
  → analyzeContribution()         → ContributionSignal    (advisory review signal)
```

Because the matcher consumes `NormalizedActivity`, adding a provider never
requires touching the matching logic. The engine has no I/O, which makes it
straightforward to unit test and reuse.

## Caching and rendering

- `next.config.ts` enables `cacheComponents` and `partialPrefetching`.
- Every DB-backed section is a `<Suspense>`-wrapped async component that calls
  `connection()` before reading the session or database. This lets `next build`
  succeed without a live database.
- GET route handlers are dynamic: `requireApiUser()` calls `connection()` so
  they are never prerendered at build time.
- `jsonError()` calls `unstable_rethrow()` first, so framework control-flow
  errors (request-time APIs during prerender validation, redirects) are not
  swallowed and converted into 500 responses.
- Mutations call `revalidatePath()` for the affected routes.

## Why LocalStorage is gone

The previous version persisted demo entities in the browser and seeded fake
data on first load. That made multi-user behaviour impossible and made
"accountability" unverifiable. All state now lives in SQLite (`database/app.db`),
and the browser only stores the theme preference (`accountability-theme`).