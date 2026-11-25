# Tables — UX Spec

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Issue:** none recorded (reverse-engineered from the built product)
> **Feature spec:** [spec.md](spec.md)
> **Status:** Draft
> **Reverse-engineered:** 2026-11-21 from `apps/frontend/src/pages/tables/`
> **Updated:** 2026-11-26 after the remaining-mvp fix round (in-modal server errors, 409 name-conflict messages)

This spec records what the code renders today. Rows marked **Gap** differ from the design system or the feature spec. In-place tab rename and the delete guard copy are designed in [remaining-mvp ux.md](../remaining-mvp/ux.md); both are built; the delete guard copy shows inside the delete modal (see Delete modal).

## Screens

Tables has no route of its own. It renders inside the workspace Tables section (`/projects/:id`). The component also contains a standalone mode with its own header, breadcrumbs, and "Upload CSV" button, but `App.tsx` registers no route for it, so that mode is unreachable.

| Screen | File |
| --- | --- |
| Tables section (empty, tabs, grid) | `pages/tables/index.tsx`, `components/TableDetail.tsx` |
| Upload / re-upload modal | `components/UploadTableModal.tsx` |
| Rename column modal | `components/RenameColumnModal.tsx` |
| Delete table modal | `components/DeleteTableModal.tsx` |
| Rename table modal | `components/RenameTableModal.tsx` — dead code, not rendered |

## Navigation Flow

```mermaid
flowchart TD
  enter[Workspace Tables section] --> loading[Loading tables...]
  loading -->|0 tables| empty[Empty state]
  loading -->|1+ tables| tabs[Tabs + grid, first tab auto-selected]
  loading -->|fetch fails| err[Error banner]
  empty -->|Upload CSV| upload[Upload modal]
  tabs -->|+| upload
  upload -->|success| tabs
  upload -->|server rejects| upload
  tabs -->|click other tab| tabs
  tabs -->|click active tab label or Enter| rename[Inline tab rename]
  rename -->|Enter, blur, Escape| tabs
  tabs -->|⋮ > Reupload| reupload[Upload modal in re-upload mode]
  reupload -->|success| tabs
  tabs -->|⋮ > Delete| del[Delete modal]
  del -->|server rejects| del
  del -->|success, tables remain| tabs
  del -->|success, last table| empty
  tabs -->|column pencil| rencol[Rename column modal]
  rencol -->|success| tabs
  rencol -->|server rejects| rencol
```

## Screen: Tables section

### Layout

Fills the workspace main pane with no padding. Error banner on top when set. Then either the loading row, the empty state, or the tab strip (surface, bottom border, 24px side padding, 2px gap) above the grid. The grid is full width and `calc(100vh - 200px)` tall.

### Components

| Component | Type | Label | State | Behaviour |
| --- | --- | --- | --- | --- |
| Error banner | `.error-banner` | Server message, else one of the fallback strings below | visible, absent | Stays until the next successful table load. Not dismissible. **Gap:** rendered with no visible border (see design system #3) |
| Loading | `.loading-state` | Loading tables... | visible during list fetch | — |
| Empty heading | `.empty-state-content h2` | No tables yet | static | — |
| Empty body | `p`, secondary | Upload your first CSV file to get started with reference data. | static | — |
| Empty action | `.upload-button-primary` (**Gap:** not `btn btn-primary`) | Upload CSV | default, hover | Opens upload. **Gap:** does not reset re-upload mode (see Upload modal) |
| Tab | `.tab` > `.tab-button` | Table name | default, hover, active, renaming | Click on an inactive tab loads its detail. Click on the active tab, or Enter while it is focused, opens rename. **Gap:** no `tablist`/`tab` roles; truncated names have no `title` |
| Tab rename input | `.workspace-title-input` | Current name | editing | Enter or blur saves. Escape cancels. Blank or unchanged name closes with no request |
| Tab menu trigger | `.tab-menu-button` | ⋮ | default, hover, open | Toggles the menu. **Gap:** no `aria-label`, `aria-haspopup`, `aria-expanded` |
| Tab menu | `.tab-dropdown` | Reupload, Delete | open, closed | Outside click closes. **Gap:** Escape does not close; Delete is not styled as destructive |
| Add tab | `.add-tab-button` | + | default, hover (brand fill) | Opens upload in new-table mode. **Gap:** no `aria-label` |
| Grid | AG Grid Alpine | Columns from the table | rows present | Read-only, resizable, paginated 50 (20/50/100). **Gap:** sort and filter have no on-screen control because the custom header does not wire them |
| Column header | custom header | Column name + pencil | default, hover | Pencil opens rename column. **Gap:** pencil has `title` only, no `aria-label` |

### States

- **Empty:** Zero active tables after a successful load.
- **Loading:** "Loading tables..." while the list loads. **Gap:** switching tabs has no loading state; the click shows no feedback and the previous tab stays highlighted with its grid until the new detail arrives. Two quick clicks can resolve out of order and leave the first-clicked table selected.
- **Error:** The banner is used only for the list load, the detail load, and inline tab rename. It shows the server's message when there is one, else "Failed to load tables", "Failed to load table details", or "Failed to rename table". A rejected tab rename shows, for example, `A table named "{name}" already exists in this project` (409) or "Name cannot be blank" (400). Upload, re-upload, column rename, and delete errors show inside their modal instead (see below). **Gap:** a failed list load shows the banner and the empty state together.
- **Success:** Tabs with the selected table's grid.

### Interactions

- First tab auto-selects after load and after the selected table is deleted.
- **Gap:** a new upload is added as the first tab but the previously selected tab stays selected. The tables spec acceptance criterion says the upload "selects a view of that data".
- Writes wait for the server; there is no optimistic update.

### Validation

Tab rename: trimmed non-empty, and only sends when the name changed.

## Screen: Upload / re-upload modal

### Layout

Structured `.modal-content`, 400px max. Header "Upload CSV Table". Body: file input, "Selected: {file}" in success text, error text. Footer: Cancel, Upload.

### Components

| Component | Type | Label | State | Behaviour |
| --- | --- | --- | --- | --- |
| Title | `.modal-title` | Upload CSV Table | static | **Gap:** same title in re-upload mode; nothing tells the admin which table is being replaced or that its rows and column ids will be replaced |
| File | `input[type=file].input`, `accept=".csv"` | — | default, disabled while uploading | Non-`.csv` pick shows the error and clears the selection. **Gap:** no visible label |
| Selected | `.text-sm.text-success` | Selected: {name} | visible when a file is chosen | — |
| Error | `.error-message`, `role="alert"` | Only CSV files are supported / Please select a CSV file, or the server's message | visible | A client-side message takes precedence over the server message |
| Cancel | `btn btn-secondary` | Cancel | default, disabled while uploading | Clears and closes |
| Upload | `btn btn-primary` | Upload / Uploading... | disabled until a file is chosen, disabled while uploading | Sends upload or re-upload |

### States

- **Empty:** No file chosen; Upload disabled.
- **Loading:** Controls disabled; "Uploading...".
- **Error:** Client-side CSV check inline. A server failure shows its message word for word in the same slot, and the modal stays open with the file cleared. Examples: 409 `A table named "{name}" already exists in this project` (upload only; re-upload keeps the name and is not checked), 400 `Malformed CSV: {parser message}`, "CSV must have at least one row of data", "CSV file is empty". Fallback: "Failed to upload table" or "Failed to reupload table". **Gap:** the server message stays visible after the admin picks a new valid file, until Upload is pressed again or the modal is closed.
- **Success:** Modal closes. New upload adds a tab. Re-upload refreshes the grid.

### Interactions

**Gap:** overlay click and Escape do nothing. **Gap:** re-upload mode is a flag that only "+" resets. If the admin re-uploads a table, then deletes every table, the empty-state "Upload CSV" still calls re-upload on the deleted table.

### Validation

Extension `.csv`, case-insensitive. Header and row rules, and the table-name check, are server-side only. Duplicate headers are never rejected; they get `_1`, `_2` suffixes (case-insensitive).

## Screen: Rename column modal

### Layout

Structured modal. Header "Rename Column". Body: label "Column Name" and input. Footer: Cancel, Rename.

### Components

| Component | Type | Label | State | Behaviour |
| --- | --- | --- | --- | --- |
| Name | `input.input#column-name` with `input-label` | Column Name | prefilled, focus, disabled while renaming | — |
| Error | `.error-message`, `role="alert"` | Column name cannot be empty, or the server's message | visible | Client message takes precedence |
| Cancel | `btn btn-secondary` | Cancel | — | Closes |
| Rename | `btn btn-primary` | Rename / Renaming... | disabled when blank or renaming | Sends rename |

### States

- **Empty:** Prefilled with the current name.
- **Loading:** "Renaming...", controls disabled.
- **Error:** Blank disables Rename. A server failure shows its message inside the modal and the modal stays open, for example 409 `A column named "{name}" already exists in this table`. Fallback: "Failed to rename column".
- **Success:** Modal closes; grid header updates.

### Interactions

**Gap:** Enter does not submit. Overlay and Escape do nothing.

### Validation

Trimmed non-empty on the client. The server trims, then rejects a name matching another column of the table, ignoring case (409). Renaming a column to its own name in a different case is allowed.

## Screen: Delete table modal

### Layout

Structured modal. Header "Delete Table". Body: 'Are you sure you want to delete the table "{name}"?' then "This action cannot be undone." in warning text. Footer: Cancel, Delete (destructive).

### Components

| Component | Type | Label | State | Behaviour |
| --- | --- | --- | --- | --- |
| Referenced notice | `.error-message` | This table is referenced in the master table and cannot be deleted. | visible when `isReferenced` | **Gap:** `isReferenced` is hard-coded `false`; never shown |
| Server error | `.error-message`, `role="alert"` | Server message, else "Failed to delete table" | visible after a rejected delete | — |
| Cancel | `btn btn-secondary` | Cancel | — | Closes and clears the error |
| Delete | `btn btn-destructive` | Delete / Deleting... | disabled while deleting or when referenced | Sends delete |

### States

- **Loading:** "Deleting...", controls disabled.
- **Error:** A server rejection shows its message inside the modal, word for word. For FR-NQPLAN-009 that is "Cannot delete table that is referenced in master table". The modal stays open and the tab stays.
- **Success:** Modal closes; tab removed; first remaining tab selected, or the empty state.

### Interactions

**Gap:** overlay and Escape do nothing. Focus is not moved into the dialog.

### Validation

None.

## Design System References

- Tabs, Menu, Inline edit, Data grid, Modal (structured), Input, Button, Empty state, Loading state, Error banner
- Patterns: Table tabs, File upload, Dialog for a name, Confirm destructive, Data refresh, In-modal server error

## Open UX questions

1. Should the upload modal say "Replace {table}" in re-upload mode and warn that column ids change (which breaks master table references)?
2. Should a new upload become the selected tab?
3. ~~Should modal errors stay inside the modal, and should server messages be shown verbatim?~~ **Built 2026-11-26 (tracker TASK-009, operator Q11):** yes, inside the modal, word for word. Pending operator confirmation.
4. Should the grid's sort and filter controls be restored in the custom header, or should the pencil move into the column menu?
5. ~~Should column rename reject duplicate names now that formulas reference columns by name?~~ **Decided and built 2026-11-26:** yes (tables spec FR-TBL-002, 409).
6. How should the tab strip behave with many tables: scroll, wrap, or overflow menu?
