# Master Table — UX Spec

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Issue:** [NQ-P3](https://app.notion.com/p/36a052c5da78814796c1cd0010999494)
> **Feature spec:** [spec.md](spec.md)
> **Status:** Draft — intent only, not yet implemented
> **Reverse-engineered:** 2026-11-21

## Implementation status

Not yet implemented. The workspace Master Table sidebar item renders a bare heading "Master Table" and "Master Table section — coming soon" (`ProjectWorkspace.tsx`). There is no master-table API module, page, or component in `apps/frontend/src`.

This file is a placeholder. The full UX spec (layout, type-dot colours, empty-state sentence, every state) is Phase 3a design work and needs its own design pass and operator approval before build. Nothing below is a design decision.

## Screens (intent, from spec.md)

| Screen | Spec requirement | Built |
| --- | --- | --- |
| Header toggle: Table / Configure, Table on entry | FR-NQP3-015 | No |
| Table view: read-only preview, routing column hidden, type dot per header, formula bar for formula columns | FR-NQP3-016 | No |
| Configure view: joins section (list, add, remove) and column builder (name, type, visibility and editability toggles, delete, drag reorder) | FR-NQP3-017, FR-NQP3-019 | No |
| Add column modal for the five types | FR-NQP3-018 | No |
| Save: validate, show each error, then POST | spec UI/UX item 5 | No |
| Empty configuration: empty-state pattern with Add column | spec UI/UX | No |

## Navigation Flow (intent)

```mermaid
flowchart TD
  sidebar[Workspace sidebar: Master Table] --> table[Table view]
  table -->|toggle| configure[Configure view]
  configure -->|toggle| table
  configure -->|Add column| modal[Add column modal]
  modal -->|Confirm or Cancel| configure
  configure -->|Save| validate{Validate}
  validate -->|errors| configure
  validate -->|valid| saved[POST saved]
```

## Design System References (expected)

Existing components the design should reuse: Toggle (first consumer), Modal (structured), Input, `.formula-input`, Combobox (type and source pickers), Data grid, Empty state, Loading state, Error banner, Button. New patterns the design will need to add to the design system first: segmented toggle (Table / Configure), type dot, draggable list row, formula bar.

## Open UX questions

1. Type-dot colours for the five types — the palette has only brand, success, error, warning; a fifth colour is needed.
2. Should leaving Configure with unsaved changes warn?
3. Where do validate errors appear: one banner list, or next to each column row?
