# Feature: Tables

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Status:** In Review
> **Previously approved by:** Aviral Agrawal <Avi.aviral2001@gmail.com> — 2026-10-10T11:49:36Z
> **Reverse-engineered again:** 2026-11-21, after phases 1 and 2 were built. Needs operator re-approval.

Depends on [projects](../projects/spec.md). A table cannot be created except by uploading a CSV into a project. The phase 2 requirements this build implements are [finish phases 1 and 2](../remaining-mvp/spec.md) FR-NQPLAN-008 through FR-NQPLAN-010.

## What the code does

Tables are reference data inside a project. The admin uploads a CSV. The file name becomes the table name. The header row becomes columns. Each later row is stored as a JSON object keyed by column id. The admin views the rows in a read-only grid, renames the table from its tab label, renames a column, replaces the file, or deletes the table. Delete is refused when the project's master table references the table.

Cells are not editable. The grid sorts, filters, and pages in the browser.

## Who

The admin working inside a project. Handlers do not check that this user owns the project, that the project exists, or that the table belongs to the `:projectId` in the URL. Project status is not checked; a published or closed project's tables can be changed. Whether that should stay is deferred by the operator (Open Question 4).

## Screen

Tables render inside the project workspace (`/projects/:id`), in the Tables section. The component can also load a project from a `:projectId` route param and show its own header and breadcrumbs, but `App` does not register a `/projects/:id/tables` route, so that mode is unreachable. Upload is the "+" on the tab strip, or the empty-state button.

### Loading and empty

- While loading: "Loading tables...".
- Empty: "No tables yet", "Upload your first CSV file to get started with reference data.", and "Upload CSV".

### With tables

- One tab per table, in the API order (newest `created_at` first among `status = 'active'`).
- When no tab is selected, the first tab is selected automatically. After an upload the new tab is added first, but the current selection does not move to it.
- **Rename in place.** Clicking the label of the already-selected tab, or pressing Enter on it, turns the label into a text field with the current name. Enter or blur saves. Escape cancels and keeps the stored name. A blank trimmed name, or an unchanged name, does not call the API. The name is trimmed before it is sent. On failure the banner reads "Failed to rename table" and the label shows the stored name.
- Each tab has a ⋮ menu with Reupload and Delete. Rename is no longer in the menu. Clicking anywhere closes the menu.
- "+" opens the upload modal for a new file.
- The selected table is an AG Grid (Alpine theme). Columns are the table's columns; the grid field is the column name. Columns are sortable, filterable, and resizable. Pagination is 50 rows per page, with page-size options 20, 50, and 100 configured.
- Each column header shows the name and a pencil button that opens rename-column.
- A header block with Rename Table, Reupload CSV, and Delete Table is in the component and commented out.
- Fetch failures set a banner: "Failed to load tables", "Failed to load table details", "Failed to upload table", "Failed to rename table", "Failed to rename column", "Failed to delete table", or "Failed to reupload table". The banner never shows the server's message. It clears only on the next successful table list load.

### Modals

- **Upload.** Title "Upload CSV Table". File picker limited to `.csv`. Choosing a file whose name does not end in `.csv` shows "Only CSV files are supported". Upload is disabled until a file is chosen. While the request runs it reads "Uploading...". The same modal is used for re-upload; the tab menu's Reupload decides which API is called. On failure the modal stays open.
- **Rename column.** Current name, new name required (trimmed non-empty) before confirm.
- **Delete.** "Are you sure you want to delete the table "{name}"?" and "This action cannot be undone." The modal supports a "referenced by master table" message and a disabled Delete, but the page always passes `isReferenced={false}`. When the server refuses because of a reference, the banner reads "Failed to delete table", the modal stays open, and the tab stays.
- `RenameTableModal` still exists in the code and is no longer used.

## API

Prefix: `/projects/:projectId/tables`. Multipart field name for files: `file` (multer through Nest `FileInterceptor`). No file size limit is set.

| Method | Path | Success | Failure the code raises |
| --- | --- | --- | --- |
| `POST` | `/upload` | `{ table_id, name, column_count, row_count, created_at }` | 400 "No file uploaded". 400 "Only CSV files are supported" when the filename does not end in `.csv` (case-insensitive). 400 "CSV file is empty". 400 "CSV must have at least one row of data". A `projectId` that is not an existing project fails with 500. |
| `GET` | `/` | Array of `{ table_id, name, column_count, created_at }`. `row_count` is omitted. | — |
| `GET` | `/:tableId` | `{ table_id, name, columns, rows }` | 404 "Table not found" |
| `PATCH` | `/:tableId` | `{ table_id, name, column_count, created_at }` after rename | 404. Body `{ "new_name": string }` length 1–255, else 400. |
| `PATCH` | `/:tableId/columns/:columnId` | Detail shape after the column rename | 404 "Table not found" or "Column not found". Body `{ "new_name": string }` length 1–255. |
| `DELETE` | `/:tableId` | Empty 200 | 404. 400 "Cannot delete table that is referenced in master table". |
| `POST` | `/:tableId/reupload` | Detail shape | 404. Same file checks as upload. |

`columns` items: `{ column_id, name, data_type }` where `data_type` is `text` or `number`.

`rows` items: `{ row_id, table_id, data, created_by, status, created_at, updated_at }`. `data` maps `column_id` to a number or a string. Only `row_id` and `data` are read by the screen. Rows are returned in no defined order.

A malformed `tableId` (not a UUID) fails with 500.

### Upload rules, as implemented

- Parsing is `csv-parse` (sync) with `skip_empty_lines`, `trim`, and `relax_column_count`. A leading UTF-8 BOM is removed. Quoted fields keep their commas and newlines. The file is read as UTF-8.
- A CSV that `csv-parse` cannot parse (for example an unclosed quote) fails with 500, not 400.
- Table name is the filename with a trailing `.csv` removed (case-insensitive). If that is empty, the name is `Untitled Table`. Table names do not need to be unique. **Superseded by [Name uniqueness](#name-uniqueness) (decided 2026-11-26, being built).**
- A blank header becomes `Column {index+1}` (1-based).
- If a column name is already used, the next copy is `{name}_1`, then `{name}_2`, and so on. Matching is case-sensitive. **Superseded by FR-TBL-003 (decided 2026-11-26, being built).**
- Type is `number` when every non-empty value among the first 100 data rows parses with `parseFloat` as a finite number. Otherwise `text`. If every sampled cell is empty, the column is `number`.
- Stored numbers are `parseFloat` of the cell. `parseFloat` reads a leading number and ignores the rest, so `1,000` is stored as `1` and `12abc` as `12`. Empty cells are stored as `""`, including in number columns and when a row is shorter than the header. Cells past the header width are dropped.
- Rows are inserted one at a time, outside a transaction. A failure part-way leaves a partial table.
- New tables and rows are saved with status `active`.

### Re-upload rules, as implemented

- The table name is kept.
- Columns are generated again, with new `column_id`s. Old column ids are not preserved, even when a master table references them. Re-upload does not check master-table references.
- Existing rows are marked `status: 'deleted'`. New rows are inserted. Not in a transaction.
- The detail response is the active rows only.

### Delete rules, as implemented

- The table's project is read from the table row. The guard reads the active `master_tables` row(s) for that project and refuses delete when any column's `source_table_id` or `lookup_table_id`, or any join's `base_table_id` or `join_table_id`, equals the table id.
- If `master_tables` does not exist in the database, the guard returns false and logs an error.
- Otherwise the table row is not removed. `status` is set to `deleted`. Its rows are marked `deleted` the same way.
- Lists and detail queries only return `status: 'active'`.

### Rename rules, as implemented

- Table and column names are not trimmed by the server and are not checked for uniqueness. Renaming a column to another column's name makes two grid columns share one field, so both show the same values. **Superseded by [Name uniqueness](#name-uniqueness) (decided 2026-11-26, being built).**

## Name uniqueness

> **Decided 2026-11-26, being built** (operator decision; [remaining-mvp tracker](../../../plans/features/remaining-mvp/tracker.md) TASK-015). Until TASK-015 lands, the "as implemented" rules above describe the code.

Normalised name: the name with leading and trailing whitespace removed. Two names match when their normalised forms are equal ignoring case (`Sales`, ` sales `, and `SALES` match). Only `status = 'active'` tables count; a deleted table's name is free. The server stores the normalised (trimmed) name, keeping the caller's case.

- **FR-TBL-001** — A table name is unique among the active tables of its project. Upload rejects a file whose derived table name matches an active table in that project, and creates nothing. Table rename rejects a new name that matches another active table in the project. Renaming a table to its own name in a different case is allowed. Re-upload keeps the name and is not checked.
- **FR-TBL-002** — A column name is unique within its table. Column rename rejects a new name that matches another column of the same table. Renaming a column to its own name in a different case is allowed.
- **FR-TBL-003** — CSV upload and re-upload never reject a file for duplicate headers. Headers are trimmed (already done by `csv-parse`). A blank header becomes `Column {n}`. When a header matches an earlier column of the same file, it becomes `{name}_1`, then `{name}_2`, and so on, using the first suffix that matches no column name already assigned in that file. Matching uses the rule above, so it is case-insensitive.
- **FR-TBL-004** — The server trims `new_name` on table and column rename before validation. A name that is blank after trimming returns 400. Length stays 1–255 after trimming.
- **FR-TBL-005** — A name conflict returns **409 Conflict** and changes nothing. Messages: `A table named "{name}" already exists in this project` and `A column named "{name}" already exists in this table`, where `{name}` is the normalised name sent. The upload and rename UI shows this message.

- **AC-TBL-001** — Given an active table `Sales` in a project, when the admin uploads `sales.csv` or ` SALES .csv` into it, then the response is 409 with `A table named "{derived name}" already exists in this project` and no table is added. Given `Sales` was deleted, the upload succeeds. Maps to FR-TBL-001 and FR-TBL-005.
- **AC-TBL-002** — Given tables `Sales` and `Costs`, when the admin renames `Costs` to ` sales`, then the response is 409 and the name stays `Costs`. When they rename `Sales` to `SALES`, the stored name is `SALES`. Maps to FR-TBL-001, FR-TBL-004, FR-TBL-005.
- **AC-TBL-003** — Given a table with columns `Region` and `Total`, when the admin renames `Total` to `region`, then the response is 409 with `A column named "region" already exists in this table` and both names are unchanged. Maps to FR-TBL-002 and FR-TBL-005.
- **AC-TBL-004** — Given a CSV with headers `Name, name, NAME`, when it is uploaded or re-uploaded, then it succeeds and the columns are `Name`, `name_1`, `NAME_2`. Maps to FR-TBL-003.
- **AC-TBL-005** — Given a rename with `new_name` of only spaces, then the response is 400 and nothing changes. Given `  Q3  `, the stored name is `Q3`. Maps to FR-TBL-004.

## Acceptance criteria

- [x] With no tables, the workspace Tables section shows the empty state and an upload action.
- [x] Uploading a `.csv` with a header and at least one data row adds a tab named from the file. When it is the first table, the grid shows its data.
- [x] A non-`.csv` filename is rejected with "Only CSV files are supported" in the modal and on the server.
- [x] A CSV with only a header, or an empty file, is rejected and does not add a tab.
- [x] A quoted cell containing a comma stays in one column.
- [x] Duplicate header names are stored with `_1`, `_2`, … suffixes. A blank header is stored as `Column {n}`.
- [x] A column whose first 100 non-empty cells all parse as finite numbers is stored as `number`; other columns are `text`.
- [x] The grid shows one column per stored column and does not offer cell editing.
- [x] Editing the selected tab's label and pressing Enter or leaving the field changes the tab label and the stored name. Escape keeps the stored name.
- [x] Rename from the column pencil changes that header and leaves cell values on the same `column_id`.
- [x] Reupload keeps the table name, replaces columns and active rows, and the grid shows the new file.
- [x] Delete of an unreferenced table removes the tab. A following list request does not return that table.
- [x] Delete of a table the project's active master table references returns 400 and the table stays.
- [ ] **Not met in code:** the delete refusal shows "Cannot delete table that is referenced in master table" ([remaining-mvp ux](../remaining-mvp/ux.md)). Today the banner reads "Failed to delete table".

## Out of scope in this code

- Editing a cell
- File types other than CSV
- Choosing a column type by hand
- Server-side paging (the API returns every active row; the grid pages in the browser)
- Checking that `:projectId` owns `:tableId`

## Next behavior, not in this build

[NQ-P3](../nq-p3-master-table/spec.md) is what writes the master table that the delete guard reads. Until that spec is built, the guard has nothing to find unless rows are inserted into `master_tables` by hand.

## Gaps left open

- `projectId` on every table route except upload and list is unused for authorization or ownership.
- Upload does not verify the project exists (500 on an unknown project) or its status.
- List `row_count` is not loaded. `@forma/shared` `Table` declares it as required.
- Malformed CSV and malformed ids return 500 instead of 400.
- `parseFloat` truncates values such as `1,000` and `12abc`.
- Re-upload replaces column ids that a master table may reference.
- Row order is not defined.
- Server error messages are not shown in the UI.

## Open Questions

1. Should a number column reject or keep as text values that `parseFloat` only partly reads (`1,000`, `12abc`)?
2. Should re-upload be blocked, or keep column ids by name, when a master table references the table's columns?
3. ~~Should table and column names be unique within a project or table?~~ **Decided 2026-11-26, being built:** yes. See [Name uniqueness](#name-uniqueness).
4. **Deferred by the operator (2026-11-26), not open:** should table changes be allowed on a published or closed project? Until decided, the code's behaviour (allowed) stands.
5. Should rows keep the CSV order?
