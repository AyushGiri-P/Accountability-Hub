# Product

Accountability Hub is a workspace for student teams that need to prove who did
what. Projects contain tasks, tasks are assigned to members, members submit
contributions with evidence, and contributions are reviewed. The dashboard
turns that data into completion counts and a fairness read-out.

## Who it is for

| Persona        | Needs                                                                 |
| -------------- | --------------------------------------------------------------------- |
| Student        | See assigned tasks, submit work with evidence, track review outcome    |
| Project leader | Create projects and tasks, assign work, review contributions          |
| Instructor / admin | See a cohort-wide picture of effort distribution across projects  |

Authentication is email + password. A user optionally belongs to one
institution; an institution groups members, projects and synced activity.

## Core loop

```text
Create project → add members → create tasks → assign tasks
      → member submits contribution (+ evidence)
      → leader reviews (Approved / Needs Changes)
      → dashboard and fairness update
```

Every step persists to the local SQLite database (`database/app.db`). There is no
seeded/demo dataset: an empty database renders empty states, not fake rows.

## Screens

| Route              | What it shows                                                              |
| ------------------ | -------------------------------------------------------------------------- |
| `/login`           | Sign in                                                                    |
| `/register`        | Create an account, optionally naming an institution                        |
| `/dashboard`       | Stat cards, open commitments, weekly progress, 3 newest activity entries, fairness monitor |
| `/history`         | Your own activity across every project, newest first                       |
| `/projects`        | All visible projects, create-project form                                  |
| `/projects/:id`    | Project detail: members, tasks, contributions, review controls             |
| `/tasks`           | Task list across projects, create-task form, inline status control         |
| `/contributions`   | Contribution feed, submit form, evidence, review actions                   |
| `/students`        | Member directory and create/edit forms                                     |
| `/analytics`       | Fairness reports per project                                               |

Pages are Server Components. Data they need is fetched on the server and passed
down as plain props; interactive leaves (forms, disclosure toggles, status
selects) are Client Components.

## Feature notes

### Projects

- Name, description, deadline, status (`Active`, `Completed`, `Archived`).
- A leader plus any number of members. The leader is also stored as a
  `ProjectMember` with the `Leader` role so membership queries stay uniform.
- Deleting a project cascades its tasks and contributions.

### Tasks

- Priority, status, optional due date and effort points.
- One assignee is surfaced in the UI (`assignedTo`); the database supports
  multiple assignees through `TaskAssignment`, which the API also exposes.
- Moving a task to `Completed` stamps `completedAt`; moving it back clears the
  stamp. This is what "completed today" analytics counts.

### Contributions

- A contribution is tied to both a task and a project, authored by a member.
- Evidence is a list of typed links (`Link`, `File`, `Commit`, `Document`) with
  an optional description. Evidence can be added at submit time or later.
- Review status is `Pending`, `Approved` or `Needs Changes`, with reviewer and
  timestamp recorded.
- Fairness counts **approved** contribution effort, which is why review is part
  of the loop rather than a cosmetic flag.

### Activity feed and history

Every task, project and contribution change writes a `ProjectActivity` row such
as "Rahul updated task progress for Project Atlas". The dashboard shows the
three newest events from projects you can access, each project page shows its
own recent events, and `/history` lists everything *you* did. Entries survive
the deletion of a project or user (names are snapshotted).

### Who can do what with work

- Only **students** are assigned tasks or submit contributions. Faculty
  supervise and review; OWNER/ADMIN administer and are never project members.
- A student can only submit a contribution for a task assigned to them.
- Fairness is calculated over the project's students only.

### Fairness

For each project:

```text
minimum share = 100 / number of project members
member share  = approved effort points attributed to that member
              / total effort points in the project
```

A member is flagged when their approved share is below the minimum. This is a
conversation starter, not a grading rule: a member with no assigned tasks can
legitimately have 0%.

### Activity and intelligence

`src/intelligence` normalizes provider activity, classifies the type of work
and scores how well an activity matches a task (token overlap, 0–1). The result
is shown as an advisory signal; it never auto-approves a contribution. Provider
clients in `src/integrations` are read-only and disabled until credentials are
configured, so no fake integrations are presented as working.

## What changed from the previous version

| Before                                        | Now                                                  |
| --------------------------------------------- | ---------------------------------------------------- |
| Entities in `localStorage`, seeded demo rows  | SQLite via Prisma, file-based; no seeding           |
| Single-file pages with inline state            | Layered modules, route handlers, Server Actions      |
| No accounts                                    | Email/password accounts, signed httpOnly sessions    |
| Fairness computed in the browser               | Computed server-side from persisted contributions    |
| Hardcoded provider mocks                       | Real, credential-gated read-only client interfaces   |

The UI vocabulary and layout were preserved: same routes, same visual language,
same components where possible. The theme preference remains the only value in
`localStorage`.

## Known limitations

- Invitations are delivered manually (copy the one-time token); there is no email
  delivery, verification or password-reset flow.
- Sessions are stateless; there is no server-side revocation list, so logout
  clears the cookie but a copied cookie stays valid until it expires.
- Institution and project authorization are enforced server-side; the UI only
  hides actions. There is no dedicated institution-settings screen yet.
- Evidence is URL-based. There is no file upload/storage bucket.
- Integrations are implemented as clients but not wired to a background sync
  job, and none are exercised without real credentials.
- The fairness metric uses effort points, which are entered by hand.