# Forma — overview

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Status:** In Review
> **Previously approved by:** Aviral Agrawal <Avi.aviral2001@gmail.com> — 2026-10-10T11:49:36Z
> **Reverse-engineered again:** 2026-11-21, from the code after commit `dc0c69c` ("phase 1 and 2 completion"). Needs operator re-approval.

This spec describes what the repository implements today. `docs/` describes a larger product (master table, users, formulas, routing). Those documents are intent. They are not behavior unless this file or a feature spec says the code does it.

## What exists

Forma lets an admin create a project, load reference CSVs into it, and move the project through draft, published, and closed.

The admin lands on a project list, creates a project (always a draft), and enters a workspace. The workspace has four sections. Only **Tables** works. There, the admin uploads one or more CSV files. Each file becomes a table: columns come from the header, cell values are stored by column, and the data is shown in a read-only grid. The admin renames a table from its tab label, renames a column from its header, replaces the CSV, or deletes the table.

The workspace header has a Publish control. It is disabled, with a tooltip listing the unmet publish conditions, until five conditions are met. Three of those conditions read a master table, and one reads project users. Neither has a screen or a migration in this repository, so on a database built only from the repo's migrations, publish is always refused. The missing migrations are being added as a fix under NQ-PLAN (decided 2026-11-26). See [projects](features/projects/spec.md).

Sign-in is not built. Requests are treated as one organisation.

## Who it is for

The admin who configures a project. There is no end-user experience yet, and the code does not distinguish multiple people.

## Core loop that runs

1. Admin opens `/projects`.
2. Admin creates a project with a name.
3. Admin lands in that project's workspace, on Tables.
4. Admin uploads a `.csv` file.
5. Admin reads the grid, and may rename, replace, or delete the table.
6. Admin hovers Publish to see which publish conditions are unmet.

## Built features

| Feature | Spec | What the code does |
| --- | --- | --- |
| Projects | [spec.md](features/projects/spec.md) | List, create, open, rename. Publish and unpublish from the header. Close and delete on the API only. |
| Tables | [spec.md](features/tables/spec.md) | Upload (csv-parse), list, view, rename table in place, rename column, re-upload, soft-delete with a master-table reference guard. |
| Finish phases 1 and 2 | [spec.md](features/remaining-mvp/spec.md) | The phase 1 and phase 2 requirements. Built, with the deviations listed in that spec's Implementation status. |

## Specified, not built

| Feature | Spec | State |
| --- | --- | --- |
| Master Table (NQ-P3) | [spec.md](features/nq-p3-master-table/spec.md) | In Review. No code exists. |

## Present in the UI or tree, not built

These names appear in the workspace sidebar or as empty backend directories. They have no behavior.

| Name | Evidence |
| --- | --- |
| Master Table | Workspace panel text: "Master Table section — coming soon". `apps/backend/src/master-table/` is empty. The behavior to build is [NQ-P3](features/nq-p3-master-table/spec.md). |
| Users | Workspace panel text: "Users section — coming soon". `apps/backend/src/users/` is empty. |
| Audit | Workspace panel text: "Audit section — coming soon". |
| Formula | `apps/backend/src/formula/` is empty. |
| Workflow | `apps/backend/src/workflow/` is empty. |
| Authentication | No sign-in. A middleware attaches one fixed user and organisation to every request. |

## Routes

| Path | Screen |
| --- | --- |
| `/` | Redirects to `/projects` |
| `/projects` | Project list |
| `/projects/:id` | Project workspace. Tables is the only live section. |

## Data the code stores

| Store | Created by a repo migration | What it holds |
| --- | --- | --- |
| `projects` | Yes | `project_id`, `name`, `org_id`, `status` (default `draft`; code writes `draft`, `published`, `closed`), nullable `created_by`, timestamps |
| `tables` | Yes | `table_id`, `project_id`, `name`, `columns` (JSON), `status` (default `active`), timestamps |
| `rows` | Yes | `row_id`, `table_id`, `data` (JSON map of column id → value), nullable `created_by`, `status` (default `active`), timestamps |
| `master_tables` | **No** | Read only: publish conditions and the table delete guard read `columns` and `joins` of the `status = 'active'` row for the project. |
| `project_users` | **No** | Read only: publish counts rows with `role = 'project_user'` and `status = 'active'`. |
| `master_rows`, `user_row_access` | **No** | Unpublish and close set `user_row_access.status = 'inactive'` for the project's master rows. |

When one of the last four relations does not exist, the server logs an error and treats it as empty (no master table, zero users, nothing to inactivate). It does not return 500.

## Observed gaps

These are contradictions in the current code. This spec does not choose a resolution, except where an operator decision is noted.

Operator decisions 2026-11-26: table and column names become unique ([tables](features/tables/spec.md#name-uniqueness), being built). What a closed or published project may do (rename, edit tables, delete) is **deferred**, not open.

1. **Phase 0 tables are not in the repo.** The coding plan and the NQ-P3 spec say `master_tables`, `project_users`, `master_rows`, and `user_row_access` were created in phase 0. No migration in `apps/backend/src/migrations/` creates them. On a fresh database, publish can never succeed. **Resolved 2026-11-26:** they were missed in phase 0 and are added as a fix under [NQ-PLAN](features/remaining-mvp/spec.md) (tracker TASK-006). Once it lands, the NQ-P3 premise holds.
2. **Shared `Project` type vs API.** `@forma/shared` `Project` requires `owner_id`. The API returns `org_id` and never returns `owner_id`. The screens only read `project_id`, `name`, `status`, `publish_conditions`, and `created_at`.
3. **Close and project delete have no screen.** `POST /projects/:id/close` and `DELETE /projects/:id` exist. No control calls them. The client has no close method; its delete method is unused.
4. **Publish control after rename.** Only `GET /projects/:id` returns `publish_conditions`. Renaming the project replaces the header state with the PATCH response, which has no `publish_conditions`, so Publish becomes enabled until the page reloads. Clicking it then returns 400.
5. **Tables are not scoped to the project in the URL.** Get, rename, column rename, delete, and re-upload load a table by `tableId` only. Upload does not check that the project exists or its status.
6. **List row count.** The list response omits `row_count`. Upload returns it.
7. **Number parsing is lenient.** Type inference and storage use `parseFloat`, so `"1,000"` is stored as `1` and `"12abc"` as `12`.
8. **No ownership check.** Project and table access checks are TODOs. Every request is scoped to the single organisation the middleware attaches. A constant `PLACEHOLDER_org_id` in both controllers is unused.
9. **Older docs over-claim the build.** `docs/functions.md`, `docs/database.md`, and `docs/ui.md` specify master table, users, routing, formulas, and permissions. None of that is implemented. `README.md` says draft projects can be deleted from the product; the API can, the screen cannot.
10. **No automated tests.** The backend and frontend have test runners configured and no test files. The operator waived tests for phases 1 and 2.
