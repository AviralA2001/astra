# Design System

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Status:** In Review
> **Approved by:** Aviral Agrawal <Avi.aviral2001@gmail.com> — 2026-10-10T11:49:36Z (previous version; this reverse-engineering update needs re-approval)
> **Source:** `apps/frontend/src/styles/tokens.css` and `components.css`. Screens must use these tokens and classes.
> **Reverse-engineered:** 2026-11-21, from `apps/frontend/src` (styles, pages/projects, pages/tables) and `apps/frontend/public/index.html`.

Forma is a light admin UI. Body text is `#111827` on `#f9fafb`. The brand accent is `#46dae5`. The workspace sidebar is dark. Do not introduce a second palette or a utility-CSS framework for these screens.

Each section below states the rule, then an **As built** note when the rendered UI differs. The full list of deviations is in [Inconsistencies in the code](#inconsistencies-in-the-code).

### How the CSS cascades today

All CSS is global. Page stylesheets reuse class names from `components.css` and redefine `:root` tokens. Imports run in this order, so later files win at equal specificity:

1. `styles/tokens.css`, `styles/components.css`, `styles/utilities.css` (via `index.css`)
2. `pages/projects/ProjectsPage.css`
3. AG Grid CSS, `pages/tables/components/TableDetail.css`
4. `pages/tables/TablesPage.css`
5. `pages/projects/workspace/ProjectWorkspace.css`

Rendered values in "As built" notes assume this order.

## Foundations

### Colour palette

| Token | Value | Use |
| --- | --- | --- |
| `--color-bg-base` | `#f9fafb` | Page background |
| `--color-bg-surface` | `#ffffff` | Cards, inputs, modals |
| `--color-bg-subtle` | `#f3f4f6` | Hover, disabled fill, draft badge |
| `--color-bg-hover` | `#f3f4f6` | Hover surface |
| `--color-bg-sidebar` | `#1e2e2d` | Workspace sidebar, tooltip surface |
| `--color-bg-sidebar-hover` | `#2a3c3e` | Sidebar item hover and active |
| `--color-border` | `#e5e7eb` | Default border |
| `--color-border-strong` | `#d1d5db` | Secondary button border |
| `--color-text-primary` | `#111827` | Headings and body |
| `--color-text-secondary` | `#6b7280` | Supporting text. Not for the main label of a control. |
| `--color-text-sidebar` | `#c9d1d9` | Sidebar item |
| `--color-text-sidebar-active` | `#ffffff` | Active sidebar item, tooltip text |
| `--color-brand` | `#46dae5` | Primary button, focus, links |
| `--color-brand-hover` | `#38afca` | Primary hover |
| `--color-brand-light` | `#cffafe` | Focus ring, primary badge |
| `--color-success` | `#16a34a` | Success text, published badge |
| `--color-success-light` | `#dcfce7` | Success background |
| `--color-error` | `#dc2626` | Error text, destructive button |
| `--color-error-light` | `#fee2e2` | Error background |
| `--color-warning` | `#ea580c` | Warning text |
| `--color-warning-light` | `#fed7aa` | Warning background |

Readable content uses `--color-text-primary`. `--color-text-secondary` is for dates, helper text, and inactive chrome.

**As built:** `ProjectWorkspace.css` redefines `--color-bg-sidebar` as `#1e1e2e` and `--color-bg-sidebar-hover` as `#2a2a3e` on `:root`. That file loads last, so the rendered sidebar and the publish tooltip are blue-grey, not the green-grey in `tokens.css`. `ProjectsPage.css` also redefines a subset of tokens on `:root` with the same values as `tokens.css`.

**Contrast (approximate WCAG ratios, measured from token values):**

| Pair | Ratio | WCAG AA for body text (4.5) |
| --- | --- | --- |
| White on `--color-brand` (primary button, "+" tab hover) | ~1.7 | Fails |
| `--color-brand` on white (links, breadcrumb link) | ~1.7 | Fails |
| `--color-text-secondary` on `--color-bg-subtle` (draft and closed badges) | ~4.3 | Fails at 11px |
| `--color-success` on `--color-success-light` (published badge) | ~3.0 | Fails |
| `--color-error` on `--color-error-light` (error banners) | ~4.0 | Fails at 12px |
| `--color-warning` on white (delete warning line) | ~3.6 | Fails |
| `--color-text-secondary` on white | ~4.8 | Passes |
| `--color-text-primary` on `--color-bg-base` | ~17 | Passes |

The brand colour is not a usable text or text-background colour at its current value. Changing it is an operator decision. See open questions in the feature UX specs.

### Typography scale

Font: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif`.

Mono: `'JetBrains Mono', 'Fira Code', monospace`. Used for `code` only.

| Token | Size | Use |
| --- | --- | --- |
| `--text-xs` | 11px | Badges, card subtitles, helper text |
| `--text-sm` | 12px | Breadcrumbs, labels, error copy, tab labels, tab menu items, tooltip |
| `--text-base` | 14px | Body, buttons, inputs, grid cells, card title |
| `--text-lg` | 16px | Large button, tab menu glyph |
| `--text-xl` | 18px | Modal title, empty-state heading, workspace title |
| `--text-2xl` | 22px | Project list page title |

Weights: 400, 500, 600, 700 (`--font-light` through `--font-bold`). `--font-light` is 400, not a light weight. Line heights: 1.4, 1.5, 1.6.

**As built:** `public/index.html` loads only JetBrains Mono from Google Fonts. Inter is never loaded, so every screen renders in the system fallback (San Francisco on macOS, Segoe UI on Windows). The document title is still "React App".

### Spacing scale

| Token | Value |
| --- | --- |
| `--spacing-xs` | 4px |
| `--spacing-sm` | 8px |
| `--spacing-md` | 12px |
| `--spacing-lg` | 16px |
| `--spacing-xl` | 24px |
| `--spacing-2xl` | 32px |

**As built:** Page CSS uses literal pixels instead of tokens almost everywhere (`ProjectsPage.css`, `ProjectWorkspace.css`, `TablesPage.css`). Off-scale values in use: 2px (badge, tab gap), 13px (sidebar item left padding), 20px (project grid gap), 48px (tables loading padding), 64px (projects empty padding).

### Border radii

| Token | Value |
| --- | --- |
| `--radius-sm` | 4px |
| `--radius-md` | 6px |
| `--radius-lg` | 8px |
| `--radius-xl` | 12px |

Buttons and inputs use `--radius-md`. Cards use `--radius-lg`. Modals use `--radius-xl`. Badges use `--radius-sm`. Tabs use `--radius-md` on the top corners only. The toggle track is a pill (24px).

**As built:** Page CSS writes `6px` and `4px` as literals. The column-rename button uses 2px.

### Shadows

| Token | Value |
| --- | --- |
| `--shadow-sm` | `0 1px 2px rgba(0, 0, 0, 0.05)` |
| `--shadow-md` | `0 1px 3px rgba(0, 0, 0, 0.08)` |
| `--shadow-lg` | `0 2px 8px rgba(0, 0, 0, 0.1)` |
| `--shadow-xl` | `0 4px 12px rgba(0, 0, 0, 0.15)` |
| `--shadow-2xl` | `0 10px 40px rgba(0, 0, 0, 0.15)` |

Cards use `--shadow-lg` on hover. Combobox menus use `--shadow-lg`. Dropdown menus use `--shadow-xl`. The workspace header uses `--shadow-md`. Modals use `--shadow-2xl`.

**As built:** The workspace header and the tab dropdown write their shadows as literals equal to `--shadow-md` and `--shadow-xl`.

### Z-index scale

| Layer | Value | Used by |
| --- | --- | --- |
| Tooltip | 20 | `.publish-tooltip` |
| Popover / menu | 100 | `.combobox-content` |
| Modal overlay | 1000 | `.modal-overlay` |

New layers use one of these three values.

**As built:** `.tab-dropdown` uses 1000, the same layer as the modal overlay. It should be 100.

### Other foundations

| Token | Value |
| --- | --- |
| `--size-button-height` | 36px |
| `--size-input-height` | 36px |
| `--size-modal-width-sm` | 400px |
| `--size-modal-width-md` | 600px |
| `--size-modal-width-lg` | 800px |
| `--transition-fast` | 0.15s ease |
| `--transition-base` | 0.2s ease |
| `--transition-slow` | 0.3s ease |

Focus ring on inputs: border `--color-brand`, shadow `0 0 0 3px var(--color-brand-light)`. Error inputs keep the error border and use `0 0 0 3px rgba(220, 38, 38, 0.1)`.

**As built:** Only `--size-modal-width-sm` is used. Every modal is capped at 400px, including the structured modals. Buttons, links, tabs, and sidebar items have no visible focus style beyond the browser default; `.input:focus` removes the outline and replaces it with the ring.

## Components

Inventory of what exists in code. "Used by" lists the live screens. "Unused" means the class exists in `components.css` and no page renders it.

| Component | Class or file | Used by |
| --- | --- | --- |
| Button | `.btn` + variant | Modals, workspace Publish and Close Project |
| Hand-rolled primary buttons | `.projects-new-button`, `.projects-empty-button`, `.upload-button`, `.upload-button-primary` | Project list, tables empty state |
| Hand-rolled ghost buttons | `.back-button`, `.tab-menu-button`, `.add-tab-button`, `.rename-column-button` | Workspace header, tabs, grid header |
| Input | `.input`, bare `input[type=text]` | Modals, title and tab inline edit |
| Inline title input | `.workspace-title-input` | Workspace title, tab rename |
| Modal (padded) | `.modal` | New project |
| Modal (structured) | `.modal-content` + header/body/footer | Upload, rename column, delete table, close project |
| Legacy modal buttons | `.modal-button*` | Unused |
| Status badge | `.status-badge` + `.status-*` | Project card, workspace header |
| Badge | `.badge-*` | Unused |
| Tooltip | `.publish-tooltip` | Workspace Publish |
| Card | `.card` | Project card |
| Breadcrumbs | `.breadcrumb-*` | Workspace |
| Sidebar nav | `.sidebar-nav-item` | Workspace |
| Tabs | `.tab`, `.tab-button`, `.tab-dropdown` | Tables |
| Data grid | AG Grid Alpine + `TableDetail.css` | Tables |
| Empty state | `.empty-state` | Tables. Project list uses `.projects-empty` instead |
| Loading state | `.loading-state` | Tables. Project list and workspace use a bare `<p>` |
| Error banner | `.error-banner`, `.error-message` | Tables, workspace, modals. Project list uses `.projects-error` |
| Combobox, Toggle, Spinner, Success banner, Link, `.formula-input`, `.input-helper`, `.card-body`, `.card-footer` | `components.css` | Unused |

### Button

- **Variants:** `btn-primary`, `btn-secondary`, `btn-ghost`, `btn-destructive`. Sizes: default (36px), `btn-sm` (32px, `--text-sm`), `btn-lg` (40px, `--text-lg`).
- **States:** default, hover, disabled (opacity 0.5, `cursor: not-allowed`). A control that must stay focusable while blocked (so its reason can be read) uses `aria-disabled="true"` instead of `disabled`, gets the same look (`.btn[aria-disabled="true"]`), no secondary hover change, and ignores clicks. Primary hover uses `--color-brand-hover`. Destructive hover is `#b91c1c`. Secondary hover fills `--color-bg-subtle` and darkens the border to `--color-text-secondary`.
- **Props:** label, variant, size, disabled, type.
- **Usage rules:** One primary action per dialog. Cancel is secondary. Delete is destructive. Labels are verbs: "Create Project", "Upload". Every button on a screen uses `.btn` plus a variant. Icon-only buttons carry an `aria-label`.
- **As built:** The project list "+ New Project" and "Create your first project", and the tables empty-state "Upload CSV", are hand-rolled classes that copy `btn-primary` with literal values. `.upload-button-primary` is 12px 24px padding, taller than a default button. Text on `btn-secondary` is `--color-text-secondary`, which makes the Cancel label and the blocked Publish label secondary text. The blocked workspace Publish uses `aria-disabled`; it is the only control that does.

### Input

- **Variants:** text, number, textarea, select, file. Error modifier: `input-error`. Inline title variant `.workspace-title-input` (`--text-xl`, 600, 2px brand border).
- **States:** default, focus, disabled (`--color-bg-subtle`, opacity 0.6), error.
- **Props:** value, placeholder, disabled, error message.
- **Usage rules:** Labels use `input-label` at `--text-sm` and primary text colour. Helper text uses `input-helper`. Error text uses `error-message` under the field. Do not submit an empty required name.
- **As built:** The new-project input has a placeholder and no label. The upload modal uses `.input` on a file input, which forces a 36px height on the native file control. Tab rename reuses `.workspace-title-input`, so the tab grows to an 18px semibold field inside a 12px tab.

### Inline edit

- **Variants:** workspace title, table tab label.
- **States:** display, editing.
- **Usage rules:** Display text is clickable. Editing shows `.workspace-title-input` with autofocus. Enter or blur saves. Escape restores the previous value. A blank trimmed value closes the field and keeps the previous value without a request.
- **As built:** The workspace title is an `<h1>` with `onClick` and is not reachable by keyboard. The tab label is a `<button>`; Enter on the active tab opens the field. A failed title save reverts and shows the server's message in the workspace error banner. A failed tab save shows the server's message in the tables error banner.

### Combobox

- **Variants:** default, `combobox-trigger-error`.
- **States:** default, hover, focus, disabled, error. Items: default, hover, selected, disabled. Empty list: `.combobox-empty`.
- **Props:** label, value, options, disabled, error.
- **Usage rules:** Same focus ring as inputs. Not used by the projects or tables screens today. Do not invent a second dropdown style.

### Modal

- **Variants:** padded `.modal` (title, field, `.modal-actions`) and structured `.modal-content` with `.modal-header`, `.modal-body`, `.modal-footer`. Both cap at `--size-modal-width-sm`, 90% width.
- **States:** open, closed, submitting (actions disabled), inline error.
- **Props:** title, body, primary action, secondary action, on close.
- **Usage rules:** Overlay is `rgba(0, 0, 0, 0.5)` at z-index 1000, centered. Clicking the overlay closes. Escape closes. Actions sit at the end of the row: secondary then primary. While a request is in flight, both actions are disabled and the primary label shows the pending verb ("Creating...", "Uploading...", "Renaming...", "Deleting..."). A failed request shows its message inside the modal with `modal-error`, not on the page behind it. The modal has `role="dialog"`, `aria-modal="true"`, and `aria-labelledby` pointing at the title, and focus stays inside it.
- **As built:**
  - Only the new-project modal closes on overlay click, and only while its input has focus does Escape close it. Upload, rename column, and delete ignore overlay clicks and Escape.
  - Rename column does not submit on Enter.
  - Only the close project dialog sets `role="dialog"`, `aria-modal`, and `aria-labelledby`, and it focuses Cancel on open. No modal traps focus. The close project dialog ignores overlay clicks and Escape.
  - On a failed request, upload, re-upload, rename column, delete table, and close project stay open and show the server's message word for word inside the modal, in `.error-message` with `role="alert"`, falling back to a "Failed to …" sentence. They use `.error-message`, not `modal-error`; `modal-error` is never rendered. This is operator question Q11, built 2026-11-26 and pending operator confirmation.
  - The new project modal still sends a failed create to the page banner behind the overlay.

### Badge

- **Variants:** `badge-default`, `badge-primary`, `badge-success`, `badge-error`, `badge-warning`. Project status uses `status-badge` plus `status-draft`, `status-published`, or `status-closed`. Closed uses the same treatment as draft.
- **States:** static.
- **Props:** label, variant.
- **Usage rules:** Draft is the subtle badge. Published is the success badge. Status text is the status word, capitalised.
- **As built:** `.status-badge` is defined in `components.css` (padding 4px 12px) and again in `ProjectWorkspace.css` (padding 2px 8px). The workspace file wins, so every status badge renders at 2px 8px. The `.badge-*` set is unused.

### Tooltip

- **Variants:** one. Dark surface (`--color-bg-sidebar`), `--color-text-sidebar-active` text, `--text-sm`, `--radius-md`, placed above the control and right-aligned, min width 180px.
- **States:** hidden, visible.
- **Props:** lines of text.
- **Usage rules:** Shown on hover and on keyboard focus. One line per unmet condition. Not used for errors that already have an `error-banner`. The control it describes references it with `aria-describedby`.
- **As built:** Matches. The tooltip shows on `:hover` and `:focus-within` of the wrapper. The blocked Publish it describes uses `aria-disabled` and stays focusable, and references the tooltip (`id="publish-conditions"`) with `aria-describedby`.

### Toggle

- **Variants:** one, 44×24.
- **States:** off, on (brand fill, knob translated), disabled.
- **Props:** checked, disabled, label.
- **Usage rules:** The label sits outside the control. Not used by the current project or table screens. NQ-P3 Configure view is the first consumer.

### Card

- **Variants:** one. Header (title plus optional badge), subtitle, optional body, optional footer.
- **States:** default, hover (brand border, `--shadow-lg`, 2px lift).
- **Props:** title, subtitle, badge, on click.
- **Usage rules:** A project card is the whole click target, is focusable, opens on Enter, and shows a pointer cursor. Title is primary text. "Created {date}" is `--text-xs` secondary text.
- **As built:** The card is a `<div>` with `onClick`. It is not focusable, has no keyboard activation, and `.card` sets no `cursor: pointer`.

### Link

- **Variants:** `link` (brand), `link-muted`.
- **States:** default, hover.
- **Props:** href, label.
- **Usage rules:** Navigation that is not a button uses a link. In-app links use the router so the page does not reload. Breadcrumb ancestors use `breadcrumb-link`. The current crumb is `breadcrumb-current` and is not a link.
- **As built:** `.link` is unused. The breadcrumb "Projects" crumb is a plain `<a href>`, which reloads the whole app.

### Breadcrumbs

- **Variants:** one row, `>` separator between items.
- **States:** link, current.
- **Props:** items, current label.
- **Usage rules:** Ancestor, then separator, then current. Current is primary text at medium weight. Gap is `--spacing-md`.
- **As built:** Breadcrumb classes are defined in three files. In the workspace the current crumb renders secondary colour at medium weight with an 8px gap, because `ProjectWorkspace.css` overrides the colour and `TablesPage.css` adds the weight.

### Sidebar nav

- **Variants:** one. 240px dark column, items 36px high, `--text-base`.
- **States:** default (`--color-text-sidebar`), hover and active (`--color-bg-sidebar-hover` fill, white text). Active is weight 500.
- **Props:** label, active, on select.
- **Usage rules:** Sections switch in place. The active item exposes `aria-current="page"`.
- **As built:** Items have a transparent 3px left border that never changes colour, so active and hover look the same. No `aria-current`. Section is local state, not in the URL, so reload always returns to Tables.

### Tabs

- **Variants:** one strip, `--color-bg-surface` with a bottom border. Tab: `--color-bg-subtle`, 120–200px wide, label `--text-sm` 500, secondary colour. Active tab: `--color-bg-base` fill, primary label, merged into the content below.
- **States:** default, hover, active, renaming, menu open.
- **Props:** tables, selected id, on select, on rename, on menu action.
- **Usage rules:** See [Table tabs](#table-tabs). The strip is a `tablist`; each label is a `tab` with `aria-selected`.
- **As built:** No ARIA roles. Long names truncate with an ellipsis and have no `title`. The strip does not scroll horizontally, so many tables overflow.

### Menu (dropdown)

- **Variants:** one. Surface, border, `--radius-md`, `--shadow-xl`, min width 120px, items `--text-sm` primary text, hover `--color-bg-hover`.
- **States:** closed, open.
- **Props:** trigger, items.
- **Usage rules:** Opens under its trigger, right-aligned. Closes on any outside click, on item choice, and on Escape. The trigger has an `aria-label`, `aria-haspopup="menu"`, and `aria-expanded`.
- **As built:** Used only on table tabs (`⋮`). Escape does not close it. The trigger has no label or ARIA state. Destructive "Delete" has the same styling as "Reupload".

### Empty state

- **Variants:** centered block, max width 400px, minimum height 400px.
- **States:** empty only.
- **Props:** heading, body, primary action.
- **Usage rules:** Heading is `--text-xl` primary, semibold. Body is secondary, `--line-height-relaxed`. One primary button under the copy.
- **As built:** Tables uses `.empty-state`. The project list uses its own `.projects-empty` (no min height, 64px padding). `TablesPage.css` redefines `.empty-state*` with an 8px heading gap.

### Loading state

- **Variants:** text row, optional `.spinner`.
- **States:** loading.
- **Props:** message.
- **Usage rules:** Projects use the sentence "Loading projects...". Tables use "Loading tables...". The workspace uses "Loading...". Each uses `.loading-state`. Do not swap in a different pattern per screen.
- **As built:** Only "Loading tables..." uses `.loading-state` (48px padding from `TablesPage.css`). The project list and workspace render an unstyled `<p>` top-left. `.spinner` is unused. Switching tabs shows no loading state; the previous table stays until the new one arrives.

### Error banner

- **Variants:** `error-message` (under a field), `error-banner` (page), `modal-error`.
- **States:** visible, absent.
- **Props:** message.
- **Usage rules:** Background `--color-error-light`, text `--color-error`, border `--color-error`. Say what failed in one sentence. A page banner stays until the next successful action of the same kind.
- **As built:** `TablesPage.css` redefines `.error-banner` with a `--color-error-light` border, so every page banner (tables and workspace) renders with no visible border. The project list uses its own `.projects-error`. `.error-message` and `.modal-error` contain `margin: -var(--spacing-md)`, which is invalid CSS and is dropped. No banner is dismissible and none uses `role="alert"`. Page banners and in-modal errors show the server's `message` when the API sends one (`api/errors.ts`).

### Success banner

- **Variants:** `success-message`, `success-banner`.
- **States:** visible, absent.
- **Props:** message.
- **Usage rules:** Same structure as the error banner, with success colours. The current project and table flows do not show one. Use it when a later spec requires a confirmation that stays on the page.

### Data grid

- **Variants:** AG Grid Community, Alpine theme, full width of the table pane, height `calc(100vh - 200px)`.
- **States:** rows present. Empty and loading are the tables page states, not grid states.
- **Props:** columns, rows, page size.
- **Usage rules:** Read-only. Sort, filter, and resize are on. Default page size is 50, with 20 and 100 available. Header and row height 40px. Header fill `--color-bg-subtle`, header text secondary at 600. Column headers show the column name and a 12px pencil icon button that opens rename. Do not add cell editing here.
- **As built:** The custom `headerComponent` replaces AG Grid's header and does not call the sort or menu params it receives. Clicking a header does not sort, and no sort arrow or filter menu icon is shown. Sort and filter are configured on the columns but have no control on screen. The pencil has only a `title`, no `aria-label`, and an amber hover fill (`rgba(217, 119, 6, 0.1)`) outside the palette. Columns are keyed by name. Column names are unique within a table (case-insensitive, enforced by the server), so keys do not collide.

## Patterns

### Page shell

Project list is a page heading plus one primary button, then either loading, an error banner, an empty state, or a grid of cards. Container: 32px padding, max width 1400px, centered. Grid: `repeat(auto-fill, minmax(300px, 1fr))`.

The workspace is a header (back, editable title, status badge, Close Project, Publish), a breadcrumb, a dark sidebar, and a main pane. Sidebar items are Master Table, Tables, Users, and Audit. Only Tables has a designed body in this document. Users and Audit are a heading and the sentence "coming soon" until a feature spec exists. Master Table behavior is [NQ-P3](features/nq-p3-master-table/spec.md). Its layout is that feature's UX spec.

Workspace layout as built: full-viewport flex column. Header 56px, surface, bottom border, 32px side padding. A page `error-banner` for publish, unpublish, and title-rename failures sits between the header and the breadcrumb. Breadcrumb row 12px × 32px. Below, a flex row: sidebar 240px and a scrolling main pane with no padding. The "coming soon" panels are bare `<h2>` and `<p>` with no padding or section styling.

### Dialog for a name

One text field, Cancel, and a primary confirm. Enter submits. Escape or overlay dismisses. Empty input shows `error-message` and does not submit. Used by New project and Rename column.

### Confirm destructive

Structured modal. Body names the object in a sentence, then "This action cannot be undone." Cancel and a destructive confirm. A blocked delete shows the reason in `error-message` and disables confirm. A refusal from the server shows its message in `error-message` inside the modal, and the modal stays open. Used by Delete table and Close project ("Close Project" confirm; its body states the consequence instead of "cannot be undone").

### File upload

Structured modal with a native file input limited to `.csv`. A non-CSV pick shows "Only CSV files are supported". A chosen file shows "Selected: {name}" in success text. Upload is disabled until a file is chosen. The same modal serves upload and re-upload.

### Table tabs

One tab per table. The active tab is selected. The tab label is edited in place with the same input, Enter, blur, and Escape behavior as the workspace title. Each tab has a menu: Reupload, Delete. A "+" tab opens upload. Re-upload and delete use the modal pattern. Delete uses the destructive button. Column rename stays the header pencil and its modal.

### Data refresh

Writes wait for the server, then update local state. There is no optimistic update. Publish, unpublish, and close reload the project after success.

## Inconsistencies in the code

| # | Where | What | Fix direction |
| --- | --- | --- | --- |
| 1 | `ProjectWorkspace.css`, `ProjectsPage.css` | `:root` token blocks duplicate `tokens.css`. The workspace copy changes the sidebar colours to `#1e1e2e` / `#2a2a3e`. | Delete both blocks. |
| 2 | `ProjectWorkspace.css` | Redefines `.status-badge`, `.status-*`, `.breadcrumb-*`. | Delete; use `components.css`. |
| 3 | `TablesPage.css` | Redefines `.error-banner` (no visible border), `.loading-state`, `.empty-state*`, `.breadcrumbs`, `.breadcrumb-*`, `.back-button`. | Delete; use `components.css`. |
| 4 | `ProjectWorkspace.css`, `TablesPage.css` | Two `.back-button` definitions with different padding and layout. | One ghost button. |
| 5 | Project list, tables empty state | Four hand-rolled primary buttons. | `btn btn-primary`. |
| 6 | Project list | `.projects-empty`, `.projects-error`, bare loading `<p>` instead of shared states. | Shared classes. |
| 7 | `ProjectWorkspace.css` | `.workspace-publish-button` unused; `.workspace-section` never applied, and non-Tables panels get the class `workspace-section-`. | Remove, or apply `.workspace-section` to the panels. |
| 8 | `components.css` | `.modal-button*` legacy set unused. | Remove. |
| 9 | `pages/tables/components/RenameTableModal.tsx` | Dead copy of `RenameColumnModal` since in-place tab rename. | Remove. |
| 10 | `TableDetail.tsx`, `TableDetail.css` | Commented-out header with Rename/Reupload/Delete and `.action-button` styles using warning/success colours for non-destructive actions. | Remove. |
| 11 | `components.css` | `.error-message`, `.modal-error` use `margin: -var(--spacing-md)`, which is invalid. | `calc(-1 * var(--spacing-md))` or 0. |
| 12 | `components.css`, page CSS | Literal colours outside tokens: `#b91c1c`, `#f6f8fa`, `rgba(217, 119, 6, 0.1)`, `rgba(220, 38, 38, 0.1)`, `white`. | Add tokens: `--color-error-hover`, error focus ring. |
| 13 | Page CSS | Literal spacing, radii, shadows, and `0.2s` transitions instead of tokens. | Tokens. |
| 14 | `.tab-dropdown` | z-index 1000 equals the modal overlay. | 100. |
| 15 | `public/index.html` | Inter not loaded; title "React App". | Load Inter 400/500/600/700; title "Forma". |
| 16 | `TablesPage` | Standalone mode (own header, breadcrumbs, Upload CSV button) exists in code, but `App.tsx` has no route that renders it. | Remove, or add the route. |
| 17 | Modals | Two modal structures (`.modal`, `.modal-content`) with different dismiss behaviour. | One structure, one behaviour. |
