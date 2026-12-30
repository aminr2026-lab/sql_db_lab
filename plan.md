

## Current continuation — Automatic seed synchronization

When SQL Studio is explicitly configured and the ordinary SQL health check confirms that the target database has the required StaffSQL schema, automatically push the deterministic demo seed dataset through the server-only training identity. Add only missing department/employee seed rows; skip any existing department ID/name or employee ID/email conflict, never update or delete existing records, and record a seed version/count marker in the same transaction so reconnects do not re-run the batch. Do not create demo application accounts or copy dummy password verifiers. This requires `SQL_STUDIO_ENABLED=true` and the dedicated training connection; with the current no-SQL deployment, no seed writes occur. The data is educational and must only target a disposable non-production database. Add the seed marker to both setup scripts and support its safe additive creation when upgrading an older already-connected tutorial database.


## Continuation — Full training-database baseline restore

The training console remains intentionally unrestricted within its dedicated disposable SQL Server training database. Its SQL Studio identity is separate from all reset controls and is never given access to the immutable backup or the restore mechanism. The original training case is a versioned native SQL Server `.bak` stored outside the database at a path readable by SQL Server and protected against modification by trainers. The operator verifies the backup and records its baseline version before training begins.

Add a visible reset action in Settings for a distinct in-app **Administrator** role. Authenticate that role independently of the resettable training database (Manus account login plus an administrator allowlist held outside that database), so unrestricted SQL cannot alter the authorization source or lock out the administrator. Do not derive reset permission from `AppUser` records in the database being restored.

The server-side reset path accepts no user-selected database name, backup path, or arbitrary SQL. It targets only the configured training database and fixed baseline. Before execution it validates the target and baseline identity, verifies the backup with SQL Server, displays the affected target and baseline version, and requires a typed confirmation. The restore mechanism must terminate competing training connections, restore the full database with replacement, then report success or a bounded failure. Record reset requests outside the database being restored. Keep any privileged restore credential or helper endpoint separate from `SQL_STUDIO_USER`/`SQL_STUDIO_PASSWORD`; prefer a fixed-target host-side restore helper/job over exposing broad SQL Server restore privileges to the training identity or browser.

The existing encrypted `.ssbin` flow remains a separate application-row backup/restore and is not presented as recovery from arbitrary DDL. Update the operator guide and UI to explain baseline creation, server-readable storage, required restore permissions, full-database replacement, and the limits of `.ssbin`. The current project has no SQL Server connection or baseline `.bak`, so do not run or claim a live restore; validate code and scripts without modifying a real database, then perform integration verification only against a disposable clone when one is configured.


## Continuation — Administrator-created training backup versions

The Administrator workflow must support both creating a new full native `.bak` restore point from the current training database and restoring a selected approved version. Generate each candidate with a unique versioned name in a SQL Server-writable staging directory; verify it with checksums and inspect its header before promoting it to a protected read-only/immutable archive. Keep the archive outside the training database so learner DDL and arbitrary SQL cannot delete or rewrite history. An in-app version list should use protected version IDs/metadata, never accept raw server paths from the browser.

The sample SQLCMD scripts in `sql/operations/` demonstrate full backup creation and fixed-target restore for a DBA. They are not the in-app control plane. An in-app Administrator action requires a separate Manus-authenticated Administrator allowlist and a fixed-target SQL Server host helper/job, separate from the unrestricted training identity. Do not expose broad SQL Server credentials to client code or grant backup/restore administration to `SQL_STUDIO_USER`. No SQL Server host, staging directory, archive, or restore helper is configured in this project; actual in-app operation and integration testing remain future work on a disposable self-managed SQL Server instance.


## Continuation — Admin backup and restore dashboard interface

Add a dedicated native SQL Server backup/restore panel to the existing `/settings` page in `components/settings-panel.tsx`, separate from the existing `.ssbin` application-data snapshot cards. Show SQL Server target readiness, whether an independent Administrator role is configured, whether the fixed-target host helper is connected, and an empty/version list area. Present controls to create a full `.bak` version and restore a selected version, but leave both disabled unless a real protected backend reports readiness; do not simulate backup creation or successful restoration. Explain the full-database replacement scope and the need for a self-managed SQL Server host helper. Extend `/api/settings/status` only with non-secret readiness/status fields; never return server paths or credentials.

In `components/app-shell.tsx`, implement the supplied navigation preference across dashboard pages: render a compact folded sidebar by default and expand it only after the user explicitly selects the menu icon. Keep the icon controls accessible and use responsive styling in `app/globals.css`. Reuse the existing Settings visual language and preserve the current `.ssbin` flow. This task delivers the truthful UI/readiness gate, not the not-yet-configured OAuth Administrator login, host helper, or live `.bak` operations. No SQL Server or helper is connected, so no backup/restore action can be exercised.


## Current continuation — Guided learning and safe demo practice (v1.5.0)

Preserve the existing SQL Server/T-SQL reference library and application architecture while making SQL Studio more effective for first-time learners. Add an ordered six-step curriculum with browser-only progress, a clearly labeled fictional read-only demo lab with curated sample results, and optional structural checks for read-only exercises. The structural checker must reject mutation/DDL/permission/backup/restore keywords and disclose that it is not live execution or a result grader. Keep the unrestricted Teaching SQL console separate, disabled in no-credential demo mode, and available only for an explicitly configured disposable training database. Extend the existing design system with responsive panels, accessible controls, dark-mode states, and mobile-friendly layout without introducing external assets or credentials.


## Current continuation — Arabic language and RTL support (v1.6.0)

Add a browser-persistent English/Arabic locale provider around the full application. Place an accessible Languages icon toggle in the shared sidebar, update the document `lang`, `dir`, and locale marker before hydration when Arabic is stored, and translate the shared navigation plus the SQL Studio learning workflow. Mirror the sidebar and responsive layout in RTL, load an Arabic-capable font, and keep SQL/T-SQL code, identifiers, and technical examples in left-to-right monospace formatting. Do not change backend behavior, SQL safety boundaries, fictional data, or route structure.
