# Finish phases 1 and 2

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Issue:** [NQ-PLAN](https://app.notion.com/p/36a052c5da78814796c1cd0010999494)
> **Status:** Approved
> **Approved by:** Aviral Agrawal <Avi.aviral2001@gmail.com> — 2026-10-10T17:00:33Z
> **Related product source:** [Forma Features](https://app.notion.com/p/369052c5da7880d29f33da9ce7458b6d)

## Related specs

- [overview.md](../../overview.md)
- [architecture.md](../../architecture.md)
- [design-system.md](../../design-system.md)
- [projects](../projects/spec.md) — current create, list, rename, and the Publish button that does not change status
- [tables](../tables/spec.md) — current CSV upload, grid, modal rename, replace, and delete

## Summary

Phase 0 on the implementation plan is already done. This spec is only the open checkboxes in phase 1 (projects) and phase 2 (tables). Phases 3 through 9 stay unstarted until these two phases are in the product.

The admin can publish, unpublish, and close a project, and the workspace Publish control shows why publish is blocked. CSV upload and re-upload go through `multer` and `csv-parse`. Delete is rejected when a master table already references that table. The table tab renames in place.

## Classification

- Type: Feature
- Surface: UI / Full Stack
- Phase 3a (UX): Required
- Phase 3b (Services): Required

## Users & Roles

| Role | What they can do |
| --- | --- |
| Project admin | The person configuring a project today. Publishes, unpublishes, and closes that project. Uploads, re-uploads, renames, and deletes its reference tables. |

There is no sign-in screen in this phase. The server still treats each request as one fixed user in one organisation, as the projects spec describes. Project users, organisation admins, and the site admin are not part of this spec.

## Functional Requirements

### Phase 1 — project lifecycle

- **FR-NQPLAN-001** — The system sets a draft project's status to `published` when the project admin publishes it and every publish condition is met.
- **FR-NQPLAN-002** — The system rejects publish, leaves the status unchanged, and returns each unmet condition when any publish condition is unmet.
- **FR-NQPLAN-003** — The system sets a published project's status back to `draft` when the project admin unpublishes it, and removes every user's access to that project in the same request. Access removal is immediate.
- **FR-NQPLAN-004** — The system sets a project's status to `closed` when the project admin closes it, removes read and write access for every user, and excludes the project from the project-user list. Close does not delete the project. The admin list still shows it, with status `closed`.
- **FR-NQPLAN-005** — On a draft project, the workspace Publish control is disabled while any publish condition is unmet, and the tooltip names each unmet condition. The control is enabled when every condition is met.
- **FR-NQPLAN-006** — Publish is accepted only when all five conditions are met: at least one table, at least one column, at least one user, valid formulas, and valid routing config. The API and the tooltip use this same list. "At least one table" counts active reference tables. "At least one column", "Valid formulas", and "Valid routing config" read the project's active master table, as [NQ-P3](../nq-p3-master-table/spec.md) FR-NQP3-021 defines. "At least one user" is not built in NQ-P3, so that condition stays unmet. A condition that cannot be met yet is unmet.
- **FR-NQPLAN-007** — After publish, the same header control reads Unpublish and uses the destructive button style. Choosing it calls unpublish.

### Phase 2 — finish tables

- **FR-NQPLAN-008** — CSV upload and CSV re-upload accept the file through `multer` on the existing `file` field and parse it with `csv-parse`, including quoted fields. Column names come from the header. Each column is text or number. Re-upload replaces that table's rows and keeps the table name.
- **FR-NQPLAN-009** — The system rejects delete of a reference table when a `master_tables` row for that project references the table. When no master table references it, delete succeeds as the tables spec describes.
- **FR-NQPLAN-010** — The project admin renames a table by editing the tab label in place. Column rename stays the existing pencil action from the tables spec.
- **FR-NQPLAN-011** — Table names are unique among a project's active tables, and column names are unique within a table: trimmed, case-insensitive, enforced on upload and on table and column rename, 409 on conflict. Duplicate CSV headers are suffixed, not rejected. The exact rule is [tables](../tables/spec.md#name-uniqueness) FR-TBL-001 to FR-TBL-005. *Decided 2026-11-26, built 2026-11-26 (TASK-015).*

## Acceptance Criteria

- **AC-NQPLAN-001** — Given a draft project with at least one table, at least one column, at least one user, valid formulas, and valid routing config, when the project admin publishes it, then the status is `published`. Maps to FR-NQPLAN-001 and FR-NQPLAN-006.
- **AC-NQPLAN-002** — Given a draft project missing any of those five conditions, when the project admin publishes it, then the status stays `draft` and the response names each unmet condition. Maps to FR-NQPLAN-002 and FR-NQPLAN-006.
- **AC-NQPLAN-003** — Given a published project a user can open, when the project admin unpublishes it, then the status is `draft` and that user has no access. Maps to FR-NQPLAN-003.
- **AC-NQPLAN-004** — Given a project on a user's list, when the project admin closes it, then the user cannot read or write it, it is gone from that list, the project row still exists, and the admin list still shows it as `closed`. Maps to FR-NQPLAN-004.
- **AC-NQPLAN-005** — Given a draft project with an unmet publish condition, when the project admin views the workspace header, then Publish is disabled and the tooltip names each unmet condition. Given every condition met, then Publish is enabled. Maps to FR-NQPLAN-005 and FR-NQPLAN-006.
- **AC-NQPLAN-006** — Given a published project, when the project admin views the workspace header, then the control reads Unpublish. Choosing it sets the status to `draft`. Maps to FR-NQPLAN-007 and FR-NQPLAN-003.
- **AC-NQPLAN-007** — Given a CSV whose header cells are quoted and that contains a comma inside quotes, when the project admin uploads it, then `csv-parse` keeps that comma inside one column and the column type is text or number. Re-upload replaces the previous active rows and keeps the table name. Maps to FR-NQPLAN-008.
- **AC-NQPLAN-008** — Given a reference table that a `master_tables` row references, when the project admin deletes that table, then the table remains. Given no such reference, when they delete it, then the table leaves the tab list. Maps to FR-NQPLAN-009.
- **AC-NQPLAN-009** — Given a table tab, when the project admin edits the label and confirms, then the stored name changes. When they cancel, the previous name remains. Column rename from the header pencil still works. Maps to FR-NQPLAN-010.
- **AC-NQPLAN-010** — [tables](../tables/spec.md#name-uniqueness) AC-TBL-001 to AC-TBL-005 pass. Maps to FR-NQPLAN-011.

## Data Model

No new store in the FRs. The fix round adds migrations for four relations the code already reads (see below).

| Store | Change |
| --- | --- |
| `projects.status` | This phase writes `published`, returns a published project to `draft` on unpublish, and writes `closed` on close. |
| `tables`, `rows` | Unchanged shape. Upload parsing changes. Delete stays a soft delete. |
| `master_tables`, `master_rows`, `project_users`, `user_row_access` | Meant to exist from phase 0, but those migrations were missed. They are added as a fix under NQ-PLAN (tracker TASK-006, decided 2026-11-26). Migration `1713000000003-CreateMasterAndAccess.ts` creates them. This phase reads `master_tables` to decide whether a reference table may be deleted. Publish reads `master_tables` and `project_users` for its conditions. Unpublish and close write `user_row_access`. Writing the master table is [NQ-P3](../nq-p3-master-table/spec.md). |

`created_by` stays unset. The caller is still the fixed user.

## API Endpoints

Auth is unchanged: no session header. The server attaches the current user. A project id outside that user's organisation returns 404, as the projects spec already requires.

| Method | Path | Auth | Request | Response |
| --- | --- | --- | --- | --- |
| POST | `/projects/:id/publish` | Current user, project in their organisation | empty | Project with status `published`, or 400 naming each unmet condition |
| POST | `/projects/:id/unpublish` | Current user, project in their organisation | empty | Project with status `draft` |
| POST | `/projects/:id/close` | Current user, project in their organisation | empty | Project with status `closed` |
| POST | `/projects/:id/tables/upload` | Current user, project in their organisation | multipart field `file`, parsed by `multer` and `csv-parse` | Existing upload summary. 400 on malformed CSV. 409 on a table name conflict |
| POST | `/projects/:id/tables/:tableId/reupload` | Current user, project in their organisation | multipart field `file` | Existing detail shape, table name kept. 400 on malformed CSV |
| DELETE | `/projects/:id/tables/:tableId` | Current user, project in their organisation | empty | 400 when a master table references the table. Otherwise the existing soft delete |

Publish, unpublish, and close return 404 when the project is missing or belongs to another organisation. Unpublish on a project that is not `published`, and close on a project that is already `closed`, return 400 and leave the row unchanged. Publish on a project that is not `draft` returns 400. A malformed (non-UUID) project or table id returns 400. A table id that is not an active table of that project returns 404.

## UI / UX

1. Workspace header, draft. Publish is a secondary button and disabled while any of the five publish conditions is unmet. The tooltip names each unmet condition. Publish is a primary button and enabled when all five are met. Choosing it calls publish and the badge becomes `published`.
2. Workspace header, published. The same control reads Unpublish and uses the destructive style. Choosing it calls unpublish and the badge becomes `draft`.
3. Workspace header, closed. Publish and Unpublish are not shown. The badge reads `closed`.
4. Table tab. The tab label is edited in place, with the same Enter, blur, and Escape behavior as the workspace title. The tab menu no longer contains Rename.

5. Workspace header, draft or published. A secondary Close Project button sits left of the lifecycle control and opens a confirm dialog. Confirming calls close and the badge becomes `closed`. *Added in the 2026-11-26 fix round (TASK-010, DEV-004); see [projects ux](../projects/ux.md).*

Empty, loading, and error states stay the ones already in the design system.

## Business Rules

- Phase 0 has no open tasks. Do not reopen it.
- Finish phase 1, then the open phase 2 items. Do not start phase 3 in this spec.
- Delete of a draft project stays as the projects spec defines it. A `published` project still cannot be deleted. Close is not that delete.
- A `closed` project is not published and is not unpublished by this spec. Publishing it again is out of scope.
- The delete guard reads `master_tables` only. A table that the saved master table does not reference still deletes. NQ-P3 is what writes those references.

## Security Boundaries

- Publish, unpublish, close, upload, re-upload, rename, and delete apply only to a project in the caller's organisation.
- The master-table reference check does not return another organisation's configuration.
- This phase does not add a session, a magic link, or a second organisation.

## Implementation status

Reverse-engineered 2026-11-21 from the code after commit `dc0c69c`, and updated 2026-11-26 after the [tracker](../../../plans/features/remaining-mvp/tracker.md) fix round (TASK-006 to TASK-015). The FRs above are the approved intent; FR-NQPLAN-011 was added 2026-11-26. This section records what the code does against them. Tests were waived by the operator; no automated test covers any AC.

| FR | Status | What the code does, and any deviation |
| --- | --- | --- |
| FR-NQPLAN-001 | Built | `POST /projects/:id/publish` sets `published` when no condition is unmet. |
| FR-NQPLAN-002 | Built | 400 `{ message: "Publish conditions are not met", conditions }`. Non-draft returns 400 "Only a draft project can be published". |
| FR-NQPLAN-003 | Built | One transaction: locks the project row, sets `user_row_access.status = 'inactive'`, then sets `draft`. |
| FR-NQPLAN-004 | Built, partly | Close works from `draft` or `published`, in one transaction with the same access update as unpublish. The workspace has a Close Project button and confirm dialog. There is no project-user list to exclude the project from. `GET /projects` still lists it as `closed`. |
| FR-NQPLAN-005 | Built | Blocked Publish is a secondary button with `aria-disabled="true"`. It stays focusable, and `aria-describedby` points at the tooltip, which opens on hover or keyboard focus. `PATCH /projects/:id` returns `publish_conditions`, so the control stays blocked after a rename. |
| FR-NQPLAN-006 | Built | Five conditions, in the stated order, as [projects](../projects/spec.md) "Publish conditions, as implemented" lists. |
| FR-NQPLAN-007 | Built | Unpublish, destructive style. |
| FR-NQPLAN-008 | Built | `csv-parse` sync with `trim`, `skip_empty_lines`, `relax_column_count`, BOM removed. Malformed CSV returns 400 "Malformed CSV: {parser message}". |
| FR-NQPLAN-009 | Built | Server refuses with 400 "Cannot delete table that is referenced in master table". The delete modal stays open and shows that message inside it. |
| FR-NQPLAN-010 | Built | Click the selected tab's label (or Enter on it) to edit. Rename removed from the tab menu. A failed rename shows the server message in the banner. |
| FR-NQPLAN-011 | Built | As [tables](../tables/spec.md#name-uniqueness) FR-TBL-001 to FR-TBL-005. Enforced in application code only; there is no database unique index (with @os-architect). |

### Premise that did not hold in the repo (resolved)

**Resolved 2026-11-26:** the migrations for `master_tables`, `master_rows`, `project_users`, and `user_row_access` were missed in phase 0. TASK-006 added them in `1713000000003-CreateMasterAndAccess.ts`, and the code no longer treats a missing relation as empty. "At least one user" still stays unmet until something writes `project_users` (no screen does yet), so AC-NQPLAN-001, AC-NQPLAN-003, and AC-NQPLAN-006 still need seeded data to exercise.

### Open Questions

1. ~~Which feature owns the migrations for `master_tables`, `master_rows`, `project_users`, and `user_row_access`?~~ **Resolved 2026-11-26:** NQ-PLAN owns them as a phase 0 fix (TASK-006), not NQ-P3.
4. **Deferred by the operator (2026-11-26), not open:** what a closed or published project may still do (rename, edit tables, delete). The current behaviour in [projects](../projects/spec.md) and [tables](../tables/spec.md) stands until decided.
2. ~~Should the delete-refusal banner show the server message, as ux.md says?~~ **Built 2026-11-26 (TASK-009):** the server message shows inside the delete modal. Pending operator confirmation as part of tracker Q11.
3. ~~Should unpublish and close be one transaction with the access update?~~ **Built 2026-11-26 (TASK-011):** publish, unpublish, and close each run in one transaction with a row lock on the project. Pending operator confirmation (tracker Q8).

## Out of Scope

- Master table editing and formulas are [SUPERSEDED BY NQ-P3](../nq-p3-master-table/spec.md). Users, row assignment, magic-link sign-in, submit and routing, user table and form views, audit, comments, and sub-tables stay out of this spec. Those are phases 4 through 9.
- Building the master table, users, or routing in this spec. Publish may refuse while that configuration is missing. This spec does not add those screens.
- Replacing the column-rename pencil. That flow already exists.
- Email notifications, SSO, and file types other than CSV.
