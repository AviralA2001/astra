# Projects — UX Spec

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Issue:** none recorded (reverse-engineered from the built product)
> **Feature spec:** [spec.md](spec.md)
> **Status:** Draft
> **Reverse-engineered:** 2026-11-21 from `apps/frontend/src/pages/projects/` and `App.tsx`

This spec records what the code renders today, then marks each gap against the design system. Rows marked **Gap** are not built as the design system specifies. Publish, Unpublish, and the Closed badge are designed in [remaining-mvp ux.md](../remaining-mvp/ux.md) and are not repeated here.

## Screens

| Screen | Route | File |
| --- | --- | --- |
| Project list | `/projects` (and `/` redirects here) | `pages/projects/index.tsx` |
| New project modal | overlay on the list | `pages/projects/components/NewProjectModal.tsx` |
| Project workspace | `/projects/:id` | `pages/projects/workspace/ProjectWorkspace.tsx` |

## Navigation Flow

```mermaid
flowchart TD
  root["/"] -->|redirect| list[Project list]
  list -->|+ New Project or empty-state button| modal[New project modal]
  modal -->|Cancel, overlay, Escape| list
  modal -->|Create Project succeeds| workspace[Workspace /projects/:id]
  list -->|click card| workspace
  workspace -->|← Projects or breadcrumb| list
  workspace -->|sidebar| sections{Section}
  sections --> tables[Tables - see tables ux.md]
  sections --> master[Master Table - coming soon, NQ-P3]
  sections --> users[Users - coming soon]
  sections --> audit[Audit - coming soon]
  workspace -->|load fails| notfound[Not-found state]
  notfound -->|Back to Projects| list
```

## Screen: Project list

### Layout

Centered container, 32px padding, max width 1400px, `--color-bg-base`. Header row: "Projects" (`--text-2xl`, 700) on the left, "+ New Project" on the right, 32px below. Then the error banner if any, then the empty state or a card grid (`auto-fill, minmax(300px, 1fr)`, 20px gap).

### Components

| Component | Type | Label | State | Behaviour |
| --- | --- | --- | --- | --- |
| Page title | `h1` | Projects | static | — |
| New project | Primary button (`.projects-new-button`, **Gap:** not `btn btn-primary`) | + New Project | default, hover | Opens the new project modal |
| Error banner | `.projects-error` (**Gap:** not `error-banner`) | Failed to load projects / Failed to create project | visible, absent | Not dismissible |
| Empty heading | `h2` | No projects yet | static | — |
| Empty body | `p`, secondary | Create your first project to get started | static | — |
| Empty action | Primary button (`.projects-empty-button`) | Create your first project | default, hover | Opens the new project modal |
| Project card | `.card` | Project name, status badge, "Created {locale date}" | default, hover | Click opens `/projects/:id`. **Gap:** not focusable, no Enter activation, no pointer cursor |

### States

- **Empty:** Request succeeded with zero projects. Empty block with heading, body, and button. **Gap:** uses `.projects-empty`, not `.empty-state`.
- **Loading:** The whole page is replaced by an unstyled "Loading projects..." `<p>`. The header and button are not shown. **Gap:** not `.loading-state`.
- **Error:** "Failed to load projects" in the banner. **Gap:** the empty state also renders under the banner, because the code shows it whenever the list is empty. The projects spec says the empty state is not shown on a failed load. There is no retry control.
- **Success:** Card grid, newest first (server order).

### Interactions

- Card click navigates. Hover lifts the card 2px with the brand border.
- Create success prepends the project and navigates to its workspace.

### Validation

None on the page.

## Screen: New project modal

### Layout

Padded `.modal`, 400px max, centered over a 50% black overlay. Title, one input, error text, then Cancel and Create Project right-aligned.

### Components

| Component | Type | Label | State | Behaviour |
| --- | --- | --- | --- | --- |
| Title | `.modal-title` | Create a new project | static | — |
| Name | `input.input`, autofocus | placeholder "Project name" | default, focus, error, disabled while creating | Typing clears the error. Enter confirms. Escape cancels. **Gap:** no visible label |
| Error | `.error-message` | Project name cannot be empty | visible on empty submit | — |
| Cancel | `btn btn-secondary` | Cancel | default, disabled while creating | Clears the field and closes |
| Create | `btn btn-primary` | Create Project / Creating... | default, disabled while creating | Validates, then calls create |
| Overlay | `.modal-overlay` | — | — | Click closes |

### States

- **Empty:** Field empty on open.
- **Loading:** Field and both buttons disabled; primary reads "Creating...".
- **Error:** Empty or whitespace name shows the inline error, no request. **Gap:** a server failure sets "Failed to create project" on the page banner behind the overlay. The modal stays open with its field already cleared, so the admin sees no error and loses the typed name.
- **Success:** Modal closes and the app navigates to the new workspace.

### Interactions

Enter submits; Escape closes only while the input has focus. **Gap:** no `role="dialog"`, no focus trap.

### Validation

Trimmed name must be non-empty. The 255-character server limit is not enforced or explained in the UI.

## Screen: Project workspace

### Layout

Full viewport. Header 56px: "← Projects", editable title (`--text-xl`, 600), status badge, and on the right the Publish/Unpublish control. Optional publish error banner. Breadcrumb row "Projects > {name}". Body: 240px dark sidebar with Master Table, Tables, Users, Audit; main pane scrolls.

### Components

| Component | Type | Label | State | Behaviour |
| --- | --- | --- | --- | --- |
| Back | `.back-button` ghost | ← Projects | default, hover | Navigates to `/projects`. Has `title="Back to Projects"` |
| Title | `h1.workspace-title-text`, then `.workspace-title-input` | Project name | display, hover, editing | Click edits. Enter or blur saves. Escape restores. Blank trimmed name restores without a request. **Gap:** not keyboard reachable; no edit affordance besides hover fill |
| Status badge | `.status-badge` | Draft / Published / Closed | static | — |
| Publish / Unpublish | `btn` + variant, tooltip | see remaining-mvp ux.md | — | — |
| Breadcrumb | `a.breadcrumb-link`, separator, current | Projects > {name} | link, current | **Gap:** plain `<a href>` reloads the app |
| Sidebar item | `.sidebar-nav-item` | Master Table, Tables, Users, Audit | default, hover, active | Switches the main pane. Tables active on entry. **Gap:** no `aria-current`; section not in URL |
| Coming soon panel | bare `h2` + `p` | "{Section}" / "{Section} section — coming soon" | static | **Gap:** no padding or `.workspace-section` styling; text sits flush to the sidebar |

### States

- **Empty:** Not applicable. Section-level empty states belong to Tables.
- **Loading:** Unstyled "Loading..." `<p>` replaces the whole workspace. **Gap:** not `.loading-state`.
- **Error:** "Failed to load project" (or "Project not found") as a bare `<p>` and an unstyled native `<button>` "Back to Projects". **Gap:** not `error-banner` or `btn`. Any fetch failure, including a network error, shows the same copy.
- **Success:** Header, breadcrumb, sidebar, Tables section.
- **Rename failure:** **Gap:** the title silently reverts; no message.
- **After rename success:** **Bug:** the PATCH response has no `publish_conditions`, so a draft project's Publish turns primary and enabled until reload. See [remaining-mvp ux.md](../remaining-mvp/ux.md#as-built-reverse-engineered-2026-11-21).
- **Close:** the close API has no control on screen, by design in remaining-mvp.

### Interactions

Sidebar switching is instant and keeps no history. Reload returns to Tables.

### Validation

Title: trimmed non-empty. Same 255 limit gap as the modal.

## Design System References

- Card, Status badge, Modal (padded), Input, Inline edit, Button, Breadcrumbs, Sidebar nav, Empty state, Loading state, Error banner
- Patterns: Page shell, Dialog for a name

## Open UX questions

1. On a failed project load, should the empty state be hidden (as the spec says) and a Retry button offered?
2. Should create errors show inside the modal and keep the typed name?
3. Should a failed title rename show an error banner, matching table rename?
4. Should the workspace section be part of the URL (for example `/projects/:id/tables`) so reload and back keep it?
