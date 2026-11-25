# Finish phases 1 and 2 — Feature Tracker

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Issue:** [NQ-PLAN](https://app.notion.com/p/36a052c5da78814796c1cd0010999494)
> **Status:** In Progress

---

## Phase Gates

### Phase 1 — Specs

- [x] `specs/features/remaining-mvp/spec.md`
- [x] `specs/features/remaining-mvp/ux.md`

### Phase 2 — Plans

- [x] `plans/features/remaining-mvp/coding-plan.md`
- [ ] `plans/features/remaining-mvp/test-plan.md` — waived by the operator on 2026-10-10. Do not write tests.

No infrastructure plan. This work stays on the existing app and database. It adds no cloud service.

---

## Build & Test

### Backend track

- [x] TASK-001 — Publish, unpublish, and close (@os-dev)
- [x] TASK-002 — Parse CSV with csv-parse and multer (@os-dev)
- [x] TASK-003 — Block delete when the master table references the table (@os-dev)

### Frontend track

- [x] TASK-004 — Publish control and closed badge (@os-dev)
- [x] TASK-005 — Rename a table from the tab label (@os-dev)

### Testing

Waived by the operator. No test tasks.

---

## Reverse-engineering review — 2026-11-21

Specs, architecture, and design were re-derived from the code at `dc0c69c` by @os-pm, @os-architect, and @os-ux; @os-tpm cross-checked them. The docs agree on every finding below. The specs record the deviations; no code was changed.

### Docs awaiting operator re-approval

- [ ] `specs/overview.md` — In Review (@os-pm)
- [ ] `specs/features/projects/spec.md` — In Review (@os-pm)
- [ ] `specs/features/tables/spec.md` — In Review (@os-pm)
- [ ] `specs/features/nq-p3-master-table/spec.md` — In Review, premise corrected (@os-pm)
- [ ] `specs/architecture.md` — In Review, ADR-005 to ADR-008 added (@os-architect)
- [ ] `specs/design-system.md` — In Review (@os-ux)
- [ ] `specs/features/projects/ux.md`, `tables/ux.md`, `nq-p3-master-table/ux.md` — Draft, new (@os-ux)
- `specs/features/remaining-mvp/spec.md` and `ux.md` stay Approved; "Implementation status" and "As built" sections were added.

### Blocker

- [ ] **BLK-001** — No migration creates `master_tables`, `master_rows`, `project_users`, `user_row_access`. Publish is always refused, so AC-NQPLAN-001/003/004/006/008 cannot be exercised, and the NQ-P3 premise fails. Owner of the decision: operator. Who writes the migrations is @os-pm (which feature) and @os-architect (schema).

### Deviations in delivered tasks (TASK-001 to TASK-005 stay checked; these are follow-ups)

- [ ] DEV-001 — FR-NQPLAN-005: `PATCH /projects/:id` returns no `publish_conditions`, so Publish becomes enabled after a rename (TASK-004).
- [ ] DEV-002 — FR-NQPLAN-005: the Publish tooltip is hover-only on a disabled button and cannot be reached by keyboard (TASK-004).
- [ ] DEV-003 — FR-NQPLAN-009: the UI shows "Failed to delete table", not the server's refusal message (TASK-003/005).
- [ ] DEV-004 — FR-NQPLAN-004: close has no UI; no client calls `POST /projects/:id/close` (TASK-004).
- [ ] DEV-005 — Unpublish/close and the `user_row_access` update are not in one transaction (TASK-001).

### Wider findings (not in NQ-PLAN scope; need triage)

- Security/ops: `.env.local` is tracked in git; table endpoints do not check org or project ownership; uploads have no size limit; the migration glob is `.ts`-only, so `start:prod` runs no migrations; build outputs (`apps/frontend/build/`, `packages/shared/dist/`, `tsconfig.tsbuildinfo`) are tracked.
- Correctness: malformed CSV or ids return 500; `parseFloat` reads "1,000" as 1; re-upload gives columns new ids; duplicate column names are allowed; row order is undefined; the table list omits `row_count`.
- UX/a11y: white text on the brand colour is about 1.7:1; modals have no dialog role or focus trap; modal errors show behind the overlay; Inter is never loaded; the page title is "React App"; `RenameTableModal` and the standalone Tables page are dead code.
- Minor doc gap: architecture.md lists three publish conditions that are always unmet; the specs list four ("Valid formulas" too). @os-architect should align them at re-approval.

### Fix round — 2026-11-26 (operator: "fix the bugs", migrations were missed)

Operator decisions: Q1 → the migrations were missed in phase 0; they are fixed here, not in NQ-P3. Q4 → deferred. Q7 → yes, names are unique. Q2, Q3, Q5, Q6, Q8 to Q14 remain open; follow-ups that depend on them are not in this round.

- [x] SPEC-001 — Record the decisions: migration ownership, the uniqueness rule, and Q4 deferred (@os-pm). Done 2026-11-26: tables/spec.md "Name uniqueness" (FR-TBL-001 to 005, AC-TBL-001 to 005) and remaining-mvp FR-NQPLAN-011 / AC-NQPLAN-010. The rule has been sent to @os-dev.
- [x] TASK-006 — Migrations for `master_tables`, `master_rows`, `project_users`, `user_row_access` (resolves BLK-001) (@os-dev). `1713000000003-CreateMasterAndAccess.ts`; the 42P01 fallback is removed. The operator committed part of this in 45de04d and 32fe20e.
- [x] TASK-007 — DEV-001: Publish state after a rename (@os-dev). PATCH returns `publish_conditions`.
- [x] TASK-008 — DEV-002: Publish tooltip reachable by keyboard (@os-dev). `aria-disabled` and `aria-describedby`.
- [x] TASK-009 — DEV-003: show the server's delete-refusal message (@os-dev). `api/errors.ts`; modal errors show inside the modal.
- [x] TASK-010 — DEV-004: Close project control in the UI (@os-dev). `CloseProjectModal.tsx`.
- [x] TASK-011 — DEV-005: lifecycle changes and the access update run in one transaction (@os-dev). Row lock on the project.
- [x] TASK-012 — 400, not 500, on malformed CSV, bad ids, or a missing project (@os-dev). `ParseUUIDPipe`; a missing project is 404.
- [x] TASK-013 — Table endpoints check org and project ownership (@os-dev)
- [x] TASK-014 — The table list and rename return `row_count` (@os-dev). Shared types are split into `Table` and `TableDetail`; `owner_id` is removed.
- [x] TASK-015 — Enforce unique table and column names (after SPEC-001) (@os-dev). Checked in app code only; whether to add a DB unique index is with @os-architect.
- [x] REV-001 — Check the migrations against architecture.md and update the doc (@os-architect). Verdict: 0003 is correct but incomplete, and changes are required. Recorded as ADR-009 (unique index for table names; row lock for column names) and ADR-010 (`master_rows.input_data` now). R13 blocks the NQ-P3 build until TASK-016 lands.
- [x] TASK-016 — Migration `1713000000004-MasterRowInputAndTableNameIndex.ts`: `master_rows.input_data`, dedupe existing table names, and add unique index `uq_tables_project_active_name`. Map 23505 to 409. Column rename and re-upload take a row lock (@os-dev). Backend `tsc` and `nest build` pass. Not yet run against a database. Resolves R13.
- [x] SPEC-002 — Sync the specs and UX docs to the fixes: the Close control and in-modal errors (@os-pm, @os-ux). Done. **The approved remaining-mvp spec.md scope changed: Close was added to the UI and taken out of Out of Scope, so the operator must re-review.** Q8 (transactions) and Q11 (in-modal errors) are built, pending operator confirmation.
- [x] TASK-017 — Follow-ups from the SPEC-002 review (@os-dev). Done: the new `hooks/useModalA11y.ts` covers four modals, the duplicate `.modal-error` rule is merged, and `isReferenced` is removed. Backend `tsc` (re-run by @os-tpm, exit 0), `nest build` and the frontend build pass. The work covered:
  - make re-upload and upload inserts transactional;
  - give the close dialog Escape, overlay click, a dialog role and a focus trap;
  - use the `modal-error` class;
  - clear the stale upload error;
  - clear the rename banner;
  - fix the dead `isReferenced` prop.

Verification: shared `tsc`, backend `tsc --noEmit` (re-run by @os-tpm, exit 0) and `nest build` pass; the frontend `react-scripts build` compiles. Tests are waived. One TS error remains in `TableDetail.tsx:96` (ag-grid `paginationPageSizeSelector`); it existed before this round. The builds rewrote the tracked build outputs (Q3 is still open).

### Open questions for the operator

Consolidated from @os-pm (P), @os-architect (A), and @os-ux (U):

1. (P/A) Which feature owns the four missing migrations: NQ-P3, or a phase-0 fix? → unblocks BLK-001
2. (A) Is `.env.local` meant to be in git?
3. (A) Should build outputs stop being tracked?
4. (P) What may a closed or published project still do: rename, edit tables, delete?
5. (P) Number columns: reject or keep values that `parseFloat` only partly reads ("1,000", "12abc")?
6. (P/U) Re-upload: keep column ids by name, block when referenced, and/or warn the user?
7. (P/U) Should table and column names be unique? (NQ-P3 formulas refer to columns by name.)
8. (P) Should lifecycle changes be transactional?
9. (P) Should publish reuse the full save-time formula validator?
10. (U) Brand colour: change it, or use a darker shade for text?
11. (U) Should modal errors show inside the modal, with server messages word for word?
12. (U) Should the workspace section go in the URL?
13. (U) Should a newly uploaded table become the selected tab?
14. (U) What colour for the fifth NQ-P3 type dot?

---

## Test Gate

- [ ] All acceptance criteria have a passing test
- [ ] No failing regression tests
- [ ] Operator ran the CI command and confirmed output
- [ ] Operator sign-off on test results

## Deploy Gate

- [ ] Dev environment deployed and smoke-checked
- [ ] Staging deployed and smoke-checked
- [ ] Observability alarms and monitors active
- [ ] Operator sign-off before production
