# Architecture

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Status:** In Review
> **Last approved by:** Aviral Agrawal <Avi.aviral2001@gmail.com> — 2026-10-10T11:49:36Z (previous revision; this revision re-derives the spec from code and needs re-approval)
> **Source:** Reverse-engineered from the codebase at commit `dc0c69c` plus the working tree. Revised 2026-11-26 (REV-001) against the NQ-PLAN fix round (TASK-006 to TASK-015) at `32fe20e` plus the working tree. Product constraints are in [overview.md](overview.md).

## Summary

Forma is a pnpm monorepo with three packages: a React client, a NestJS API, and a shared TypeScript package. The API stores projects, tables, rows, and the master-table and access relations (`master_tables`, `master_rows`, `project_users`, `user_row_access`) in PostgreSQL. CSV uploads are parsed in the API process and written as rows. They are not stored as files.

Deployment is intentionally not decided. No cloud provider, region, or compute model is selected until the product is ready to ship.

## Tech stack

| Concern | Decision | Why | Rejected |
| --- | --- | --- | --- |
| Frontend | React 18, TypeScript 4.9, React Router 6, Create React App (`react-scripts` 5) | Already the client. Routing is a short list of project screens. | A second frontend framework. |
| Tables UI | AG Grid Community 29 (`ag-grid-react`), Alpine theme | The tables screen is a read-only grid with sort, filter, and paging. | A hand-built table. |
| Styling | CSS custom properties in `apps/frontend/src/styles/` (`tokens.css`, `components.css`, `utilities.css`) plus per-page CSS | Tokens and components already exist. No utility-CSS compiler is in the app. | Introducing Tailwind for the current screens. |
| Backend | NestJS 9 on Express, TypeScript 4.7+ | Already the API. Modules match the two built features: `projects` and `tables`. | A second HTTP framework. |
| Validation | `class-validator` 0.13 via a global `ValidationPipe()` with default options | Create and rename bodies already use DTO decorators. | Ad-hoc checks only. |
| Database | PostgreSQL via `pg`, accessed through TypeORM 0.3 (`@nestjs/typeorm` 10) | Projects, tables, and rows are relational. Column definitions and cell values are JSONB. | A document database for the whole model. |
| Schema management | Hand-written SQL migrations in `apps/backend/src/migrations/`, `migrationsRun: true`, `synchronize` off | Schema changes are explicit and reviewed. See ADR-005. | `synchronize: true`. |
| Shared types | `packages/shared`, consumed as `@forma/shared` (`workspace:*`) | Client and API share project and table shapes. | Duplicating types in each app. |
| CSV ingest | In-memory multipart upload (`FileInterceptor('file')`, multer 2). Parsed with `csv-parse/sync` in `TablesService`. | The product stores rows, not the original file. | Object storage for the current feature. |
| Authentication | Not implemented. `DevAuthMiddleware` sets one `user_id` and one `org_id` on every request. | Sign-in is out of the built product. The API still scopes projects by `org_id`. | Pretending a real identity provider exists. |
| AI | None | The built product does not call a model. | Adding an AI dependency. |
| Secret management | Process environment variables (`DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`, `BACKEND_PORT`). No `.env` loader is wired in. | That is what `AppModule` and `main.ts` read. | A secrets manager before deployment exists. |
| Monitoring / observability | None beyond Nest `Logger` and `console.log` | Nothing is deployed. | An APM agent before deployment. |
| Testing | Jest config present in `apps/backend/package.json` and CRA test runner in the client. No test files exist. | Tooling only. | — |

## Infrastructure

Not selected. The repository has no cloud account, region, container image, CI workflow, or infrastructure-as-code.

| Topic | Decision |
| --- | --- |
| Cloud provider | None. Decide at deploy time. |
| Region | None. |
| Compute model | None. Serverless, containers, and VMs are all still open. |
| Networking | The client calls the API directly at the hard-coded `http://localhost:3001`. CORS allows only `http://localhost:3000` with `credentials: true` (`main.ts`). |
| CI/CD | None. `.github/` holds only Copilot instructions. |
| Environments | One (local). Configuration comes from environment variables. Separate staging and production are not defined. |
| Database hosting | PostgreSQL. Connection settings come from the environment; defaults are `localhost:5432`, `postgres`/`postgres`, database `forma`. Requires `gen_random_uuid()` (PostgreSQL 13+ or `pgcrypto`). |
| File storage | None. CSV bytes live only for the request that parses them. |
| Email, queue, search, cache, CDN, monitoring | None. |

## Monorepo layout

| Path | Package | Role |
| --- | --- | --- |
| `/package.json` | `forma` (private) | `build` and `start` run `pnpm -r`. |
| `/pnpm-workspace.yaml` | — | Workspaces `apps/*`, `packages/*`. |
| `apps/backend` | `backend` | NestJS API. |
| `apps/frontend` | `frontend` | CRA React client. |
| `packages/shared` | `@forma/shared` | Shared types. `main: dist/index.js`, `types: dist/index.d.ts`. |
| `docs/` | — | Pre-OneSquad design notes (`database.md`, `functions.md`, …). Not authoritative; `specs/` wins on conflict. |
| `specs/`, `plans/`, `.onesquad/` | — | OneSquad specs, plans, and process files. |

## Components

| Component | Responsibility |
| --- | --- |
| `apps/frontend` | Project list, project workspace, tables grid, API client modules `api/projects.ts` and `api/tables.ts`. |
| `apps/backend` | HTTP API. `ProjectsModule` and `TablesModule`. Global validation. Auth stand-in middleware on every route. |
| `packages/shared` | Shared TypeScript types. |
| PostgreSQL | `projects`, `tables`, `rows`, `master_tables`, `master_rows`, `project_users`, `user_row_access`. Migrations in `apps/backend/src/migrations/`. `migrationsRun` is true. |

Empty directories `master-table`, `users`, `formula`, and `workflow` are not components yet. They have no code. [NQ-P3](features/nq-p3-master-table/spec.md) specifies the master-table API and the formula engine on the current stack. It does not add a data store, a provider, or an external integration.

### Backend module structure

| Module | Files | Notes |
| --- | --- | --- |
| `AppModule` (`app.module.ts`) | TypeORM root config, imports `ProjectsModule`, `TablesModule`; applies `DevAuthMiddleware` to `*` | Entities registered explicitly: `Project`, `Table`, `Row`. The four master/access tables have no entity; they are reached only through raw SQL. |
| `ProjectsModule` | `projects.controller.ts`, `projects.service.ts`, `projects.repository.ts`, `publish-conditions.ts`, `dto/`, `entities/project.entity.ts` | Imports `TypeOrmModule.forFeature([Project])` but the repository builds its own `Repository` from the injected `Connection`. Exports `ProjectsService`. |
| `TablesModule` | `tables.controller.ts`, `tables.service.ts`, `tables.repository.ts`, `types.ts`, `dto/`, `entities/{table,row}.entity.ts` | No `forFeature`; the repository uses the injected `Connection`. It reads the `Project` repository directly for the ownership check (`projectExists(projectId, orgId)`). Imports `masterTableReferences` from `projects/publish-conditions.ts` directly (cross-module file import, not a Nest dependency). |
| `common/` | `dev-auth.middelware.ts` (sic), `decorators/current-user.decorator.ts` | `@CurrentUser()` returns `req.user`. |

Layering is controller → service → repository. Repositories wrap TypeORM `Repository<T>`; `ProjectsService` and `TablesRepository` also issue raw SQL through `Connection.query` / `EntityManager.query` against `master_tables`, `master_rows`, `project_users`, and `user_row_access`. Errors from that SQL propagate; nothing is swallowed (ADR-007 is closed).

## Data model

Authoritative source is the migrations. Entities are the TypeORM view of the same tables.

### `projects`

| Column | Migration | Entity | Notes |
| --- | --- | --- | --- |
| `project_id` | `UUID PK DEFAULT gen_random_uuid()` | `@PrimaryGeneratedColumn('uuid')` | |
| `name` | `VARCHAR(255) NOT NULL` | `varchar(255)` | |
| `org_id` | `UUID NOT NULL`, index `idx_projects_org_id` | `uuid`, same index | Tenant key. |
| `status` | `VARCHAR(20) DEFAULT 'draft'` (nullable) | `varchar(20)`, union `draft\|published\|closed\|deleted` | `deleted` is in the entity type only; no code writes it. Shared/DTO types omit it. |
| `created_by` | `UUID NULL` (added in `…0002`) | `uuid` nullable | Never written. |
| `created_at`, `updated_at` | `TIMESTAMP DEFAULT NOW()` (nullable) | `CreateDateColumn` / `UpdateDateColumn` | Timestamp without time zone. |

### `tables`

| Column | Migration | Entity | Notes |
| --- | --- | --- | --- |
| `table_id` | `UUID PK DEFAULT gen_random_uuid()` | PK uuid | |
| `project_id` | `UUID REFERENCES projects ON DELETE CASCADE` (nullable), index `idx_tables_project_id` | `uuid` (non-null in entity) | No TypeORM relation declared; FK exists only in SQL. |
| `name` | `VARCHAR(255) NOT NULL` | `@Column()` (`varchar`, no length) | Length drift, harmless while `synchronize` is off. |
| `columns` | `JSONB NOT NULL` | `jsonb DEFAULT []` | Array of `{ column_id: uuid, name, data_type: 'text'\|'number' }`. |
| `status` | `VARCHAR(20) NOT NULL DEFAULT 'active'` (added in `…0002`) | `varchar` default `active` | `active` \| `deleted` (soft delete). |
| `created_at`, `updated_at` | `TIMESTAMP NOT NULL DEFAULT NOW()` (tightened in `…0002`) | Create/Update date columns | |

### `rows`

| Column | Migration | Entity | Notes |
| --- | --- | --- | --- |
| `row_id` | `UUID PK DEFAULT gen_random_uuid()` | PK uuid | |
| `table_id` | `UUID REFERENCES tables ON DELETE CASCADE` (nullable), index `idx_rows_table_id` | `uuid` | No TypeORM relation declared. |
| `data` | `JSONB NOT NULL` | `jsonb DEFAULT []` | Object keyed by `column_id`. Entity default `[]` is an array while the value is an object. |
| `created_by` | `UUID NULL` (added in `…0002`) | nullable uuid | Never written. |
| `status` | `VARCHAR(20) NOT NULL DEFAULT 'active'` (added in `…0002`) | `varchar` default `active` | `active` \| `deleted`. |
| `created_at`, `updated_at` | `TIMESTAMP NOT NULL DEFAULT NOW()` | Create/Update date columns | `updated_at` added in `…0002`. |

Relations: `projects 1—* tables 1—* rows`, enforced by SQL foreign keys with `ON DELETE CASCADE`. Entities declare no `@ManyToOne`/`@OneToMany`. Entities also declare `@Index('tables_pkey')` and `@Index('rows_pkey')`, which collide in name with the primary-key constraints; harmless only because `synchronize` is off.

### Master and access tables (`1713000000003-CreateMasterAndAccess.ts`)

No entity exists for these four tables. Code reaches them only through raw SQL. All four use `TIMESTAMP` (no time zone) `NOT NULL DEFAULT NOW()` for `created_at`/`updated_at`, like `tables` and `rows`. `status` columns are `VARCHAR(20) NOT NULL DEFAULT 'active'` with no `CHECK`, matching the existing tables.

**`master_tables`** — one per project ([NQ-P3](features/nq-p3-master-table/spec.md) Data Model).

| Column | Definition | Read by |
| --- | --- | --- |
| `master_id` | `UUID PK DEFAULT gen_random_uuid()` | `inactivateRowAccess` join |
| `project_id` | `UUID NOT NULL REFERENCES projects ON DELETE CASCADE`, index `idx_master_tables_project_id` | publish conditions, table-delete guard, row-access inactivation |
| `columns` | `JSONB NOT NULL DEFAULT '[]'` | publish conditions, table-delete guard |
| `joins` | `JSONB NOT NULL DEFAULT '[]'` | table-delete guard |
| `status` | `active` \| (future) other | every read filters `status = 'active'` |

Partial unique index `uq_master_tables_active_project ON master_tables(project_id) WHERE status = 'active'` enforces FR-NQP3-001 (one active master table per project).

**`master_rows`** — workflow records on a master table.

| Column | Definition | Notes |
| --- | --- | --- |
| `master_row_id` | `UUID PK DEFAULT gen_random_uuid()` | |
| `master_id` | `UUID NOT NULL REFERENCES master_tables ON DELETE CASCADE`, index `idx_master_rows_master_id` | |
| `input_data` | **Required, not yet in the schema** — `JSONB NOT NULL DEFAULT '{}'`, object keyed by master `column_id` for `user_input` and `lookup` values | See ADR-010. NQ-P3 resolve reads it and NQ-P3 adds no migration, so it ships under NQ-PLAN in `1713000000004`. |
| `status` | `active` default | |

`created_by` (in `docs/database.md`) is deferred: there is no `users` table to reference and nothing writes it.

**`project_users`** — membership of a user in a project.

| Column | Definition | Notes |
| --- | --- | --- |
| `project_user_id` | `UUID PK DEFAULT gen_random_uuid()` | |
| `project_id` | `UUID NOT NULL REFERENCES projects ON DELETE CASCADE`, index `idx_project_users_project_id` | The index is redundant with the leading column of the unique constraint below; harmless. |
| `user_id` | `UUID NOT NULL`, **no FK** | There is no `users` table (ADR-004). Add the FK in the migration that creates `users`. |
| `role` | `VARCHAR(20) NOT NULL DEFAULT 'project_user'` | Publish counts `role = 'project_user'`. |
| `status` | `active` default | Publish counts `status = 'active'`. |

Unique constraint `uq_project_users_project_user (project_id, user_id)`. No API writes this table yet, so "At least one user" stays unmet on any database built from the repo.

**`user_row_access`** — which user holds which master row.

| Column | Definition | Notes |
| --- | --- | --- |
| `access_id` | `UUID PK DEFAULT gen_random_uuid()` | `docs/database.md` calls it `id`; the migration wins. |
| `master_row_id` | `UUID NOT NULL REFERENCES master_rows ON DELETE CASCADE` | Lookups by row use the unique constraint below (leading column). |
| `user_id` | `UUID NOT NULL`, **no FK**, index `idx_user_row_access_user_id` | Same reason as `project_users.user_id`. |
| `status` | `active` default; unpublish and close write `inactive` | |

Unique constraint `uq_user_row_access_row_user (master_row_id, user_id)`. `is_visible`/`is_editable` from `docs/database.md` are deferred to the feature that writes access rows.

Relations: `projects 1—* tables 1—* rows`; `projects 1—0..1(active) master_tables 1—* master_rows 1—* user_row_access`; `projects 1—* project_users`. Every FK cascades on delete, so a project hard delete removes all seven tables' rows for that project.

### Publish conditions

`unmetPublishConditions` in `projects/publish-conditions.ts` returns the unmet subset of these five names, in this order (FR-NQPLAN-006, FR-NQP3-021):

1. **At least one table** — at least one `tables` row in the project with `status = 'active'`.
2. **At least one column** — the project's active `master_tables` row exists and `columns` has at least one item.
3. **At least one user** — at least one `project_users` row with `role = 'project_user'` and `status = 'active'`.
4. **Valid formulas** — an active master table exists; every `formula` column has a non-blank `name` and non-blank `formula`; and the graph of formula columns referencing other formula columns by whole-token name has no cycle. Unknown names and syntax are not checked here.
5. **Valid routing config** — exactly one column has `type = 'routing'`.

Which of these can be met today depends on data, not code: conditions 2, 4, and 5 need NQ-P3's master-table save, and condition 3 needs a feature that writes `project_users`. Missing relations are no longer treated as empty; a missing table is now a 500 (ADR-007 closed).

### Migrations

Four migrations, run in timestamp order on boot.

| File | Effect |
| --- | --- |
| `1713000000000-CreateProjects.ts` | `projects` + `idx_projects_org_id`. |
| `1713000000001-CreateTables.ts` | `tables`, `rows`, their FKs and indexes. |
| `1713000000002-AlignEntityColumns.ts` | Adds `projects.created_by`, `tables.status`, `rows.created_by`, `rows.status`, `rows.updated_at`; makes `tables`/`rows` timestamps and status `NOT NULL`. `down` drops the added columns but does not relax the `NOT NULL` changes. |
| `1713000000003-CreateMasterAndAccess.ts` | `master_tables`, `master_rows`, `project_users`, `user_row_access`, their FKs, indexes, and unique constraints. All DDL is `IF NOT EXISTS`; `down` drops in reverse dependency order with `IF EXISTS`. Committed in `45de04d`. |
| `1713000000004-…` (**required, not yet written**) | Adds `master_rows.input_data` (ADR-010) and the active-table name unique index (ADR-009). Must be a new file because `…0003` is committed and may already have run. |

## API surface

Base URL `http://localhost:${BACKEND_PORT:-3001}`. No global prefix, no versioning. All routes pass through `DevAuthMiddleware`. Responses are plain JSON; errors use Nest's default `{ statusCode, message, error }` shape. The global `ValidationPipe` has no `whitelist`/`forbidNonWhitelisted`/`transform`, so unknown body fields are accepted and ignored.

Every path id (`:id`, `:projectId`, `:tableId`, `:columnId`) goes through `ParseUUIDPipe`, so a non-UUID id is a 400 before any SQL runs. Ownership is checked in the service, not the controller, and a miss is always **404**, never 403, so the API does not reveal whether an id exists in another organisation.

| Status | When |
| --- | --- |
| 400 | Non-UUID path id; DTO validation; blank name after trim; malformed or empty CSV; wrong lifecycle state; unmet publish conditions; table referenced by the master table. |
| 404 | `Project not found` when the project is not in the caller's `org_id`; `Table not found` when the table is not active in that project; `Column not found`. |
| 409 | `A table named "{name}" already exists in this project`; `A column named "{name}" already exists in this table` (FR-TBL-005). |

### Projects (`ProjectsController`, `/projects`)

| Method | Path | Body (validation) | Behaviour | Response |
| --- | --- | --- | --- | --- |
| POST | `/projects` | `CreateProjectDto { name: string, 1–255 }` | Insert with caller `org_id`, `status='draft'`. | `ProjectResponseDto` |
| GET | `/projects` | — | All projects for `org_id`, newest first. Includes `closed`. | `ProjectResponseDto[]` (no `publish_conditions`) |
| GET | `/projects/:id` | — | 404 if not in org. Computes unmet publish conditions. | `ProjectResponseDto` with `publish_conditions` |
| PATCH | `/projects/:id` | `UpdateProjectDto { name?: string, 1–255 }` | 404 if not in org. Renames. Allowed in any status. | `ProjectResponseDto` with `publish_conditions` |
| DELETE | `/projects/:id` | — | 404 if not in org; 400 if `published`. Hard delete; SQL cascade removes every dependent row. | 200, empty |
| POST | `/projects/:id/publish` | — | Transaction. 400 unless `draft`; 400 `{ statusCode, message, conditions[] }` if any condition is unmet. | `ProjectResponseDto`, `publish_conditions: []` |
| POST | `/projects/:id/unpublish` | — | Transaction. 400 unless `published`. Sets the project's `user_row_access` rows `inactive`, then status `draft`. | `ProjectResponseDto` with recomputed `publish_conditions` |
| POST | `/projects/:id/close` | — | Transaction. 400 if already `closed`. Sets `user_row_access` `inactive`, then status `closed`. | `ProjectResponseDto`, `publish_conditions: []` |

Lifecycle transactions (`publish`, `unpublish`, `close`) open with `findOneForUpdate` (`SELECT … FOR UPDATE` via TypeORM `pessimistic_write`) on the project row, so concurrent lifecycle calls on one project serialise. The publish-condition reads and the access update run on the same `EntityManager`. Create, rename, and delete are single statements outside a transaction.

`ProjectResponseDto`: `project_id`, `name`, `org_id`, `status`, `publish_conditions?`, `created_at`, `updated_at`. Conditions are described under Data model → Publish conditions.

### Tables (`TablesController`, `/projects/:projectId/tables`)

Every handler first checks that `:projectId` belongs to the caller's `org_id` (404 `Project not found`). Handlers with `:tableId` then load the table by `table_id` **and** `project_id` with `status = 'active'` (404 `Table not found`), so a table id from another project cannot be read or changed.

| Method | Path | Body | Behaviour | Response |
| --- | --- | --- | --- | --- |
| POST | `/upload` | multipart, field `file`, name must end `.csv` | 400 on malformed CSV (`Malformed CSV: …`), no header, or no data rows. Table name = filename without `.csv`, trimmed. 409 if an active table in the project has the same name ignoring case and outer spaces (FR-TBL-001). Headers deduplicated case-insensitively with `_N` (FR-TBL-003). Rows inserted one `save` at a time. | `TableResponseDto` |
| GET | `/` | — | Active tables for the project, newest first. `row_count` from one grouped `COUNT(*)` over active rows. | `TableResponseDto[]` |
| GET | `/:tableId` | — | | `TableDetailResponseDto` |
| PATCH | `/:tableId` | `RenameTableDto { new_name: string, 1–255 }` | Trimmed; 400 if blank; 409 on a clash with another active table. Same name in a different case is allowed. | `TableResponseDto` with `row_count` |
| PATCH | `/:tableId/columns/:columnId` | `RenameColumnDto { new_name: string, 1–255 }` | 404 if column missing. Trimmed; 400 if blank; 409 on a clash with another column of the table. Rewrites `columns` JSON (read-modify-write, no lock). | `TableDetailResponseDto` |
| DELETE | `/:tableId` | — | 400 if referenced by an active master table's columns (`source_table_id`, `lookup_table_id`) or joins (`base_table_id`, `join_table_id`). Soft-deletes table, then rows (two statements, no transaction). | 200, empty |
| POST | `/:tableId/reupload` | multipart `file`, `.csv` | Same parse rules as upload. Name kept and not checked. Regenerates all columns with new `column_id`s, soft-deletes old rows, inserts new ones (no transaction). | `TableDetailResponseDto` |

`TableResponseDto`: `table_id`, `name`, `column_count`, `row_count`, `created_at`. `TableDetailResponseDto`: `table_id`, `name`, `columns[]`, `rows[]` (full `Row` entities, so `table_id`, `status`, timestamps also leak through). Table writes do not check project status, so tables in `published` or `closed` projects can still be uploaded, renamed, re-uploaded, and deleted. `UploadTableDto` is still unused.

## Shared package contract

`packages/shared/src/index.ts` exports `ProjectStatus`, `Project`, `User`, `TableColumn`, `Table`, `TableRow`, `TableDetail`. Only the frontend imports it (`api/projects.ts`, `api/tables.ts`); the backend declares the dependency but defines its own copies in `tables/types.ts` and DTOs.

| Type | Matches | Notes |
| --- | --- | --- |
| `Project` | `ProjectResponseDto` | `org_id` required, `owner_id` removed, `publish_conditions?`, timestamps `string`. |
| `ProjectStatus` | DTO union | Omits `deleted` (entity only; nothing writes it). |
| `Table` | `TableResponseDto` (list, upload, rename) | `table_id`, `name`, `column_count`, `row_count`, `created_at: string`. |
| `TableDetail` | `TableDetailResponseDto` (detail, column rename, re-upload) | `table_id`, `name`, `columns`, `rows`. |
| `TableColumn`, `TableRow` | backend `tables/types.ts` | Same shape. |
| `User` | nothing | `{ id: number; name }`; dead type. |

The client aliases `TableResponse = Table` and `TableDetailResponse = TableDetail` in `api/tables.ts`. `packages/shared/dist/index.d.ts` has been rebuilt to match `src/` in the working tree.

Resolution: the client bundles `@forma/shared` through its `main` (`dist/`), while the backend's `start:dev` maps it to `src/` via `tsconfig` `paths`. The compiled backend (`start:prod`) would resolve `dist/`. `dist/` must therefore be rebuilt after any change to `src/` (see ADR-008).

## Frontend architecture

| Concern | Implementation |
| --- | --- |
| Entry | `src/index.tsx` → `React.StrictMode` → `App`. |
| Routing | `BrowserRouter`: `/` → redirect `/projects`; `/projects` → `ProjectsPage`; `/projects/:id` → `ProjectWorkspace`. No 404 route. |
| Workspace | `ProjectWorkspace` loads the project, shows status badge, inline rename, publish/unpublish button, and unmet `publish_conditions`. Sidebar sections `tables`, `master-table`, `users`, `audit` are local state, not routes; only `tables` renders real content (`<TablesPage project={project} />`). |
| Tables | `pages/tables/index.tsx` (`TablesPage`) owns list, selection, upload/reupload, rename, delete, and modals; `TableDetail` renders AG Grid. It reads a `:projectId` route param that no route defines and falls back to the prop. |
| State | Component-local `useState`/`useEffect`/`useCallback`. No global store, context, or data-fetching cache. |
| API client | `src/api/projects.ts`, `src/api/tables.ts`: thin `fetch` wrappers, base URL hard-coded `http://localhost:3001`, no credentials. Non-2xx goes through `api/errors.ts` `throwApiError`, which throws an `ApiError` carrying the server `message`, `status`, and `conditions`. `projectsApi.closeProject` exists and is used by `CloseProjectModal`. |
| Types | `@forma/shared` for `Project`, `Table`, `TableDetail`, `TableColumn`, `TableRow`; `TableResponse`/`TableDetailResponse` in `api/tables.ts` are aliases of the shared types. |
| Build | `react-scripts build` → `apps/frontend/build/`. Dev server on port 3000. |

## Communication

```mermaid
graph TD
  Browser[React client :3000]
  API[NestJS API :3001]
  DB[(PostgreSQL :5432)]
  Shared[[@forma/shared types]]
  Browser -->|fetch JSON and multipart CSV| API
  API -->|TypeORM + raw SQL| DB
  Shared -.compile time.-> Browser
  Shared -.compile time.-> API
```

The client uses `fetch`. Project and table calls send no credentials. The middleware attaches the principal before the controller runs.

## Data flow

```mermaid
sequenceDiagram
  participant Admin
  participant Client
  participant API
  participant DB
  Admin->>Client: Create project
  Client->>API: POST /projects
  API->>DB: Insert projects row status draft
  DB-->>Client: Project
  Admin->>Client: Upload CSV
  Client->>API: POST /projects/:id/tables/upload
  API->>API: Parse header and rows in memory
  API->>DB: Insert tables row, then one insert per row
  DB-->>Client: Table summary
  Admin->>Client: Open table
  Client->>API: GET /projects/:id/tables/:tableId
  API->>DB: Load active table and active rows
  DB-->>Client: Columns and rows
  Admin->>Client: Publish
  Client->>API: POST /projects/:id/publish
  API->>DB: BEGIN, lock project row
  API->>DB: Count tables, read master_tables, count project_users
  API->>DB: Set status published, COMMIT (or ROLLBACK)
  API-->>Client: 400 with unmet conditions, or published project
```

Cell values are a JSON object on each row, keyed by `column_id`. Re-upload marks existing rows deleted and inserts new ones. Delete marks the table and its rows deleted. Project delete removes the project row and the FKs cascade to every dependent table. Publish, unpublish, and close each run in one transaction with the project row locked. Upload, re-upload, and table delete are still multi-statement writes outside a transaction (R7).

## Authentication flow

```mermaid
sequenceDiagram
  participant Client
  participant Middleware
  participant Handler
  Client->>Middleware: Any API request
  Middleware->>Middleware: Set user_id and org_id
  Middleware->>Handler: Request with that user
  Handler->>Handler: Check project is in org_id, table is in project
```

There is no login, session, or token. The stand-in principal is `user_id 00000000-0000-0000-0000-000000000002`, `org_id 00000000-0000-0000-0000-000000000001`. Project and table handlers both scope by that `org_id`: a project outside it, or a table outside the project in the path, is a 404. There is no per-user or per-role check (`project_users.role` is not consulted for admin actions). Both controllers still declare an unused `PLACEHOLDER_org_id` constant.

## External integrations

| System | Use |
| --- | --- |
| None | The built product does not call a third-party API. |

AG Grid and the fonts named in CSS are frontend libraries and font stacks, not runtime integrations.

## Configuration and environment

| Variable | Read by | Default |
| --- | --- | --- |
| `DB_HOST` | `AppModule` | `localhost` |
| `DB_PORT` | `AppModule` | `5432` |
| `DB_USERNAME` | `AppModule` | `postgres` |
| `DB_PASSWORD` | `AppModule` | `postgres` |
| `DB_NAME` | `AppModule` | `forma` |
| `BACKEND_PORT` | `main.ts` | `3001` (not in `.env.example`) |
| `NODE_ENV` | `nodemon.json`, CRA | `development` |

The backend has no `dotenv` or `@nestjs/config`; variables must be exported in the shell. `.env.example` and `.env.local` at the repo root are both tracked; `.gitignore` ignores only `.env`. The frontend reads no `REACT_APP_*` variables.

## Build and run

| Task | Command |
| --- | --- |
| Install | `pnpm install` |
| Build all | `pnpm build` (shared `tsc` → `dist/`, backend `nest build` → `apps/backend/dist/`, frontend → `apps/frontend/build/`) |
| Backend dev | `pnpm --filter backend start:dev` (ts-node) or `start:watch` (nodemon). Runs pending migrations on boot. |
| Backend prod | `pnpm --filter backend start:prod` (`node dist/main`). See Risks: migration glob points at `src/migrations/*.ts`. |
| Frontend dev | `pnpm --filter frontend start` (port 3000) |
| Root `start` | `pnpm -r start` runs every package's `start`; backend `start` is `nest start` (compiles first). |

## Decisions

### ADR-001 — Keep the current three-package shape

**Status:** Accepted, already in the repo.

The client, API, and shared types stay separate workspaces. Feature code for projects and tables stays inside the matching Nest module and the matching React pages. New product areas get a new module when they are built, not a folder of unused files.

### ADR-002 — PostgreSQL is the system of record

**Status:** Accepted, already in the repo.

Projects are rows. A table's columns are JSON on the table. A row's cells are JSON on the row, keyed by column id. The API does not keep a second store for CSV contents.

### ADR-003 — Do not choose deployment yet

**Status:** Accepted as a deferral.

The operator will deploy after the product work is further along. This spec does not pick a provider, region, or compute model. When deployment starts, `@os-architect` supersedes this ADR with a new one. Until then, `@os-devops` has nothing to provision.

### ADR-004 — Authentication stays a single stand-in principal

**Status:** Accepted for the current build only.

Every request is one user in one organisation. Projects are filtered by that `org_id`. Replacing this is a future feature with its own spec. Do not add a provider inside unrelated work.

### ADR-005 — Schema changes ship as hand-written migrations run on boot

- **Status:** Accepted, already in the repo.
- **Context:** Entities and SQL had drifted; `AlignEntityColumns` was added to reconcile them.
- **Decision:** Every schema change is a new timestamped file in `apps/backend/src/migrations/` using raw SQL. `migrationsRun: true`; `synchronize` stays off. Entities must match the migrations, and the migration is authoritative.
- **Reasoning:** Explicit, reviewable DDL; no surprise column drops from `synchronize`.
- **Rejected alternatives:** `synchronize: true` (destructive, unreviewed); TypeORM-generated migrations (no DataSource CLI config exists).
- **Consequences:** Any feature that reads a new relation (e.g. NQ-P3 `master_tables`) must add its migration. Migrations are loaded by a `.ts` glob, which only works under ts-node.

### ADR-006 — Soft delete for tables and rows, hard delete for projects

- **Status:** Accepted, already in the repo.
- **Context:** Re-upload must replace rows; deleted tables may be referenced historically.
- **Decision:** `tables.status` and `rows.status` move to `deleted`; reads filter `status = 'active'`. Projects are hard-deleted (only when not `published`) and the SQL cascade removes their tables and rows.
- **Reasoning:** Matches the tables spec's retained-history intent and the projects spec's delete rule.
- **Rejected alternatives:** Hard-delete rows on re-upload; a `deleted` project status (present in the entity type but unused).
- **Consequences:** Soft-deleted rows accumulate with no purge. Project delete destroys that history.

### ADR-007 — Tolerate not-yet-created relations in publish and delete checks

- **Status:** Closed 2026-11-26 (REV-001). `1713000000003-CreateMasterAndAccess.ts` creates the four relations and the `42P01` catch has been removed from `ProjectsService` and `TablesRepository`. The text below is kept for history.
- **Context:** Publish conditions and the table-delete guard depend on `master_tables`, `master_rows`, `project_users`, and `user_row_access`, which no migration creates yet.
- **Decision:** Raw SQL against those relations catches SQLSTATE `42P01`, logs, and treats the relation as empty. Any other error is rethrown.
- **Reasoning:** Lets phases 1–2 ship before phase 3+ schema exists.
- **Rejected alternatives:** Creating placeholder tables early; feature flags.
- **Consequences:** Publish is impossible until those tables exist. Every `GET /projects/:id` logs an error per missing relation. Remove the catch once the migrations exist so real errors are not masked.
- **Closure:** Done. A missing relation is now an ordinary 500, which is correct: it means migrations did not run.

### ADR-008 — `@forma/shared` is consumed through its built `dist/`

- **Status:** Accepted, already in the repo; see open decision on committing `dist/`.
- **Context:** `package.json` `main`/`types` point at `dist/`. CRA cannot compile TypeScript outside `src/`.
- **Decision:** The client and compiled backend resolve `dist/`; backend dev uses a `paths` alias to `src/`.
- **Reasoning:** Works with CRA without ejecting.
- **Rejected alternatives:** Pointing `main` at `src/index.ts` (breaks CRA); duplicating types.
- **Consequences:** Edits to `shared/src` are invisible to the client until `pnpm --filter @forma/shared build`. Backend dev and prod can see different type versions.

### ADR-009 — Enforce active table-name uniqueness in the database; serialise column rename with a row lock

- **Status:** Accepted 2026-11-26 (REV-001). Not yet built.
- **Context:** FR-TBL-001 to FR-TBL-005 are enforced by a check-then-write in `TablesService` (`findActiveTableByName`, then `createTable`/`updateTableName`). Two concurrent uploads of `sales.csv`, or an upload racing a rename, both pass the check and both write. Column names live inside the `tables.columns` JSONB array, so column rename is a read-modify-write of that array with no lock; two renames (or a rename and a re-upload) can lose an update or produce a duplicate.
- **Decision:**
  1. Tables: migration `1713000000004` adds `CREATE UNIQUE INDEX IF NOT EXISTS uq_tables_project_active_name ON tables (project_id, lower(btrim(name))) WHERE status = 'active'`. Before creating it, the migration renames any existing active duplicates (all but the earliest `created_at` per group) to `{name}_{n}` using the FR-TBL-003 suffix rule, so boot cannot fail on old data. `TablesService` keeps the pre-check for the friendly message and also maps PostgreSQL `23505` on that index to the same 409 `A table named "{name}" already exists in this project`.
  2. Columns: no index (JSONB array elements cannot carry a unique index without a separate columns table). `renameColumn` and `reuploadTable` run in a transaction that first loads the table with `pessimistic_write` (`SELECT … FOR UPDATE`, the same pattern as `ProjectsRepository.findOneForUpdate`) and re-runs the clash check under the lock.
- **Reasoning:** The database is the only place that can close the upload race. The pre-check alone is a known TOCTOU bug. Column rename is per-table, so a row lock on that table is sufficient and cheap.
- **Rejected alternatives:** App-level check only (races); an advisory lock per project (works but invisible in the schema); normalising columns into their own table now (large change for one constraint).
- **Consequences:** Index expression and code must agree: code stores trimmed names and compares `LOWER(TRIM(name))`; the index uses `lower(btrim(name))`. Soft-deleted tables are outside the predicate, so a deleted name can be reused (AC-TBL-001).

### ADR-010 — `master_rows.input_data` ships now, under NQ-PLAN

- **Status:** Accepted 2026-11-26 (REV-001). Not yet built.
- **Context:** `1713000000003` creates `master_rows` with only ids, `status`, and timestamps. NQ-P3 resolve and lookup read "the master row's `input_data`" for lookup values, and NQ-P3 states it adds no migration (Open question 1, resolved). `docs/database.md` defines `input_data JSONB NOT NULL DEFAULT '{}'`.
- **Decision:** Migration `1713000000004` adds `ALTER TABLE master_rows ADD COLUMN IF NOT EXISTS input_data JSONB NOT NULL DEFAULT '{}'::jsonb`. Shape: object keyed by master-table `column_id`, holding `user_input` and `lookup` values only; mapped and formula values are never stored. `down` drops the column. `created_by` stays deferred until a `users` table exists.
- **Reasoning:** Without it NQ-P3 must either add a migration (contradicting its spec) or resolve against a column that does not exist. Adding a defaulted JSONB column to an empty table is free.
- **Rejected alternatives:** Defer to NQ-P3 (spec says NQ-P3 adds no table or migration); edit `…0003` in place (already committed in `45de04d` and may have run, so the change would never apply).
- **Consequences:** NQ-P3's premise "this phase adds no table" holds. The future row-entry feature owns writes to `input_data`.

## Security notes

- The API has no authenticated caller. Anyone who can reach it acts as the stand-in organisation.
- Table reads and writes prove the project is in the caller's organisation and the table is active in that project; misses are 404. Nothing checks the caller's role within the project.
- `project_users.user_id` and `user_row_access.user_id` have no FK because there is no `users` table. Any future write must validate the id itself until `users` exists.
- Database credentials are environment variables. They must not be committed. `.env.local` is tracked in git; confirm it holds only local defaults.
- CSV contents are written into JSON cells with no separate malware or size policy. Multer runs with no `limits`, so upload size is bounded only by memory. The product spec leaves max file size open.
- CORS is pinned to `http://localhost:3000`; any deployment must make it configurable.

## Risks and tech debt

| # | Item | Impact |
| --- | --- | --- |
| R1 | Build artifacts are tracked: `apps/frontend/build/` (8 files), `packages/shared/dist/` (2 files), `apps/backend/tsconfig.tsbuildinfo`. | Stale bundles and types in git; noisy diffs; `dist` can silently disagree with `src`. |
| R2 | Migration glob `src/migrations/*.ts` is cwd-relative and `.ts`-only. | `start:prod` from `dist/` will not run migrations. |
| R3 | ~~No migration for `master_tables`, `master_rows`, `project_users`, `user_row_access`.~~ **Resolved 2026-11-26** by `1713000000003` (TASK-006). Remaining gap `master_rows.input_data` is tracked as R13. | — |
| R4 | Entity/migration drift: `tables.name` length, entity `jsonb` defaults `[]` vs no SQL default, nullable `project_id`/`table_id` FKs and nullable `projects.status`/timestamps, `@Index` names that equal PK constraint names. | Low today (`synchronize` off); dangerous if anyone enables `synchronize` or generates migrations. |
| R5 | Mostly resolved 2026-11-26: `owner_id` removed, `Table`/`TableDetail` split to match the two DTOs, timestamps typed `string`. Remaining: dead `User` type; `TableDetail.rows` typed `TableRow` while the API sends full `Row` entities. | Low. |
| R6 | ~~`GET /tables` and `PATCH /tables/:id` return no `row_count`.~~ **Resolved 2026-11-26:** list uses one grouped count, rename counts the one table. | — |
| R7 | Project lifecycle is now transactional with a row lock. Still open: row insert is one `save` per row outside a transaction; re-upload updates columns, soft-deletes rows, and inserts rows non-atomically; table delete is two statements. | Slow large uploads; a mid-upload failure leaves a table with partial rows or new columns over old rows. |
| R8 | 500s on bad input **resolved 2026-11-26:** `ParseUUIDPipe` on every path id (400), project and table ownership checked first (404), malformed CSV is 400. Still open: no guard on project status for table writes. | Closed or published projects can have tables mutated. |
| R9 | API base URL and CORS origin are hard-coded to localhost. | Blocks any non-local environment. |
| R10 | Frontend `tsconfig` uses `moduleResolution: "bundler"` and `ignoreDeprecations: "6.0"` with TypeScript 4.9.5, which supports neither. | Type-check failures in editors or CRA's checker. |
| R11 | Dead code: `UploadTableDto`, `PLACEHOLDER_org_id`, `User` type, unused `In` imports, `console.log` in `getTables`, `TablesPage` reading an undefined `:projectId` param, misspelled `dev-auth.middelware.ts`. | Confusion only. |
| R12 | No tests, no CI. | Regressions undetected. |
| R13 | `master_rows` has no `input_data` column (ADR-010). | NQ-P3 resolve and lookup cannot be built as specified. Blocks NQ-P3 build. |
| R14 | Table-name uniqueness is check-then-write; column rename is an unlocked JSONB read-modify-write (ADR-009). | Concurrent uploads or renames can create duplicate active table names or lose a column rename. |
| R15 | `…0003` uses `CREATE TABLE IF NOT EXISTS`. A hand-made table of the same name with a different shape is silently kept, and `down` would then drop that pre-existing table. | Low on fresh databases. On the operator's database, confirm the four tables match the migration before relying on it. |
| R16 | Org/ownership checks are resolved for projects and tables (404 on miss). No role check inside a project; `project_users.user_id`/`user_row_access.user_id` have no FK. | Acceptable under ADR-004; revisit with the users feature. |

## Open decisions

- [ ] Stop tracking `apps/frontend/build/`, `packages/shared/dist/`, and `tsconfig.tsbuildinfo` (add to `.gitignore`, build `shared` in `postinstall`/`prebuild`), or keep `dist/` committed so the client works without a build step — flagged by @os-architect, 2026-11-21
- [x] ~~Which feature owns the migrations for `master_tables`, `master_rows`, `project_users`, `user_row_access`?~~ Resolved 2026-11-26: NQ-PLAN TASK-006 (`1713000000003`); follow-up `1713000000004` per ADR-009 and ADR-010.
- [ ] Is `.env.local` meant to be tracked? If not, untrack it and add `.env.*` (except `.env.example`) to `.gitignore` — flagged by @os-architect, 2026-11-21

None of these block the current build. R13 blocks the NQ-P3 build until `1713000000004` lands. Deployment remains deferred under ADR-003.
