# Changelog

## 1.4.0
**Design refresh** (new `app/design-refresh.css`, loaded after `globals.css`; delete it and its import in `app/layout.tsx` to revert)
- Readability: raised the many 8-11px text sizes to 10.5-13px, larger table text and inputs, 16px inputs on phones (stops iOS zoom-on-focus).
- Contrast: darker secondary text and links, accessible primary-button blue in both themes, clearer status pills.
- Dark mode: fixed panels, cards, notices, code chips, hover states and the login screen that stayed light.
- Polish: consistent radius, elevation and focus rings; sticky translucent top bar; active-nav accent bar; table row highlight; hover lift on cards; page fade-in and loading spinner (both disabled with `prefers-reduced-motion`).
- Layout: content capped at 1280px on wide screens; login side note hidden on narrow screens; 40px touch targets on touch devices; print stylesheet.

> Not verified visually: this environment could not render the app. Review every page in light and dark mode and at phone width, and run `pnpm typecheck && pnpm build`.

## 1.3.0
**New SQL topics in the reference library** (now 34 examples, each tagged Beginner / Intermediate / Advanced)
- Schema & objects: constraints (PK/FK/UNIQUE/CHECK/DEFAULT), data types, views, user-defined functions, triggers, temp tables vs table variables vs CTEs.
- Advanced T-SQL: MERGE with OUTPUT, PIVOT/UNPIVOT, dynamic SQL with `sp_executesql`.
- Also: many-to-many joins, ROLLUP/CUBE/GROUPING SETS, INTERSECT/EXCEPT/APPLY, SARGable predicates.

**Practice exercises** (SQL Studio)
- 24 graded exercises with hints, "check yourself" descriptions and solutions; level filter; progress saved in the browser (localStorage) with reset.

**Richer practice schema (optional)**
- `sql/practice/practice-schema.sql` adds a `practice` schema: Project, EmployeeProject (bridge table), SalaryHistory, ProjectBudgetLog, a view, scalar and table-valued functions and a trigger. Idempotent, isolated from the app's `dbo` objects; `practice-teardown.sql` removes it. Download via `/api/setup-script?mode=practice`.

> Not verified: the new SQL has not been executed against a live SQL Server, and the web changes could not be built here. Run `pnpm install && pnpm typecheck && pnpm build`, and test the practice script in a disposable database. SQL Studio still cannot run T-SQL without a configured SQL Server (demo mode has no SQL engine).

## 1.2.0
**Removed**
- The encrypted `.ssbin` application-data backup/restore feature: its Settings cards, `/api/settings/backup` and `/api/settings/restore` routes, `lib/backup/`, demo snapshot helpers, the `@msgpack/msgpack` dependency, and related documentation. Use SQL Server-native backups (`sql/operations/`) instead. The native `.bak` readiness panel on Settings is unchanged.

**Security**
- Sign-in rate limiting: 10 attempts per client address per 15 minutes, returning `429` with `Retry-After` (in-memory, per instance; use a shared store or WAF for multi-instance deployments).
- Added `Cross-Origin-Opener-Policy: same-origin`.
- `public/robots.txt` asks crawlers not to index the app.

**UX & accessibility**
- Dark mode follows the system preference on first visit and is applied before first paint (no light-to-dark flash); theme-color adapts to scheme.
- Theme toggle exposes `aria-pressed` and tolerates blocked browser storage.
- Added friendly error, 404 and loading pages.

**Tooling**
- `.dockerignore` keeps `node_modules`, `.next`, `.git` and env files out of the image build context.
- GitHub Actions workflow runs `pnpm typecheck` and `pnpm build`.

> Not verified: dependencies could not be installed where these edits were made, so run `pnpm install && pnpm typecheck && pnpm build` before deploying.

## 1.1.0
**Employee directory**
- Sortable columns (name, department, role, status, salary, hire date) with `aria-sort`.
- "Export CSV" of the current filtered list (spreadsheet-formula-safe, UTF-8 BOM).
- Clearer row actions: pencil to edit, user-x / user-check to deactivate / reactivate.
- Deactivation now asks for confirmation (reversible; nothing is deleted).
- Escape closes dialogs.

**Accessibility & design**
- Skip-to-content link, `main` landmark, visible `:focus-visible` ring.
- Subtle dialog animation that respects `prefers-reduced-motion`.
- Fonts loaded via preconnect + `<link>` instead of a render-blocking CSS `@import`.
- Viewport/theme-color metadata and favicon.

**Security & deployment**
- Security headers (nosniff, frame deny, referrer policy, permissions policy, HSTS).
- Docker `HEALTHCHECK` against `/api/health`.
- `engines.node` declared.

> Not verified: these changes were syntax-checked only; run `pnpm install && pnpm typecheck && pnpm build` before deploying. SQL scripts remain unverified against a live SQL Server, as noted in the README.


## 1.5.0
**Guided learning workflow**
- Added a six-step beginner-to-advanced SQL Server learning path with browser-only progress.
- Added a fictional read-only demo query lab with curated sample outputs that requires no SQL Server credentials.
- Added transparent structural checks for selected read-only exercises; checks reject unsafe statement keywords and do not claim live result verification.
- Clarified SQL Server/T-SQL onboarding and demo-versus-live execution boundaries.


## 1.6.0
**Arabic language support**
- Added an accessible Languages icon toggle that switches between English and Arabic and persists the choice in browser storage.
- Added Arabic translations for shared navigation, SQL Studio onboarding, learning path, safe demo lab, exercise controls, answer-check controls, skip link, and accessibility labels.
- Added RTL sidebar/layout mirroring and Arabic-capable typography while keeping SQL/T-SQL code and identifiers left-to-right.
