# Master Table

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Issue:** [NQ-P3](https://app.notion.com/p/36a052c5da78814796c1cd0010999494)
> **Status:** In Review
> **Related product source:** [Forma Features](https://app.notion.com/p/369052c5da7880d29f33da9ce7458b6d)

## Related specs

- [overview.md](../../overview.md)
- [architecture.md](../../architecture.md)
- [design-system.md](../../design-system.md)
- [projects](../projects/spec.md) — workspace shell. The Master Table sidebar item leaves "coming soon" when this feature is built
- [tables](../tables/spec.md) — reference tables this configuration joins and maps
- [finish phases 1 and 2](../remaining-mvp/spec.md) — publish conditions. This feature is what makes valid formulas and valid routing config achievable

## Implementation status

**Not yet implemented.** As of 2026-11-21 (commit `dc0c69c`) no code exists for any FR in this spec. `apps/backend/src/master-table/` and `apps/backend/src/formula/` are empty. There is no `/projects/:id/master` or `/projects/:id/lookup` route, no frontend master-table API module, and the Master Table panel reads "Master Table section — coming soon". `master_tables` has no migration in the repo yet; NQ-PLAN TASK-006 adds it (decided 2026-11-26).

Already in the code and consistent with this spec: the publish check in `apps/backend/src/projects/publish-conditions.ts` reads `master_tables.columns` exactly as FR-NQP3-021 describes (one column, non-blank formula and name with no cycle, exactly one routing column), and the table delete guard reads `source_table_id`, `lookup_table_id`, `base_table_id`, and `join_table_id`. The publish check's cycle test matches formula-column names as whole tokens; it does not check unknown names or syntax.

## Summary

Phase 3 configures the master table for one project. The master table is configuration only. It defines columns, joins, and the single routing column. It does not store workflow records.

The project admin builds that configuration in the workspace Master Table section. Table view previews the columns. Configure view edits joins, columns, visibility, and editability. The formula engine evaluates formula columns when a row is resolved. It does not store results.

Phases 0 through 2 are already specified. This spec does not rebuild them.

## Classification

- Type: Feature
- Surface: UI / Full Stack
- Phase 3a (UX): Required
- Phase 3b (Services): Required

## Users & Roles

| Role | What they can do |
| --- | --- |
| Project admin | The person configuring a project today. Creates and updates that project's master table, joins, columns, formulas, and the single routing column. |

There is no sign-in screen. The server still treats each request as one fixed user in one organisation, as the projects spec describes. Project users do not open this screen. Organisation admins and the site admin are not part of this spec.

## Functional Requirements

### Configuration

- **FR-NQP3-001** — The system stores one active `master_tables` row per project. `POST /projects/:id/master` inserts that row when the project has none, and updates that row when it exists. The request replaces `columns` and `joins` as a whole.
- **FR-NQP3-002** — `GET /projects/:id/master` returns the active master table. When the project has none, the response is 200 with `master_id` null, `columns` empty, and `joins` empty.
- **FR-NQP3-003** — Each column has `type` `mapped`, `formula`, `user_input`, `lookup`, or `routing`. The server stores the fields in the Data Model for that type. A new column with no `column_id` receives a UUID. A `column_id` already stored on that master table is kept.
- **FR-NQP3-004** — The project admin adds a column, deletes a column, and reorders columns. Stored order is the order of the `columns` array.
- **FR-NQP3-005** — The project admin sets `is_visible` and `is_editable` on every column, and save stores those flags. The routing column is the exception on visibility: save stores `is_visible` false because that column is hidden.
- **FR-NQP3-006** — The project admin defines joins between reference tables in the same project. Each join stores `base_table_id`, `join_table_id`, `on.base_column_id`, and `on.join_column_id`. Save rejects a join whose table or column is not an active table or column in that project.
- **FR-NQP3-007** — Save accepts at most one column with `type` `routing`. That column is the routing column. Save does not transfer a row and does not read a user record.

### Formula engine

- **FR-NQP3-008** — A formula references another column by that column's `name`, not by a cell address. The resolver matches a maximal token of letters, digits, and underscores to exactly one column name. Save rejects a formula that references a name which is not a column on this master table, and rejects two columns with the same name.
- **FR-NQP3-009** — The engine resolves mapped values through the project's joins before it evaluates formulas, then evaluates formula columns in dependency order, so a formula reads another formula only after that formula has been evaluated.
- **FR-NQP3-010** — Save rejects a set of formulas that contains a circular reference and does not write. `POST /projects/:id/master/validate` reports that cycle and does not write.
- **FR-NQP3-011** — A formula that fails at read time returns 0 for that column and sets that column's error flag. The resolved row sets `blocks_submit` true when any formula column has that flag. This phase does not implement the submit API.
- **FR-NQP3-012** — The engine accepts arithmetic `+`, `-`, `*`, `/`, and parentheses; comparisons `>`, `<`, `>=`, `<=`, `=`, and `<>`; functions `IF`, `AND`, and `OR`; and string functions. `IF` takes a condition, a value when true, and a value when false. `AND` and `OR` take two or more conditions. The string functions named for this phase are `CONCAT`, `LEFT`, `RIGHT`, `LEN`, and `TRIM`. Save rejects a date function and an aggregate function.

### Read APIs

- **FR-NQP3-013** — `GET /projects/:id/master/rows/:rowId/resolve` returns one entry per column for that master row. Formula values are computed on that request and are not written back. A row that is not on this project's active master table returns 404.
- **FR-NQP3-014** — `GET /projects/:id/lookup` lists the distinct values of a lookup column's source column. When the request also sends `value`, the response fills mapped columns by the join rule in Business Rules. No matching anchor row fills those mapped values with null.

### Screen

- **FR-NQP3-015** — The Master Table section of the project workspace has a header toggle with Table and Configure. Table is selected when the section opens.
- **FR-NQP3-016** — Table view shows a spreadsheet preview: one column header per master column except the routing column, a type dot on each header, and no cell editing. Selecting a formula column shows its formula in the formula bar. Selecting any other column hides the formula bar.
- **FR-NQP3-017** — Configure view shows the joins section and the column builder. The builder lists every column, including the routing column, with visibility and editability toggles. The visibility toggle is disabled for the routing column. Every other visibility toggle and every editability toggle stays enabled.
- **FR-NQP3-018** — Add column opens a modal that can create each of the five types. Confirming the modal adds the column to the configuration shown on screen. Save is the action that calls `POST /projects/:id/master`.
- **FR-NQP3-019** — The project admin drags a column in the column builder to a new position. The new order is included in the next Save.
- **FR-NQP3-020** — The frontend calls the master-table endpoints through one API module. The Master Table screen uses that module.

### Publish

- **FR-NQP3-021** — After a successful save, the existing publish check reads this master table. "At least one column" is met when `columns` has at least one entry. "Valid formulas" is met when every formula column has a non-empty formula and a name, and the formula names have no circular reference. "Valid routing config" is met when `columns` contains exactly one routing column. "At least one user" stays unmet. "At least one table" still counts active reference tables.

## Acceptance Criteria

- **AC-NQP3-001** — Given a project in the caller's organisation with no master table, when the project admin saves columns and joins, then one active `master_tables` row exists and a second save updates that same row. Maps to FR-NQP3-001.
- **AC-NQP3-002** — Given a project with no master table, when the client requests `GET /projects/:id/master`, then the status is 200, `master_id` is null, and `columns` and `joins` are empty. Given a saved master table, then the response returns that `master_id`, `columns`, and `joins`. Maps to FR-NQP3-002.
- **AC-NQP3-003** — Given a save that adds one column of each type without a `column_id`, when the save succeeds, then each stored column has a UUID and the fields listed for that type in the Data Model. A later save that sends those ids keeps them. Maps to FR-NQP3-003.
- **AC-NQP3-004** — Given three stored columns, when the project admin deletes the second and saves, then the stored array has the other two in their previous relative order. Maps to FR-NQP3-004.
- **AC-NQP3-005** — Given a mapped column and a formula column each marked editable and visible, when the project admin saves, then those flags are stored as sent. Given a routing column marked visible and editable, when the project admin saves, then `is_visible` is false and `is_editable` is stored as sent. Maps to FR-NQP3-005.
- **AC-NQP3-006** — Given two active reference tables in the project, when the project admin saves a join on columns that belong to those tables, then the join is stored. Given a join whose table is not in the project, when they save, then the row is unchanged and the response is 400. Maps to FR-NQP3-006.
- **AC-NQP3-007** — Given a configuration with two routing columns, when the project admin saves, then the row is unchanged and the response is 400 `A master table has one routing column`. Given one routing column, then save succeeds and no user record is read. Maps to FR-NQP3-007.
- **AC-NQP3-008** — Given columns named `base_mid` and `NHE`, when a formula is `base_mid + (NHE * 25)`, then save stores that formula. Given a formula `A1 + 1`, or two columns with the same name, then save returns 400 and does not write. Maps to FR-NQP3-008.
- **AC-NQP3-009** — Given formula `total` = `part + 1` and formula `part` = `base_mid * 2`, when a row is resolved, then `part` is evaluated before `total`. Maps to FR-NQP3-009.
- **AC-NQP3-010** — Given `a` = `b + 1` and `b` = `a + 1`, when the project admin saves or calls validate, then nothing is written. Validate returns `valid` false and includes `Circular formula reference`. Maps to FR-NQP3-010.
- **AC-NQP3-011** — Given a stored formula that divides by zero at read time, when the row is resolved, then that column's value is 0, its `error` flag is true, and `blocks_submit` is true. The `master_tables` row is unchanged. Maps to FR-NQP3-011.
- **AC-NQP3-012** — Given a formula that calls `TODAY` or `SUM`, when the project admin saves, then the response is 400 `Invalid formula` and the row is unchanged. Given `IF`, `AND`, `OR`, `CONCAT`, `LEFT`, `RIGHT`, `LEN`, and `TRIM` used with the argument counts in FR-NQP3-012, then save accepts the formula. Maps to FR-NQP3-012.
- **AC-NQP3-013** — Given a master row on this project's master table, when the client calls resolve, then the response has one entry per column and formula values are computed. Given a `rowId` from another project, then the response is 404. Maps to FR-NQP3-013.
- **AC-NQP3-014** — Given a lookup column pointed at a reference column with values `A` and `A` and `B`, when the client calls lookup without `value`, then `values` is `A` and `B`. When the client calls lookup with `value` `A`, then each mapped column is filled by the join rule. When `value` matches nothing, those mapped values are null. Maps to FR-NQP3-014.
- **AC-NQP3-015** — Given the project admin opens Master Table, when the section renders, then Table is selected. Choosing Configure shows Configure view. Choosing Table shows Table view. Maps to FR-NQP3-015.
- **AC-NQP3-016** — Given a saved master table with a formula column and a routing column, when the project admin views Table view, then the routing column is absent, every other header shows a type dot, and cells are not editable. Selecting the formula column shows its formula in the formula bar. Maps to FR-NQP3-016.
- **AC-NQP3-017** — Given Configure view, when the project admin looks at the column builder, then the routing column is listed, its visibility toggle is disabled, and its editability toggle is enabled. A mapped column's visibility and editability toggles are enabled. The joins section lists the stored joins. Maps to FR-NQP3-017.
- **AC-NQP3-018** — Given the add-column modal, when the project admin confirms one column of each of the five types and then chooses Save, then `POST /projects/:id/master` receives all five. Dismissing the modal adds nothing. Maps to FR-NQP3-018.
- **AC-NQP3-019** — Given three columns in the builder, when the project admin drags the third ahead of the first and saves, then the stored array starts with that column. Maps to FR-NQP3-019.
- **AC-NQP3-020** — Given the Master Table screen loads, saves, validates, resolves, or looks up, when the request is sent, then it goes through the master-table API module. Maps to FR-NQP3-020.
- **AC-NQP3-021** — Given a draft project whose master table has one column, one non-circular formula, and one routing column, and whose reference tables and users are otherwise unchanged, when publish is evaluated, then "At least one column", "Valid formulas", and "Valid routing config" are not in the unmet list, and "At least one user" is. Maps to FR-NQP3-021.

## Data Model

This phase reads and writes `master_tables`. It does not insert master rows.

> **Premise correction (reverse-engineering, 2026-11-21).** This section previously said "No new table. Phase 0 already created `master_tables`" and that `master_rows` stays as phase 0 created it. That is not true of the repository. No migration creates `master_tables` or `master_rows` (nor `project_users` or `user_row_access`). The code reads them with raw SQL and treats a missing relation as empty. [architecture.md](../../architecture.md) ADR-005 says a feature that reads a new relation must add its migration. **Resolved 2026-11-26:** the migrations were missed in phase 0 and are added as a fix under NQ-PLAN ([remaining-mvp](../remaining-mvp/spec.md) tracker TASK-006). Once that fix lands, this section's original premise holds: NQ-P3 adds no table. The column rules in the table below are unchanged.

| Column | Rule |
| --- | --- |
| `master_id` | UUID, generated on insert |
| `project_id` | The project in the URL. One active row per project |
| `columns` | JSON array. Empty array on first insert before the admin adds columns |
| `joins` | JSON array. Empty array when the admin defines no joins |
| `status` | `active` on the row this phase writes |
| `created_at`, `updated_at` | Set on insert. `updated_at` changes on every successful save |

`columns` item, common fields: `column_id`, `name`, `type`, `is_visible`, `is_editable`.

| Type | Extra stored fields |
| --- | --- |
| `mapped` | `source_table_id`, `source_column_id` |
| `formula` | `formula`. The formula text is the definition. The computed number or string is not stored |
| `user_input` | `input_type` of `text`, `number`, or `dropdown` |
| `lookup` | `lookup_table_id`, `lookup_column_id`, `input_type` `dropdown` |
| `routing` | `is_routing_column` true, `is_visible` false. `is_editable` is stored as sent. `routing_source` (`row_column` or `user_data_column`) and `routing_source_column` are stored when the client sends them. Save does not require them |

`joins` item: `base_table_id`, `join_table_id`, `on.base_column_id`, `on.join_column_id`.

A user-input dropdown does not store an option list. The sources do not define that field.

## API Endpoints

Auth is unchanged: no session header. The server attaches the current user. A project id outside that user's organisation returns 404 `Project not found`.

| Method | Path | Auth | Request | Response |
| --- | --- | --- | --- | --- |
| POST | `/projects/:id/master` | Current user, project in their organisation | `{ columns, joins }` | The saved master table. 400 with `{ errors: string[] }` and no write when validation fails |
| GET | `/projects/:id/master` | Current user, project in their organisation | empty | Master table, or 200 `{ master_id: null, project_id, columns: [], joins: [], status: null }` |
| POST | `/projects/:id/master/validate` | Current user, project in their organisation | `{ columns, joins }` | `{ valid: boolean, errors: string[] }`. No write |
| GET | `/projects/:id/master/rows/:rowId/resolve` | Current user, project in their organisation | empty | `{ blocks_submit: boolean, columns: [{ column_id, name, type, value, error }] }`. 404 when the row is not on this project's active master table |
| GET | `/projects/:id/lookup` | Current user, project in their organisation | Query `column_id` required. Query `value` optional | `{ values: string[], mapped: { [column_id]: value or null } }`. `mapped` is present only when `value` is sent. 400 when `column_id` is not a lookup column on this master table |

Save and validate use these `errors` strings, and no others:

| Condition | Error |
| --- | --- |
| Missing or blank column name | `Column name is required` |
| Two columns share a name | `Duplicate column name` |
| More than one routing column | `A master table has one routing column` |
| Formula references a missing column name, or a token that is a cell address | `Unknown column reference` |
| Formula uses a date function, an aggregate function, or syntax outside FR-NQP3-012 | `Invalid formula` |
| Formula columns form a cycle | `Circular formula reference` |
| Formula column has a blank formula | `Formula is required` |
| Mapped or lookup source table or column is not in the project | `Column source is not in this project` |
| Join table or join column is not in the project | `Join is not in this project` |
| `type` is outside the five types, or `input_type` is outside `text`, `number`, and `dropdown` | `Invalid column type` |

A blank formula and a cycle are both "Valid formulas" failures for publish. Publish still returns the condition name `Valid formulas`, not these save errors. Publish's unmet names stay the five strings in FR-NQPLAN-006.

Resolve sets `value` to the number 0 and `error` true for a formula that divides by zero or otherwise fails while evaluating. Other columns on that row still resolve. `blocks_submit` is true when any formula entry has `error` true. A clean resolve sets every formula `error` false and `blocks_submit` false.

Mapped `value` on resolve uses the join rule. It is null when no lookup value is available on the master row's `input_data`. This phase does not write `input_data`.

## UI / UX

The screen replaces the Master Table sidebar panel. Users and Audit stay on "coming soon".

1. Header toggle. Two choices, Table and Configure. Table is selected on entry.
2. Table view. Column headers for every stored column except routing. Each header has a type dot. The grid body is empty when the project has no master rows. Cells are not editable. The formula bar sits above the grid and is visible only while a formula column is selected. It shows that column's formula and the admin can edit the text there. The edit is stored on Save.
3. Configure view. Joins section: each stored join, an add action, and a remove action on each join. Column builder: one row per column, including routing, with name, type, visibility toggle, editability toggle, and delete. Dragging a row reorders it. Add column opens the modal.
4. Add column modal. The admin picks one of the five types and enters that type's fields from the Data Model. Confirm adds the column to the on-screen configuration. Cancel adds nothing. Save, separate from the modal, sends `POST /projects/:id/master`.
5. Validate runs when the admin chooses Save. When validate returns `valid` false, the screen shows each error and does not send POST. The server still enforces the same rules.

Empty, loading, and error states use the design system. The empty configuration uses the empty-state pattern and offers Add column. Layout, dot colours, and the exact empty-state sentence are for the UX spec.

## Business Rules

- The master table configures the project. Reference CSV rows stay in `tables` and `rows`. Formula results are not stored.
- Lookup resolution starts at one anchor row: the active reference row in the lookup column's table whose lookup cell equals the selected value. The earliest `created_at` wins when more than one row matches. A mapped column whose `source_table_id` is that table reads `source_column_id` from the anchor row. Each join whose `base_table_id` is a table already reached matches the joined row whose `join_column_id` equals the reached row's `base_column_id`. A mapped column whose `source_table_id` is that joined table reads its source column from the matched row. A mapped column whose table is never reached is null. Resolve uses the same rule when `input_data` holds a value for a lookup column.
- Column names that contain a space or a character outside letters, digits, and underscores can be stored. A formula cannot reference them, because the resolver only matches the identifier token in FR-NQP3-008. Every formula example in the product sources uses that token shape.
- A user-input column with `input_type` `dropdown` is saved without an option list.
- `routing_source` is configuration for a later phase. This phase stores it and does not resolve a next user.
- Delete of a reference table stays blocked when this master table's columns or joins reference it, as FR-NQPLAN-009 already requires.
- Publish, unpublish, and close stay the remaining-mvp spec. This spec only changes which of the five conditions a saved master table can satisfy.

## Security Boundaries

- Every endpoint in this spec applies only to a project in the caller's organisation. Another organisation's project id returns 404 and no columns, joins, or row values.
- Resolve returns 404 for a master row that is not on this project's active master table.
- Lookup reads reference rows only from tables in that project.
- The formula engine evaluates only the operations in FR-NQP3-012 against values already loaded for that request. It does not take a formula that calls the network, the filesystem, or an arbitrary database statement.
- This phase does not add a session, a magic link, or a second organisation.

## Out of Scope

- Users CSV, row assignment, magic-link auth, submit, send-back, approve, reject, the user table view, the user form view, audit log, comments, and sub-tables. Those are phases 4 through 9.
- Date functions, file columns, conditional visibility, column grouping, aggregate functions, and workflow formula routing. Those are Future Scope on the implementation plan.
- `NOT`. The features page lists `IF`, `AND`, and `OR`. Save treats `NOT` as syntax outside FR-NQP3-012.
- A stored list of choices on a user-input dropdown. No source defines that field.
- Creating, editing, or deleting `master_rows`. Resolve only reads a row that already exists.
- Executing row transfer from the routing column.
- A project Close button.
- Changing publish, unpublish, or close, other than the three conditions FR-NQP3-021 names.

## Open Questions

1. ~~**Migrations.**~~ **Resolved 2026-11-26:** a phase 0 fix under NQ-PLAN (TASK-006) adds `master_tables`, `master_rows`, `project_users`, and `user_row_access`. NQ-P3 adds no migration.
2. **Re-upload and column ids.** Re-uploading a reference table gives every column a new `column_id` ([tables](../tables/spec.md)). A mapped, lookup, or join entry that stores `source_column_id`, `lookup_column_id`, or `on.*_column_id` would then point at a column that no longer exists. Should save-time validation, re-upload, or resolve handle this?
3. **Publish vs save validation.** The existing publish check treats formulas as valid without checking unknown names or syntax. FR-NQP3-021 matches that. Should publish also reuse the save validator, or is save-time validation enough?
