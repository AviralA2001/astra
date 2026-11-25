# Projects — UX Spec

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Issue:** none recorded (reverse-engineered from the built product)
> **Feature spec:** [spec.md](spec.md)
> **Status:** Draft
> **Reverse-engineered:** 2026-11-21 from `apps/frontend/src/pages/projects/` and `App.tsx`
> **Updated:** 2026-11-26 after the remaining-mvp fix round (Close control, keyboard-reachable Publish reason, server messages)

This spec records what the code renders today, then marks each gap against the design system. Rows marked **Gap** are not built as the design system specifies. Publish, Unpublish, and the Closed badge are designed in [remaining-mvp ux.md](../remaining-mvp/ux.md); the keyboard behaviour of a blocked Publish and the Close control are recorded below.

## Screens

| Screen | Route | File |
| --- | --- | --- |
| Project list | `/projects` (and `/` redirects here) | `pages/projects/index.tsx` |
| New project modal | overlay on the list | `pages/projects/components/NewProjectModal.tsx` |
| Project workspace | `/projects/:id` | `pages/projects/workspace/ProjectWorkspace.tsx` |
| Close project dialog | overlay on the workspace | `pages/projects/components/CloseProjectModal.tsx` |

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
  workspace -->|Close Project, draft or published| closedlg[Close project dialog]
  closedlg -->|Cancel| workspace
  closedlg -->|Close Project succeeds| closedws[Workspace, Closed badge, no header actions]
  closedlg -->|request fails| closedlg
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

Full viewport. Header 56px: "← Projects", editable title (`--text-xl`, 600), status badge, and on the right (in `draft` and `published` only) a Close Project button then the Publish/Unpublish control, 8px apart (`.workspace-header-actions`). Optional publish error banner. Breadcrumb row "Projects > {name}". Body: 240px dark sidebar with Master Table, Tables, Users, Audit; main pane scrolls.

### Components

| Component | Type | Label | State | Behaviour |
| --- | --- | --- | --- | --- |
| Back | `.back-button` ghost | ← Projects | default, hover | Navigates to `/projects`. Has `title="Back to Projects"` |
| Title | `h1.workspace-title-text`, then `.workspace-title-input` | Project name | display, hover, editing | Click edits. Enter or blur saves. Escape restores. Blank trimmed name restores without a request. **Gap:** not keyboard reachable; no edit affordance besides hover fill |
| Status badge | `.status-badge` | Draft / Published / Closed | static | — |
| Close Project | `btn btn-secondary` | Close Project | default, disabled while any lifecycle request runs | Shown in `draft` and `published`; hidden in `closed`. Opens the close project dialog |
| Publish / Unpublish | `btn` + variant, tooltip | see remaining-mvp ux.md | — | — |
| Publish, blocked | `btn btn-secondary` with `aria-disabled="true"` | Publish | focusable, dimmed (`.btn[aria-disabled="true"]`), no hover change | Draft with unmet conditions. Stays in the tab order; click and Enter do nothing. Hover or keyboard focus opens the tooltip (`:focus-within`). `aria-describedby="publish-conditions"` gives screen readers the unmet lines |
| Breadcrumb | `a.breadcrumb-link`, separator, current | Projects > {name} | link, current | **Gap:** plain `<a href>` reloads the app |
| Sidebar item | `.sidebar-nav-item` | Master Table, Tables, Users, Audit | default, hover, active | Switches the main pane. Tables active on entry. **Gap:** no `aria-current`; section not in URL |
| Coming soon panel | bare `h2` + `p` | "{Section}" / "{Section} section — coming soon" | static | **Gap:** no padding or `.workspace-section` styling; text sits flush to the sidebar |

### States

- **Empty:** Not applicable. Section-level empty states belong to Tables.
- **Loading:** Unstyled "Loading..." `<p>` replaces the whole workspace. **Gap:** not `.loading-state`.
- **Error:** the server's message (for example "Project not found" on 404), else "Failed to load project", as a bare `<p>` and an unstyled native `<button>` "Back to Projects". **Gap:** not `error-banner` or `btn`. A network error shows the fallback copy.
- **Success:** Header, breadcrumb, sidebar, Tables section.
- **Rename failure:** the title reverts and the server's message shows in the `error-banner` below the header. **Gap:** a later successful rename does not clear that banner.
- **After rename success:** the PATCH response includes `publish_conditions`, so Publish keeps its blocked or ready state.
- **Closed:** the badge reads Closed and the header shows neither Close Project nor Publish / Unpublish.

### Interactions

Sidebar switching is instant and keeps no history. Reload returns to Tables.

### Validation

Title: trimmed non-empty. Same 255 limit gap as the modal.

## Screen: Close project dialog

Built in the fix round (tracker TASK-010). Opened from Close Project in the workspace header.

### Layout

`.modal-overlay` with `.modal-content` (`role="dialog"`, `aria-modal="true"`, labelled by the title). Header with the title, body with two lines and an error slot, footer with Cancel then the destructive confirm, right-aligned.

### Components

| Component | Type | Label | State | Behaviour |
| --- | --- | --- | --- | --- |
| Title | `h2.modal-title` | Close Project | static | `id="close-project-title"` |
| Question | `p` | Are you sure you want to close the project "{name}"? | static | — |
| Consequence | `p.text-warning.text-sm` | Closing removes access for every user. The project stays on your list as Closed. | static | — |
| Error | `.error-message`, `role="alert"` | Server message, else "Failed to close project" | visible after a failed request | — |
| Cancel | `btn btn-secondary`, autofocus | Cancel | default, disabled while closing | Clears the error and closes the dialog |
| Confirm | `btn btn-destructive` | Close Project / Closing... | default, disabled while closing | Calls `POST /projects/:id/close` |

### States

- **Empty:** Not applicable.
- **Loading:** Both buttons disabled; confirm reads "Closing...".
- **Error:** The dialog stays open and shows the server's message word for word (for example "Project is already closed"). This is the in-modal error pattern of operator question Q11, built and pending operator confirmation.
- **Success:** The dialog closes and the workspace reloads (briefly "Loading..."), then shows the Closed badge and no header actions.

### Interactions

Focus starts on Cancel. **Gap:** Escape and overlay click do nothing, and focus is not trapped, unlike the new project modal's Escape.

### Validation

None.

## Design System References

- Card, Status badge, Modal (padded), Input, Inline edit, Button, Breadcrumbs, Sidebar nav, Empty state, Loading state, Error banner
- Confirm dialog (destructive), Tooltip on a blocked button
- Patterns: Page shell, Dialog for a name

## Open UX questions

1. On a failed project load, should the empty state be hidden (as the spec says) and a Retry button offered?
2. Should create errors show inside the modal and keep the typed name?
3. ~~Should a failed title rename show an error banner, matching table rename?~~ **Built 2026-11-26:** yes, with the server message. Pending operator confirmation.
4. Should the workspace section be part of the URL (for example `/projects/:id/tables`) so reload and back keep it?
