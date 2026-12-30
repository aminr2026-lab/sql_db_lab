# StaffSQL

StaffSQL is an educational SQL Server tutorial illustrated with fictional employee records. It is not a production HR system. Normal employee/account/audit operations use fixed, server-side stored procedures or fixed parameterized queries. The app also has an optional, separate server-side T-SQL teaching console for a dedicated non-production training database.

> **Note:** run `pnpm install && pnpm typecheck && pnpm build` after pulling v1.5.0 — see CHANGELOG.md.

## Run the fictional demo

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Leave every SQL connection setting in `.env.local` blank to use the fictional in-memory demo. Employee, account, and audit changes live only in the running server process; they are volatile, may be lost on restart or instance replacement, and are not suitable for real records. Demo mode is selected only when all required app SQL connection values are absent. Partial configuration or an unreachable configured server fails closed; the app does not silently substitute demo data for a failed live connection.

The deployed Manus site currently has no SQL Server credentials configured and remains in fictional demo mode. No SQL login, live database, or seed write has been tested or configured for the deployment. **Do not enter real employee or HR data.**

## Choose one SQL Server setup alternative

The complete setup scripts are alternatives. Run only the script matching the selected app data-access mode in an isolated **non-production** SQL Server database:

- `sql/setup.sql` creates the shared fictional `Department`, `Employee`, `AppUser`, audit, schema-version and seed-history objects, indexes, and procedure-mode operations.
- `sql/setup-inline.sql` creates the shared schema, fictional setup seed, indexes, audit, schema-version and seed-history objects without employee or authentication application procedures. Inline mode uses fixed, parameterized SQL in Next.js repositories.

The scripts are not sequential migrations; do not run both against one database. Both retain the historical schema marker version 2 and add version 3 for seed-history support. These markers are not a universal migration engine.

## Server environment and identities

For local development, set values in an ignored `.env.local` and restart Next.js. For deployment, set them in the host's protected server environment. Never paste credentials into the website or browser storage, or commit them to source control.

```dotenv
SQL_SERVER=your-sql-server-host
SQL_PORT=1433
SQL_DATABASE=your-nonproduction-training-database
SQL_USER=staffsql_app
SQL_PASSWORD=use-a-secret-manager
SQL_ACCESS_MODE=procedures
STAFFSQL_SESSION_SECRET=at-least-32-random-bytes

# Optional; enable only for a disposable teaching database.
SQL_STUDIO_ENABLED=true
SQL_STUDIO_USER=staffsql_studio
SQL_STUDIO_PASSWORD=use-a-secret-manager
```

`SQL_PORT` is optional and defaults to 1433. `SQL_ACCESS_MODE` selects the default fixed CRUD mode; the UI selector switches only between the existing procedure and inline implementations. SQL connects server-side with TLS encryption and certificate verification (`encrypt: true`, `trustServerCertificate: false`). The app's ordinary SQL identity (`SQL_USER`) is separate from the optional, more powerful Studio identity.

### Provision the separate teaching identity

The SQL teaching console and seed synchronization use `SQL_STUDIO_USER`/`SQL_STUDIO_PASSWORD`, not the ordinary app credentials. To permit arbitrary lesson batches, table restores and setup-history writes, this identity must have `db_owner` **only within one dedicated disposable training database**. Do not use a production database, a server-wide `sysadmin` login, or real HR data. Create or map the SQL login using your SQL Server authentication policy, then run the database-scoped membership step from an authorized operator session in that training database:

```sql
CREATE USER [staffsql_studio] FOR LOGIN [staffsql_studio];
ALTER ROLE db_owner ADD MEMBER [staffsql_studio];
```

Set `SQL_STUDIO_ENABLED=true` only after the server/database and separate credentials are configured. The environment values are never sent to the browser. Without this explicit opt-in, SQL Studio execution and automatic seed sync stay disabled.

The app's normal account provisioning and CRUD identity should remain separately scoped. Procedure-mode setup comments recommend execution grants for the procedures actually used and explicitly exclude the manual purge procedures. Inline-mode setup comments show table permissions to tailor. Keep provisioning and DDL outside the normal app identity.

## Automatic fictional seed synchronization

When the configured app SQL pool first connects and the separate Studio identity is enabled, StaffSQL checks for the core application schema before attempting a seed sync. The sync is serialized with a SQL application lock and recorded in `dbo.StaffSQLSeedHistory` by seed version and content hash. It inserts the five canonical fictional departments when their names are absent and inserts missing demo employees when their emails are absent. Existing records are skipped, never overwritten or deleted; no accounts, passwords or password verifiers are seeded. Repeated connections with the same seed version/hash are no-ops. This affects only the configured non-production training database. Since this published deployment has no SQL credentials, no external seed writes have occurred.

## Settings

The **Settings** page reports only safe connection, teaching-identity and seed-sync states. It does not accept configuration or display secrets. For persistence, back up SQL Server databases with SQL Server-native backup/restore procedures (see `sql/operations/`).

## Learning content: reference library, exercises and practice schema

SQL Studio contains a 34-example reference library (Basics, Joins, Functions, Logic & sets, Schema & objects, Advanced T-SQL, Transactions, Performance & security; each tagged by level) and 24 practice exercises with hints and solutions. The v1.5.0 experience adds a six-step guided path from beginner filtering through advanced production patterns. Path and exercise progress are stored only in the current browser.

The Safe demo query lab provides curated fictional `SELECT` examples and sample result tables without connecting to SQL Server. These are local teaching fixtures, not live query results. Read-only exercises also offer an optional browser shape check: it looks for the exercise's main T-SQL clauses and blocks write, DDL, permission, backup and restore keywords. It is a structural hint rather than a database-backed grader; use the configured teaching console or SSMS for result-level verification.

`sql/practice/practice-schema.sql` is an **optional** add-on for richer practice (many-to-many projects, salary history, a view, functions and a trigger in a separate `practice` schema). Run it after `sql/setup.sql` or `sql/setup-inline.sql`, in the same non-production database; `sql/practice/practice-teardown.sql` removes it. It is not part of the application's schema version and is not used by any application procedure. The new SQL has not been executed against a live SQL Server by the project authors.

## SQL Studio teaching console

The reference library remains a catalog of SQL examples; it does not execute a selected snippet automatically. The separate teaching console accepts a server-side T-SQL batch when the normal SQL app connection is configured and a signed-in user is present, and `SQL_STUDIO_ENABLED=true` plus the separate Studio credentials are ready. It allows multiple statements, reads, writes, updates, deletes and DDL. Requests are limited to 64 KiB, use a 30-second request timeout and display at most 500 rows per result set. `GO` is an SSMS client-side batch separator and is not accepted by the server driver; omit it.

This path is intentionally powerful for teaching and can damage the entire configured database. Use only with fictional data in a disposable non-production training database. Keep it disabled for production and never connect it to real HR data. In demo mode, use the Safe demo query lab instead; it never executes arbitrary SQL.

## Provision the first app account

There is no public self-registration. From a trusted operator terminal, run the provisioning utility; it prompts for a password without echo and emits only a salt/hash verifier statement for the chosen SQL mode. It does not write the plaintext password to project files.

```bash
pnpm provision:user
pnpm provision:user -- --mode=inline
```

Keep provisioning privileges separate from both runtime identities. The sample intentionally has no role-based permissions: each signed-in SQL account can access the same normal tutorial operations. Add authorization, MFA, and organizational controls before adapting this sample to sensitive data.

## Application behavior, safeguards and audit

The SQL-backed Users page lists accounts and supports creation, email/password updates, reversible deactivation, and reactivation. It shows lockout state and never returns password salts or hashes. Deactivation requires confirming the current email and cannot disable the last active account. Employee status changes are reversible as well. Routine app paths do not hard-delete employees or accounts.

The Audit log records application mutations in SQL Server within the same transaction as each change, including actor, UTC time, record, action, access mode, and allow-listed changed-field names. It deliberately excludes passwords, password verifiers, credentials, SQL text, and field values. Direct SSMS/DBA and free-form teaching-console SQL mutations are not recorded by the application audit trail; this is not tamper-proof SQL Server Audit.

The manual purge procedures are not granted to the normal app runtime identity. The optional Studio identity has broader database-owner permissions in its separate disposable teaching database, so treat any statements run there as permanent training-data changes.

## Schema upgrades and SQL-native restore drills

For existing databases, follow `sql/migrations/README.md`: take and verify a native backup, clone to non-production, review schema compatibility, and validate the app before planning a rollout. The two setup alternatives are not a universal migration engine.

`sql/operations/backup.sql` and `restore-drill.sql` are operator-reviewed SQL Server examples. Edit SQLCMD placeholders for an approved non-production source, verify checksums, and restore drills only to a separate disposable `*_RestoreTest` database. Protect backup contents as sensitive data, encrypt them, restrict access, and apply retention controls. The examples have not been run against a live server.

## Verification boundary

TypeScript and production-build checks validate application code, but no non-production SQL Server was online or configured for this work. SQL DDL, stored-procedure behavior, grants, TLS connectivity, live sign-in, persistence, seed insertion and SQL backup/restore therefore remain unverified against an actual SQL Server. The published website remains in fictional demo mode until an operator deliberately configures SQL settings. Do not enter real data in this demo.

## Project map

- `app/` — Next.js pages and APIs for the employee dashboard, SQL Studio, Settings, accounts, audit, status, seed synchronization and setup-script downloads.
- `components/` — dashboard, navigation, guided learning path, safe demo lab, query answer checks, SQL reference library, teaching console, connectivity status and Settings forms.
- `lib/auth/`, `lib/db/`, `lib/audit/` — signed sessions, SQL repositories/pools, deterministic fictional data, idempotent seed sync and audit handling.
- `sql/setup.sql`, `sql/setup-inline.sql` — alternative SQL Server setup scripts.
- `sql/practice/` — optional practice schema and teardown for the exercises.
- `sql/migrations/`, `sql/operations/` — schema-upgrade guidance and native backup/restore-drill examples.
- `docs/user-manual.md`, `docs/stored-procedures-tutorial.md` — full website manual and procedure/SQL Server tutorial.
- `Dockerfile`, `app/api/health/route.ts` — standalone server image and unauthenticated process-readiness endpoint.

The source ZIP includes a blank `.env.example` but excludes credentials, local `.env` files, dependencies, build output and Git history. The repository ZIP contains Git history but no upstream remote URL or local secrets.

## Documentation

- [StaffSQL user manual](docs/user-manual.md)
- [Stored-procedures tutorial](docs/stored-procedures-tutorial.md)


## Arabic language support (v1.6.0)

The interface now includes an accessible language icon in the sidebar. Select **AR** to switch the shared navigation, SQL Studio learning workflow, safe demo lab, practice controls, skip link, and accessibility labels to Arabic. The selection is stored in the browser and restores automatically on the next visit.

Arabic mode sets the document direction to RTL, mirrors the sidebar and responsive layout, loads an Arabic-capable font, and preserves code blocks, SQL identifiers, and T-SQL examples in left-to-right monospace formatting. SQL catalog titles and database result values remain as authored technical content where translation would change the meaning of the example.
