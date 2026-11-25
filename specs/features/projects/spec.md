# Feature: Projects

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Status:** In Review
> **Previously approved by:** Aviral Agrawal <Avi.aviral2001@gmail.com> — 2026-10-10T11:49:36Z
> **Reverse-engineered again:** 2026-11-21, after phases 1 and 2 were built. Needs operator re-approval.

## What the code does

A project is the container the admin creates before uploading tables. The admin sees their organisation's projects, creates one by name, opens it, and renames it from the workspace header. A new project is always `draft`.

The project has a lifecycle: `draft` → `published` → `draft` (unpublish), and `draft` or `published` → `closed`. Publish, unpublish, and close are on the workspace header. The requirements behind this lifecycle are [finish phases 1 and 2](../remaining-mvp/spec.md) FR-NQPLAN-001 through FR-NQPLAN-007.

## Who

The admin configuring projects. There is no sign-in screen. The server treats each request as one fixed user in one organisation.

## Screens

### Project list — `/projects`

- Heading "Projects" and a "+ New Project" button.
- While loading: "Loading projects...".
- On fetch failure: the banner "Failed to load projects". The empty state is also shown under that banner, because the list is empty.
- Empty state: "No projects yet", "Create your first project to get started", and "Create your first project".
- Otherwise a grid of cards. Each card shows the name, a status badge (Draft, Published, or Closed), and "Created {date}" in the browser's locale. Closed projects stay in the list. Clicking a card opens `/projects/:id`.
- "+ New Project" opens a modal: text field "Project name", Cancel, Create Project. Empty or whitespace-only names show "Project name cannot be empty" and do not call the API. Enter confirms. Escape or overlay click cancels. While the request runs the button reads "Creating..." and the controls are disabled. On success the modal closes and the app navigates to the new project. On failure the page banner reads "Failed to create project" and the modal stays open with its field cleared.

### Workspace — `/projects/:id`

- "← Projects" returns to the list.
- The project name is the title. Clicking it turns it into a text field. Enter or blur saves. Escape restores the previous name. A blank trimmed name does not save. A failed save restores the previous name and shows the server's message in the error banner below the header. Rename works in every status, including `closed`.
- Status badge next to the title: Draft, Published, or Closed.
- Header actions, right side, shown in `draft` and `published` only: a secondary **Close Project** button, then the lifecycle control:

| Status | Control | Style | Enabled | Tooltip |
| --- | --- | --- | --- | --- |
| `draft`, conditions unmet | Publish | secondary, dimmed | No (`aria-disabled`; stays focusable, click does nothing) | One line per unmet condition, shown on hover or keyboard focus of the control area. `aria-describedby` points at it. |
| `draft`, all conditions met | Publish | primary | Yes | None |
| `published` | Unpublish | destructive | Yes | None |
| `closed` | None | — | — | — |

- While a request runs the label reads "Publishing..." or "Unpublishing..." and the control is disabled. On success the workspace reloads the project, which briefly shows "Loading...". On failure an error banner below the header shows the server's `message` (for example "Publish conditions are not met"). The banner does not list the conditions.
- **Close Project** opens a confirm dialog: title "Close Project", "Are you sure you want to close the project "{name}"?", and "Closing removes access for every user. The project stays on your list as Closed." Buttons: Cancel (focused on open) and a destructive Close Project. While the request runs the confirm reads "Closing..." and both buttons are disabled. On success the dialog closes and the project reloads with the Closed badge and no header actions. On failure the dialog stays open and shows the server's message inside it. Cancel clears that message. Escape and overlay click do nothing.
- Breadcrumb: Projects > {name}. The Projects crumb is a plain link to `/projects` (full page load).
- Sidebar: Master Table, Tables, Users, Audit. Tables is selected on entry. The other three render a heading and "{Section} section — coming soon".
- The Tables panel is the tables feature. See [tables spec](../tables/spec.md).
- Failed load: the server's message (for example "Project not found" on 404, or the 400 validation message for a malformed id), else "Failed to load project", and a "Back to Projects" button.

There is no delete control on the list or in the workspace.

## API

JSON. No auth header. The server attaches the current user before the handler runs. All routes scope by the caller's `org_id`. A malformed (non-UUID) `:id` returns 400 (`ParseUUIDPipe`). A missing project, or one outside the caller's organisation, returns 404 "Project not found".

| Method | Path | Request | Success | Failure the code raises |
| --- | --- | --- | --- | --- |
| `POST` | `/projects` | `{ "name": string }` | Project object | 400 if `name` is missing, not a string, empty, or longer than 255. A whitespace-only name passes the server. Names are not trimmed. |
| `GET` | `/projects` | — | Array of projects for the caller's organisation, newest `created_at` first. Includes `closed`. No `publish_conditions`. | — |
| `GET` | `/projects/:id` | — | One project, with `publish_conditions` | 404 "Project not found" |
| `PATCH` | `/projects/:id` | `{ "name"?: string }` | Updated project, with `publish_conditions` | 404. Omitted or empty `name` keeps the stored name. Status is not checked. |
| `DELETE` | `/projects/:id` | — | Empty 200 | 404. 400 "Published projects cannot be deleted". Draft and closed projects are deleted. |
| `POST` | `/projects/:id/publish` | — | Project with `status: "published"` and `publish_conditions: []` | 404. 400 "Only a draft project can be published". 400 `{ statusCode, message: "Publish conditions are not met", conditions: string[] }` |
| `POST` | `/projects/:id/unpublish` | — | Project with `status: "draft"` and recomputed `publish_conditions` | 404. 400 "Only a published project can be unpublished" |
| `POST` | `/projects/:id/close` | — | Project with `status: "closed"` and `publish_conditions: []` | 404. 400 "Project is already closed" |

Project object returned by the API:

| Field | Meaning |
| --- | --- |
| `project_id` | UUID |
| `name` | String, max 255 in validation |
| `org_id` | UUID of the caller's organisation |
| `status` | `draft`, `published`, or `closed`. The entity also allows `deleted`; no path writes it. |
| `publish_conditions` | Optional. Unmet condition names only. Present on get, update (`PATCH`), publish, unpublish, and close. Absent on list and create. |
| `created_at` | Timestamp |
| `updated_at` | Timestamp |

Create always sets `status` to `draft` and `org_id` from the caller. `created_by` is not set.

### Publish conditions, as implemented

Evaluated on `GET /projects/:id`, `PATCH /projects/:id`, unpublish, and publish. Unmet names are returned in this order:

| Condition | Met when |
| --- | --- |
| At least one table | At least one `tables` row for the project with `status = 'active'` |
| At least one column | The project's active `master_tables` row has a non-empty `columns` array |
| At least one user | At least one `project_users` row for the project with `role = 'project_user'` and `status = 'active'` |
| Valid formulas | An active master table exists, every `type = 'formula'` column has a non-blank `formula` and a `name`, and formula names do not reference each other in a cycle. Zero formula columns is valid. |
| Valid routing config | `columns` has exactly one entry with `type = 'routing'` |

A formula "references" another formula column when that name appears as a whole token (letters, digits, underscore). The relations are created by migration `1713000000003-CreateMasterAndAccess.ts`; there is no longer a fallback for a missing relation.

### Unpublish and close side effect

Both set `user_row_access.status = 'inactive'` for every row whose `master_row_id` belongs to the project's master table, then change the project status. Publish, unpublish, and close each run in one transaction that first locks the project row (`SELECT ... FOR UPDATE`), so concurrent lifecycle calls serialise and a failure changes nothing.

### Delete

Delete removes the project row. The migrations declare `ON DELETE CASCADE` from `tables.project_id` to `projects` and from `rows.table_id` to `tables`, so tables and rows are removed by the database. The service does not delete them itself.

## Acceptance criteria

- [x] Opening `/` lands on `/projects`.
- [x] With no projects, the admin sees the empty state and can open the create modal from it or from "+ New Project".
- [x] A non-empty name creates a `draft` project and opens its workspace.
- [x] An empty name in the modal does not create a project.
- [x] The list shows name, status, and created date, newest first, including closed projects.
- [x] Clicking a card opens that workspace and loads Tables.
- [x] Editing the workspace title persists the new name and shows it after reload.
- [x] Clearing the title and leaving the field keeps the previous name.
- [x] A draft project with unmet conditions shows a disabled Publish with one tooltip line per unmet condition.
- [x] A published project shows Unpublish. Choosing it returns the project to `draft`.
- [x] A closed project shows no lifecycle control and the Closed badge.
- [x] Publish of a non-draft, unpublish of a non-published, and close of a closed project return 400 and leave the row unchanged.
- [x] Users and Audit show "coming soon". Master Table behavior is [NQ-P3](../nq-p3-master-table/spec.md). Until that spec is built, the panel still shows "coming soon".
- [x] `DELETE /projects/:id` removes a draft or closed project and returns 400 for a `published` project.
- [x] A project id outside the caller's organisation returns 404 on get, update, delete, publish, unpublish, and close.
- [x] After a rename, Publish stays blocked while conditions are unmet (`PATCH` returns `publish_conditions`).
- [x] Keyboard focus on a blocked Publish opens the tooltip, and the button's description is the unmet conditions.
- [x] In `draft` or `published`, Close Project opens a confirm dialog. Confirm sets the status to `closed`. Cancel changes nothing.
- [x] A malformed project id returns 400, not 500.

Superseded: "Publish leaves `status` as `draft`" was the 2026-10-10 behavior. Phases 1 and 2 replaced it.

## Out of scope in this code

- Sign-in, roles, or more than one organisation
- Archiving, or re-opening a closed project
- Deleting a project from the screen
- Multiple admins, templates, or a user-facing project list
- Master table behavior inside the workspace is [SUPERSEDED BY NQ-P3](../nq-p3-master-table/spec.md). Users and audit behavior inside the workspace stay out of this spec.

## Gaps left open

- No screen writes `master_tables` or `project_users` yet, so on a fresh database the master-table and user conditions stay unmet and publish returns 400. Unpublish therefore needs seeded data to reach from the screen. Close is reachable from `draft`.
- The lifecycle failure banner shows only the server message, not the unmet conditions.
- The banner set by a failed rename is not cleared by a later successful rename; it clears on the next publish or unpublish attempt.
- The UI never calls delete.
- A closed project can still be renamed and deleted through the API. Its tables can still be edited.
- List and get are scoped by `org_id` only. Service comments say this should later go through project membership. That membership does not exist.
- A whitespace-only name is accepted by the API (the modal blocks it).

## Open Questions

1. **Deferred by the operator (2026-11-26), not open:** should a closed or published project be editable (rename, table changes) and deletable? The code's current behaviour stands until decided.
2. ~~Should publish, unpublish, and close be atomic with the `user_row_access` update?~~ **Built 2026-11-26 (TASK-011):** yes, one transaction each. Pending operator confirmation (tracker Q8).
3. ~~Should `PATCH` return `publish_conditions`, or should the header refetch after rename?~~ **Built 2026-11-26 (TASK-007):** `PATCH` returns them. `GET /projects` still does not.
