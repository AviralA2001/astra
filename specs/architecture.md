# Architecture

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)
> **Status:** In Review
> **Last approved by:** Aviral Agrawal <Avi.aviral2001@gmail.com> — 2026-10-10T11:49:36Z (previous revision; this revision re-derives the spec from code and needs re-approval)
> **Source:** Reverse-engineered from the codebase at commit `dc0c69c` plus the working tree. Product constraints are in [overview.md](overview.md).

## Summary

Forma is a pnpm monorepo with three packages: a React client, a NestJS API, and a shared TypeScript package. The API stores projects, tables, and rows in PostgreSQL. CSV uploads are parsed in the API process and written as rows. They are not stored as files.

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
| PostgreSQL | `projects`, `tables`, `rows`. Migrations in `apps/backend/src/migrations/`. `migrationsRun` is true. |

Empty directories `master-table`, `users`, `formula`, and `workflow` are not components yet. They have no code. [NQ-P3](features/nq-p3-master-table/spec.md) specifies the master-table API and the formula engine on the current stack. It does not add a data store, a provider, or an external integration.

### Backend module structure

| Module | Files | Notes |
| --- | --- | --- |
| `AppModule` (`app.module.ts`) | TypeORM root config, imports `ProjectsModule`, `TablesModule`; applies `DevAuthMiddleware` to `*` | Entities registered explicitly: `Project`, `Table`, `Row`. |
| `ProjectsModule` | `projects.controller.ts`, `projects.service.ts`, `projects.repository.ts`, `publish-conditions.ts`, `dto/`, `entities/project.entity.ts` | Imports `TypeOrmModule.forFeature([Project])` but the repository builds its own `Repository` from the injected `Connection`. Exports `ProjectsService`. |
| `TablesModule` | `tables.controller.ts`, `tables.service.ts`, `tables.repository.ts`, `types.ts`, `dto/`, `entities/{table,row}.entity.ts` | No `forFeature`; the repository uses the injected `Connection`. Imports `masterTableReferences` from `projects/publish-conditions.ts` directly (cross-module file import, not a Nest dependency). |
| `common/` | `dev-auth.middelware.ts` (sic), `decorators/current-user.decorator.ts` | `@CurrentUser()` returns `req.user`. |

Layering is controller → service → repository. Repositories wrap TypeORM `Repository<T>`; `ProjectsService` and `TablesRepository` also issue raw SQL through `Connection.query` against relations that no migration creates yet (see ADR-007).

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

### Relations referenced but not created

`ProjectsService` and `TablesRepository` query `master_tables` (`project_id`, `status`, `columns`, `joins`, `master_id`), `master_rows` (`master_row_id`, `master_id`), `project_users` (`project_id`, `role`, `status`), and `user_row_access` (`master_row_id`, `status`, `updated_at`). No migration creates them. Queries that hit a missing relation (SQLSTATE `42P01`) are logged and treated as empty. As a result, publish is currently always blocked by "At least one column" / "At least one user" / "Valid routing config". [NQ-P3](features/nq-p3-master-table/spec.md) says "Phase 0 already created `master_tables`"; that is not true of the repository.

### Migrations

| File | Effect |
| --- | --- |
| `1713000000000-CreateProjects.ts` | `projects` + `idx_projects_org_id`. |
| `1713000000001-CreateTables.ts` | `tables`, `rows`, their FKs and indexes. |
| `1713000000002-AlignEntityColumns.ts` | Adds `projects.created_by`, `tables.status`, `rows.created_by`, `rows.status`, `rows.updated_at`; makes `tables`/`rows` timestamps and status `NOT NULL`. `down` drops the added columns but does not relax the `NOT NULL` changes. |

## API surface

Base URL `http://localhost:${BACKEND_PORT:-3001}`. No global prefix, no versioning. All routes pass through `DevAuthMiddleware`. Responses are plain JSON; errors use Nest's default `{ statusCode, message, error }` shape. The global `ValidationPipe` has no `whitelist`/`forbidNonWhitelisted`/`transform`, so unknown body fields are accepted and ignored, and path params are not validated (non-UUID ids produce a PostgreSQL `22P02` error and a 500).

### Projects (`ProjectsController`, `/projects`)

| Method | Path | Body (validation) | Behaviour | Response |
| --- | --- | --- | --- | --- |
| POST | `/projects` | `CreateProjectDto { name: string, 1–255 }` | Insert with caller `org_id`, `status='draft'`. | `ProjectResponseDto` |
| GET | `/projects` | — | All projects for `org_id`, newest first. Includes `closed`. | `ProjectResponseDto[]` (no `publish_conditions`) |
| GET | `/projects/:id` | — | 404 if not in org. Computes unmet publish conditions. | `ProjectResponseDto` with `publish_conditions` |
| PATCH | `/projects/:id` | `UpdateProjectDto { name?: string, 1–255 }` | 404 if not in org. Renames. Allowed in any status. | `ProjectResponseDto` |
| DELETE | `/projects/:id` | — | 404 if not in org; 400 if `published`. Hard delete; SQL cascade removes tables and rows. | 200, empty |
| POST | `/projects/:id/publish` | — | 400 unless `draft`; 400 `{ message, conditions[] }` if any condition unmet. | `ProjectResponseDto` |
| POST | `/projects/:id/unpublish` | — | 400 unless `published`. Sets `user_row_access` inactive, status `draft`. | `ProjectResponseDto` |
| POST | `/projects/:id/close` | — | 400 if already `closed`. Sets `user_row_access` inactive, status `closed`. No client calls it. | `ProjectResponseDto` |

`ProjectResponseDto`: `project_id`, `name`, `org_id`, `status`, `publish_conditions?`, `created_at`, `updated_at`. Publish conditions (`publish-conditions.ts`): at least one active table; master table has ≥1 column; ≥1 active `project_user`; every `formula` column has a name and non-empty formula and the formula reference graph is acyclic; exactly one `routing` column.

### Tables (`TablesController`, `/projects/:projectId/tables`)

| Method | Path | Body | Behaviour | Response |
| --- | --- | --- | --- | --- |
| POST | `/upload` | multipart, field `file`, name must end `.csv` | Parse; 400 if no header or no data rows. Infer `number` if all non-empty values in the first 100 rows parse as finite numbers. Duplicate headers get `_N` suffixes; blank headers become `Column N`. Table name = filename without `.csv`. Rows inserted one `save` at a time. | `TableResponseDto` |
| GET | `/` | — | Active tables for the project, newest first. | `TableResponseDto[]` — `row_count` is always absent (see Risks) |
| GET | `/:tableId` | — | 404 if not active. | `TableDetailResponseDto` |
| PATCH | `/:tableId` | `RenameTableDto { new_name: string, 1–255 }` | Rename. | `TableResponseDto` (`row_count` absent) |
| PATCH | `/:tableId/columns/:columnId` | `RenameColumnDto { new_name: string, 1–255 }` | 404 if column missing. Rewrites `columns` JSON. | `TableDetailResponseDto` |
| DELETE | `/:tableId` | — | 400 if referenced by an active master table's columns (`source_table_id`, `lookup_table_id`) or joins (`base_table_id`, `join_table_id`). Soft-deletes table and rows. | 200, empty |
| POST | `/:tableId/reupload` | multipart `file`, `.csv` | Regenerates all columns with new `column_id`s, soft-deletes old rows, inserts new ones. | `TableDetailResponseDto` |

`TableResponseDto`: `table_id`, `name`, `column_count`, `row_count`, `created_at`. `TableDetailResponseDto`: `table_id`, `name`, `columns[]`, `rows[]` (full `Row` entities, so `table_id`, `status`, timestamps also leak through). `UploadTableDto { project_id: UUID }` exists but is unused. No table handler checks `org_id`, project existence, project status, or that `:tableId` belongs to `:projectId`.

## Shared package contract

`packages/shared/src/index.ts` exports `ProjectStatus`, `Project`, `User`, `TableColumn`, `Table`, `TableRow`. Only the frontend imports it; the backend declares the dependency but defines its own copies in `tables/types.ts` and DTOs.

Drift with the API:

- `Project.owner_id: string` is required but the API never returns it. `org_id` is optional in shared, always present in the API.
- `ProjectStatus` omits `deleted` (entity has it; nothing writes it — acceptable).
- `Table.row_count` is required; the list endpoint never sends it. Timestamps are typed `Date` in shared but arrive as ISO strings; `Project` uses `string`.
- `User { id: number; name }` matches nothing in the backend.

Resolution: the client bundles `@forma/shared` through its `main` (`dist/`), while the backend's `start:dev` maps it to `src/` via `tsconfig` `paths`. The compiled backend (`start:prod`) would resolve `dist/`. `dist/` must therefore be rebuilt after any change to `src/` (see ADR-008).

## Frontend architecture

| Concern | Implementation |
| --- | --- |
| Entry | `src/index.tsx` → `React.StrictMode` → `App`. |
| Routing | `BrowserRouter`: `/` → redirect `/projects`; `/projects` → `ProjectsPage`; `/projects/:id` → `ProjectWorkspace`. No 404 route. |
| Workspace | `ProjectWorkspace` loads the project, shows status badge, inline rename, publish/unpublish button, and unmet `publish_conditions`. Sidebar sections `tables`, `master-table`, `users`, `audit` are local state, not routes; only `tables` renders real content (`<TablesPage project={project} />`). |
| Tables | `pages/tables/index.tsx` (`TablesPage`) owns list, selection, upload/reupload, rename, delete, and modals; `TableDetail` renders AG Grid. It reads a `:projectId` route param that no route defines and falls back to the prop. |
| State | Component-local `useState`/`useEffect`/`useCallback`. No global store, context, or data-fetching cache. |
| API client | `src/api/projects.ts`, `src/api/tables.ts`: thin `fetch` wrappers, base URL hard-coded `http://localhost:3001`, no credentials, throw a generic `Error` on non-2xx (publish/unpublish surface `message` and `conditions`). No `close` call exists. |
| Types | `@forma/shared` for `Project`, `TableColumn`, `TableRow`; local `TableResponse`/`TableDetailResponse` in `api/tables.ts`. |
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
  API->>DB: Count tables, read master_tables, count project_users
  API-->>Client: 400 with unmet conditions, or published project
```

Cell values are a JSON object on each row, keyed by `column_id`. Re-upload marks existing rows deleted and inserts new ones. Delete marks the table and its rows deleted. Project delete removes the project row. The migration cascades table deletes from the project. None of these multi-statement writes run in a transaction.

## Authentication flow

```mermaid
sequenceDiagram
  participant Client
  participant Middleware
  participant Handler
  Client->>Middleware: Any API request
  Middleware->>Middleware: Set user_id and org_id
  Middleware->>Handler: Request with that user
  Handler->>Handler: Scope projects by org_id
```

There is no login, session, or token. The stand-in principal is `user_id 00000000-0000-0000-0000-000000000002`, `org_id 00000000-0000-0000-0000-000000000001`. Table handlers do not check `org_id` or that `:tableId` belongs to `:projectId`. That trust boundary is a gap, recorded below. It is not a second auth system. Both controllers still declare an unused `PLACEHOLDER_org_id` constant.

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

- **Status:** Accepted as transitional; supersede when the master-table and users migrations land.
- **Context:** Publish conditions and the table-delete guard depend on `master_tables`, `master_rows`, `project_users`, and `user_row_access`, which no migration creates yet.
- **Decision:** Raw SQL against those relations catches SQLSTATE `42P01`, logs, and treats the relation as empty. Any other error is rethrown.
- **Reasoning:** Lets phases 1–2 ship before phase 3+ schema exists.
- **Rejected alternatives:** Creating placeholder tables early; feature flags.
- **Consequences:** Publish is impossible until those tables exist. Every `GET /projects/:id` logs an error per missing relation. Remove the catch once the migrations exist so real errors are not masked.

### ADR-008 — `@forma/shared` is consumed through its built `dist/`

- **Status:** Accepted, already in the repo; see open decision on committing `dist/`.
- **Context:** `package.json` `main`/`types` point at `dist/`. CRA cannot compile TypeScript outside `src/`.
- **Decision:** The client and compiled backend resolve `dist/`; backend dev uses a `paths` alias to `src/`.
- **Reasoning:** Works with CRA without ejecting.
- **Rejected alternatives:** Pointing `main` at `src/index.ts` (breaks CRA); duplicating types.
- **Consequences:** Edits to `shared/src` are invisible to the client until `pnpm --filter @forma/shared build`. Backend dev and prod can see different type versions.

## Security notes

- The API has no authenticated caller. Anyone who can reach it acts as the stand-in organisation.
- Table reads and writes trust the id in the path. They do not prove the table is in that project or organisation.
- Database credentials are environment variables. They must not be committed. `.env.local` is tracked in git; confirm it holds only local defaults.
- CSV contents are written into JSON cells with no separate malware or size policy. Multer runs with no `limits`, so upload size is bounded only by memory. The product spec leaves max file size open.
- CORS is pinned to `http://localhost:3000`; any deployment must make it configurable.

## Risks and tech debt

| # | Item | Impact |
| --- | --- | --- |
| R1 | Build artifacts are tracked: `apps/frontend/build/` (8 files), `packages/shared/dist/` (2 files), `apps/backend/tsconfig.tsbuildinfo`. | Stale bundles and types in git; noisy diffs; `dist` can silently disagree with `src`. |
| R2 | Migration glob `src/migrations/*.ts` is cwd-relative and `.ts`-only. | `start:prod` from `dist/` will not run migrations. |
| R3 | No migration for `master_tables`, `master_rows`, `project_users`, `user_row_access`, although code queries them and NQ-P3 assumes they exist. | Publish is blocked; NQ-P3 build will fail its premise. |
| R4 | Entity/migration drift: `tables.name` length, entity `jsonb` defaults `[]` vs no SQL default, nullable `project_id`/`table_id` FKs and nullable `projects.status`/timestamps, `@Index` names that equal PK constraint names. | Low today (`synchronize` off); dangerous if anyone enables `synchronize` or generates migrations. |
| R5 | Shared types disagree with the API (`owner_id`, `row_count`, `User`, `Date` vs string). | Client code typed against fields that never arrive. |
| R6 | `GET /tables` and `PATCH /tables/:id` return no `row_count` (`Table` entity has none; only upload computes it). | Table list cannot show row counts. |
| R7 | Row insert is one `save` per row, outside a transaction; re-upload updates columns, soft-deletes rows, and inserts rows non-atomically. | Slow large uploads; a mid-upload failure leaves a table with partial rows or new columns over old rows. |
| R8 | Upload to an unknown `projectId` raises an FK error (500); non-UUID path params raise `22P02` (500). No upload/rename guard on project status. | 500s instead of 400/404; closed or published projects can be mutated. |
| R9 | API base URL and CORS origin are hard-coded to localhost. | Blocks any non-local environment. |
| R10 | Frontend `tsconfig` uses `moduleResolution: "bundler"` and `ignoreDeprecations: "6.0"` with TypeScript 4.9.5, which supports neither. | Type-check failures in editors or CRA's checker. |
| R11 | Dead code: `UploadTableDto`, `PLACEHOLDER_org_id`, `User` type, unused `In` imports, `console.log` in `getTables`, `TablesPage` reading an undefined `:projectId` param, misspelled `dev-auth.middelware.ts`. | Confusion only. |
| R12 | No tests, no CI. | Regressions undetected. |

## Open decisions

- [ ] Stop tracking `apps/frontend/build/`, `packages/shared/dist/`, and `tsconfig.tsbuildinfo` (add to `.gitignore`, build `shared` in `postinstall`/`prebuild`), or keep `dist/` committed so the client works without a build step — flagged by @os-architect, 2026-11-21
- [ ] Which feature owns the migrations for `master_tables`, `master_rows`, `project_users`, `user_row_access`? NQ-P3 currently assumes phase 0 created them — flagged by @os-architect, 2026-11-21
- [ ] Is `.env.local` meant to be tracked? If not, untrack it and add `.env.*` (except `.env.example`) to `.gitignore` — flagged by @os-architect, 2026-11-21

None of these block the current build. Deployment remains deferred under ADR-003.
