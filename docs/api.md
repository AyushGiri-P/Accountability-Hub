# HTTP API

Route Handlers live under `src/app/api/**/route.ts` and are the JSON transport
layer. They are thin: authenticate, validate, call one module service, map
errors. All handlers are request-time only (`ƒ` in the build output).

Base URL: `http://localhost:3000`

## Authentication

Sessions use an **httpOnly cookie** named `ah_session`, signed with
`AUTH_SECRET` (HMAC-SHA256, 7-day expiry, `SameSite=Lax`, `Secure` in
production). There is no bearer token scheme.

- Every endpoint below except `POST /api/auth/register` and
  `POST /api/auth/login` requires the cookie.
- Missing/invalid sessions return `401 UNAUTHORIZED`.
- The cookie is set by register/login and cleared by logout.
- `src/proxy.ts` redirects browser navigations that lack the cookie, but the
  handlers themselves are the authorization boundary.

## Response envelope

Success:

```json
{ "data": { "...": "..." } }
```

Failure:

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "The submitted data is invalid.",
    "fields": { "email": "Enter a valid email address." }
  }
}
```

| Status | `code`                                                       | Cause                                  |
| ------ | ------------------------------------------------------------ | -------------------------------------- |
| 400    | `BAD_REQUEST` / `VALIDATION_ERROR`                           | Zod failure or malformed JSON body     |
| 401    | `UNAUTHORIZED`                                               | No/invalid session                     |
| 403    | `FORBIDDEN`                                                  | Authenticated but not allowed          |
| 404    | `NOT_FOUND`                                                  | Missing record (`P2025` or service)    |
| 409    | `CONFLICT`                                                   | Unique or FK violation (`P2002`/`P2003`) |
| 500    | `INTERNAL`                                                   | Unexpected failure (logged server-side) |

## Endpoints

### Auth

| Method | Path                 | Body (`zod`)                              | Notes                          |
| ------ | -------------------- | ----------------------------------------- | ------------------------------ |
| POST   | `/api/auth/register` | `{ name, email, password, institutionName? }` | Creates user, optional institution, sets cookie, `201` |
| POST   | `/api/auth/login`    | `{ email, password }`                     | Verifies scrypt hash, sets cookie |
| POST   | `/api/auth/logout`   | –                                         | Clears cookie, `200`           |
| GET    | `/api/auth/session`  | –                                         | `{ data: { user: Member \| null } }` |

`password` must be 8–200 characters. Emails are trimmed and lower-cased by the
schema.

### Institutions

| Method | Path               | Body           | Notes                         |
| ------ | ------------------ | -------------- | ----------------------------- |
| GET    | `/api/institutions`| –              | All institutions              |
| POST   | `/api/institutions`| `{ name }`     | Slug is generated; `201`      |

### Students (members)

| Method | Path                | Body / query                                          | Notes        |
| ------ | ------------------- | ----------------------------------------------------- | ------------ |
| GET    | `/api/students`     | `?institutionId=`                                     | List members |
| POST   | `/api/students`     | `{ name, email, role?, institutionId? }`              | `201`        |
| GET    | `/api/students/:id` | –                                                     | Single member |
| PATCH  | `/api/students/:id` | any of `{ name, email, role, institutionId }`         | Partial update |
| DELETE | `/api/students/:id` | –                                                     | `{ deleted: true }` |

`role` is `Owner | Admin | Member` and defaults to `Member`.

### Projects

| Method | Path                       | Body / query                                                        | Notes |
| ------ | -------------------------- | ------------------------------------------------------------------- | ----- |
| GET    | `/api/projects`            | `?institutionId=`                                                   | Falls back to session institution |
| POST   | `/api/projects`            | `{ name, description?, deadline, leaderId?, memberIds?, institutionId? }` | Creates project + memberships, `201` |
| GET    | `/api/projects/:id`        | –                                                                   | Project |
| PATCH  | `/api/projects/:id`        | any of `{ name, description, deadline, leaderId, status }`          | Partial |
| DELETE | `/api/projects/:id`        | –                                                                   | Cascades tasks/contributions |
| POST   | `/api/projects/:id/members`| `{ memberId, role? }`                                               | `role` is `Leader \| Member`, `201` |
| DELETE | `/api/projects/:id/members`| `?memberId=<uuid>`                                                  | Removes membership |

`status` is `Active | Completed | Archived`.

### Tasks

| Method | Path             | Body / query                                                                 | Notes |
| ------ | ---------------- | ---------------------------------------------------------------------------- | ----- |
| GET    | `/api/tasks`     | `?projectId=&assignedTo=&status=`                                            | Status is `To Do \| In Progress \| Completed` |
| POST   | `/api/tasks`     | `{ projectId, title, description?, assignedTo?, priority?, status?, effortPoints?, dueDate? }` | `201` |
| GET    | `/api/tasks/:id` | –                                                                            | |
| PATCH  | `/api/tasks/:id` | any of `{ title, description, assignedTo, priority, status, effortPoints, dueDate }` | Setting `status: "Completed"` stamps `completedAt` |
| DELETE | `/api/tasks/:id` | –                                                                            | Cascades assignments/contributions |

`priority` is `Low | Medium | High`; `effortPoints` is an integer 0–200.

### Contributions

| Method | Path                              | Body / query                                                       | Notes |
| ------ | --------------------------------- | ------------------------------------------------------------------ | ----- |
| GET    | `/api/contributions`              | `?projectId=&memberId=&reviewStatus=`                              | |
| POST   | `/api/contributions`              | `{ taskId, memberId, description, evidence?[] }`                   | Evidence is array of `{ type?, url?, description? }` (max 10), `201` |
| GET    | `/api/contributions/:id`          | –                                                                  | Includes evidence |
| DELETE | `/api/contributions/:id`          | –                                                                  | `{ deleted: true }` |
| POST   | `/api/contributions/:id/evidence` | `{ type?, url?, description? }`                                    | Appends evidence, `201` |
| PATCH  | `/api/contributions/:id/review`   | `{ reviewStatus, reviewedBy? }`                                    | Reviewer defaults to session user |

`reviewStatus` is `Pending | Approved | Needs Changes`; `type` is
`Link | File | Commit | Document`. Evidence URLs must be absolute URLs.

### Activities

| Method | Path               | Body / query                                         | Notes |
| ------ | ------------------ | ---------------------------------------------------- | ----- |
| GET    | `/api/activities`  | `?provider=`                                         | `GitHub \| Google Drive \| Figma` |
| POST   | `/api/activities`  | `{ provider, externalId?, type, title, url?, authorLogin?, occurredAt }` | Normalizes and stores, `201` |

`externalId` defaults to `${provider}:${occurredAt}:${title}`, which keeps the
`(provider, externalId)` uniqueness constraint useful for manual/backfilled
events. The database `Provider` enum also includes `Manual` for activity that
is logged without an integration; the HTTP API currently accepts the three
provider clients.

### Analytics

| Method | Path                        | Returns |
| ------ | --------------------------- | ------- |
| GET    | `/api/analytics/dashboard`  | `DashboardAnalytics` (counts, completion, weekly progress, commitments) |
| GET    | `/api/analytics/fairness`   | `FairnessReport[]` for the session institution |

## Example

```bash
curl -s -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"leader@example.com","password":"password123"}'

curl -s -b cookies.txt http://localhost:3000/api/analytics/dashboard
```

## Server Actions

Browser mutations use Server Actions rather than `fetch`, so they get
progressive enhancement and `revalidatePath`:

| File                                         | Actions |
| -------------------------------------------- | ------- |
| `src/modules/auth/auth.actions.ts`           | `loginAction`, `registerAction`, `logoutAction` |
| `src/modules/projects/project.actions.ts`    | `createProjectAction`, `updateProjectAction`, `deleteProjectAction`, `addProjectMemberAction`, `removeProjectMemberAction` |
| `src/modules/tasks/task.actions.ts`          | `createTaskAction`, `updateTaskAction`, `updateTaskStatusAction`, `setTaskStatusAction`, `deleteTaskAction` |
| `src/modules/contributions/contribution.actions.ts` | `createContributionAction`, `addEvidenceAction`, `reviewContributionAction` |
| `src/modules/students/student.actions.ts`    | `createStudentAction`, `updateStudentAction`, `deleteStudentAction` |

Actions return a shared `ActionState` (`{ status, message, fields? }`) from
`src/types/actions.ts`.