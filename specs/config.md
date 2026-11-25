# Project metadata

> **Agent instructions:** [instructions.md](/.onesquad/instructions.md)

Reverse-engineered from the repository on 2026-10-10. Refreshed 2026-11-21. This file records detected tooling. It is not a product spec.

## Issue tracker

No tracker is connected.

`.onesquad/config.md` still has placeholder values for tool, workspace, base URL, and issue ID format. Earlier feature specs use directory slugs (`projects`, `tables`). Later specs carry Notion-hosted issue labels (`NQ-PLAN`, `NQ-P3`) linking to `https://app.notion.com/p/36a052c5da78814796c1cd0010999494`. Notion is not recorded as the tracker in `.onesquad/config.md`.

## Version control

- **Tool:** Git
- **Host:** GitHub
- **Remote:** `https://github.com/AviralA2001/astra.git`
- **Default branch:** `main`
- **Local directory name:** `forma`

## AI tooling

- **OneSquad config** (`.onesquad/config.md`): primary Claude Code, secondary GitHub Copilot
- **Cursor MCP:** `.cursor/mcp.json` points at `https://mcp.os-ai.dev/v1/mcp`
- **Claude Code MCP:** `.mcp.json` points at the same server with a bearer token. It is listed in `.gitignore` (working-tree change, not yet committed).
- **VS Code MCP:** `.vscode/mcp.json` is deleted in the working tree.
- **Role stubs:** `.claude/agents/` and `.claude/commands/`
- **Copilot instructions:** `.github/instructions/onesquad.instructions.md`

## Cloud and deployment

Not chosen yet. No infrastructure-as-code, Dockerfile, or CI workflow is in the repo. `.github/` holds only Copilot instructions. Development defaults live in `.env.example` (Postgres on `localhost:5432`, database `forma`) and the app servers (backend `3001`, frontend `3000`, CORS for `http://localhost:3000`).
