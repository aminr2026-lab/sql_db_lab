# StaffSQL stored-procedures tutorial

This guide explains how the StaffSQL example uses SQL Server stored procedures and how that path differs from its fixed inline-query alternative. It is based on this repository's setup scripts, application repositories, API handlers, and operational notes. StaffSQL is a fictional-data tutorial, not a production HR system. The setup SQL is educational source: review and adapt it before any use, and never run it against production without a separate technical and security review.

## Table of contents

1. [Choose exactly one setup mode](#1-choose-exactly-one-setup-mode)
2. [Safe non-production setup and required privileges](#2-safe-non-production-setup-and-required-privileges)
3. [Schema objects and relationships](#3-schema-objects-and-relationships)
4. [Stored procedures by domain](#4-stored-procedures-by-domain)
5. [How Next.js calls procedures and maps results](#5-how-nextjs-calls-procedures-and-maps-results)
6. [Application request flows](#6-application-request-flows)
7. [Access mode, SQL Studio, and arbitrary SQL](#7-access-mode-sql-studio-and-arbitrary-sql)
8. [Server environment and secret boundaries](#8-server-environment-and-secret-boundaries)
9. [Least-privilege permissions](#9-least-privilege-permissions)
10. [Upgrades, testing, backup, and restore drills](#10-upgrades-testing-backup-and-restore-drills)
11. [Verification limits](#11-verification-limits)

## 1. Choose exactly one setup mode

The two complete baseline scripts are alternatives. **Never run both against one database.** Choose the one matching the application's selected data-access mode:

- `sql/setup.sql` builds shared tables, indexes and fictional seed data, plus the stored procedures used by procedure mode.
- `sql/setup-inline.sql` builds the shared tables, indexes and seed data but intentionally creates no employee or authentication application procedures. Inline mode executes fixed, parameterized statements held in Next.js.

They overlap in table definitions and seed data, so they are not sequential steps or a safe way to “add the other mode.” Procedure mode is the default unless `SQL_ACCESS_MODE=inline`; the UI can request either of the two fixed implementations. An application deployment, database setup and runtime grants must agree on the mode. Both scripts retain the historical version 2 row and now also insert version 3; the marker does not make the scripts a migration engine.

## 2. Safe non-production setup and required privileges

Use an isolated, disposable non-production SQL Server database, with no production or real employee data. First review the intended database name, backup and permissions. The script header says SQL Server 2016 SP1+ is needed for `CREATE OR ALTER PROCEDURE` in procedure mode; inline setup also documents SQL Server 2016 SP1+ for its table definitions. Execute only the chosen script in SSMS against the intended test database. The scripts create fictional sample rows and schema objects, and setup involves DDL, indexes, identity insertion/reseed, seed DML and (for procedure mode) procedure creation. Therefore the setup principal needs appropriately scoped authority for those reviewed operations; the repository does not prescribe a universal setup-role grant, so have a DBA determine the minimum required on the specific SQL Server rather than using a broad permanent runtime identity.

Provision runtime and administrative identities separately. For procedure mode, the setup comments recommend procedure `EXECUTE` grants and explicitly say not to grant direct table DML or `db_owner` to the app identity. Keep `AppUser_Provision` limited to an operator/deployment identity. For inline mode, the setup comments show table permissions for the inline app identity; these are examples to tailor, not a complete permission test. Keep DDL and account provisioning outside runtime access. Provision the first user with the trusted operator utility described in the project README (`pnpm provision:user`, or `pnpm provision:user -- --mode=inline`); it prompts without echo and emits a salt/hash verifier statement. The site has no public registration flow.

Do not paste passwords into SQL source, repository files, browser UI, query strings or chat. Do not give the website's runtime identity `DELETE`, `ALTER`, `CONTROL`, `db_owner`, or arbitrary SQL execution. Review exact grants before running the application.

## 3. Schema objects and relationships

Both setup alternatives create these shared objects:

- `dbo.Department`: identity primary key `DepartmentID`, unique `DepartmentName`, and `IsActive` defaulting to true.
- `dbo.Employee`: identity primary key `EmployeeID`; name, email, department, title, salary, hire date, status, UTC create/update timestamps and `rowversion`. `Email` is unique; salary must be nonnegative; status is constrained to `Active`, `On leave`, or `Inactive`. `DepartmentID` is a required foreign key to `Department.DepartmentID`.
- `dbo.AppUser`: identity `AppUserID`, email and normalized email (unique normalized email), binary password salt/hash, active flag, failed-attempt/lockout state, last login and creation timestamps. Constraints require a 16-byte salt and 64-byte hash and nonnegative failed attempts. These are password verifiers, not plaintext passwords.
- `dbo.AuditEvent`: identity `AuditEventID`, UTC event time, actor, entity type and ID, action, access mode, changed-fields JSON and optional reason code. Checks constrain entity type to employee/user, access mode to procedures/inline and changed-fields to valid JSON. The event's entity ID is an audit reference, not a declared foreign key.
- `dbo.StaffSQLSchemaVersion`: integer version primary key and UTC application time. Setup records versions 2 and 3 when absent; these markers do not constitute an upgrade sequence.

Setup creates an employee filter/list index, an account login-state index and a descending audit-event index. It seeds five departments and twelve fictional employees only when the relevant tables are empty. Accounts are not seeded by those statements. No role/permission relationship table is present; README says sample users share the same tutorial operations.

## 4. Stored procedures by domain

The names and parameters below are read from `sql/setup.sql`. Parameters are SQL parameter names/types; optional defaults are noted. The descriptions are broad summaries of the procedure bodies, not claims about production behavior.

### Audit

- `dbo.AuditEvent_Record(@ActorEmail nvarchar(254), @EntityType nvarchar(20), @EntityID int, @Action nvarchar(40), @AccessMode nvarchar(20), @ChangedFieldsJson nvarchar(500), @ReasonCode nvarchar(40) = NULL)`: validates entity type, access mode, allowed base action (`create`, `update`, `status_change`, `deactivate`, `purge`, `login`) and JSON, then inserts an event.
- `dbo.AuditEvent_List(@TopCount int = 100)`: returns newest audit rows by identity, requiring count from 1 through 100.

### Department and employee

- `dbo.Department_List`: no declared parameters; returns active departments ordered by name.
- `dbo.Employee_List(@SearchTerm nvarchar(100) = NULL, @DepartmentID int = NULL, @Status nvarchar(20) = NULL, @PageNumber int = 1, @PageSize int = 50)`: searches first/last name, email or title, optionally filters department/status, validates status and pagination (page positive; size 1–200), and returns a page joined to department names. The repository obtains the total count with a separate parameterized `COUNT(*)` query; that count is not returned by this procedure.
- `dbo.Employee_Create(@FirstName nvarchar(60), @LastName nvarchar(60), @Email nvarchar(254), @DepartmentID int, @JobTitle nvarchar(100), @Salary decimal(12,2), @HireDate date, @Status nvarchar(20))`: validates status and nonnegative salary, inserts transactionally and returns the inserted employee joined to department.
- `dbo.Employee_Update(@EmployeeID int, @FirstName nvarchar(60), @LastName nvarchar(60), @Email nvarchar(254), @DepartmentID int, @JobTitle nvarchar(100), @Salary decimal(12,2), @HireDate date, @Status nvarchar(20))`: validates status/salary, updates fields and `UpdatedAt`, and selects the row. The source does not explicitly test update row count; a missing row yields no result row.
- `dbo.Employee_SetStatus(@EmployeeID int, @Status nvarchar(20))`: validates status, updates status and timestamp, returns the matching employee.
- `dbo.Employee_Purge(@EmployeeID int, @ConfirmedEmployeeID int, @ReasonCode nvarchar(40), @ActorEmail nvarchar(254))`: requires matching IDs and a reason in `test_cleanup`, `duplicate_record`, `data_correction`, `retention_request`; deletes exactly one row and writes a purge audit row in one transaction. It is a manual procedure and is not in the sample runtime's listed grants.

### SQL-backed accounts and login

- `dbo.AppUser_LoginLookup(@Email nvarchar(254))`: normalizes via lower/trim in SQL and returns a matching account's ID, normalized email, salt/hash, failed-attempt state, lock time and active flag.
- `dbo.AppUser_RecordLogin(@AppUserID int, @Succeeded bit)`: locks the account row for update. Success clears failures/lock and updates last-login UTC. Failure increments attempts (resetting expired lock count to one); five or more attempts sets a 15-minute lock.
- `dbo.AppUser_Provision(@Email nvarchar(254), @PasswordSalt varbinary(16), @PasswordHash varbinary(64))`: validates email shape/verifier sizes; upserts, activates and resets a normalized-email account, then returns ID and normalized email. Restrict this to trusted provisioning, never ordinary runtime access.
- `dbo.AppUser_List`: returns account listing fields but not salt/hash, ordered by normalized email.
- `dbo.AppUser_Create(@Email nvarchar(254), @PasswordSalt varbinary(16), @PasswordHash varbinary(64), @IsActive bit = 1)`: validates email/verifier size, inserts and returns non-secret account fields.
- `dbo.AppUser_Update(@AppUserID int, @Email nvarchar(254), @PasswordSalt varbinary(16) = NULL, @PasswordHash varbinary(64) = NULL, @IsActive bit = 1)`: validates email and paired verifier arguments; updates email/active and optionally verifier, resetting lockout state when a new password is supplied; returns non-secret fields.
- `dbo.AppUser_Deactivate(@AppUserID int, @ExpectedEmail nvarchar(254))`: requires normalized email confirmation, preserves at least one active account under row locks, deactivates if active and returns user plus `WasActive`.
- `dbo.AppUser_Purge(@AppUserID int, @ConfirmedAppUserID int, @ReasonCode nvarchar(40), @ActorEmail nvarchar(254))`: requires matching IDs and an allow-listed purge reason, captures the account's non-secret fields under lock before deleting, protects the last active account, writes the purge audit event transactionally, and returns the captured account snapshot. It is not among the sample runtime's listed grants; keep it out of ordinary application access.

Do not treat the above as a recommendation to expose all defined procedures to the site. Grant only procedures actually needed by application flows; notably neither purge procedure belongs in the README's ordinary procedure-mode grant list.

## 5. How Next.js calls procedures and maps results

Database repositories import `server-only`, obtain a shared `mssql` connection pool and bind typed values (`NVarChar`, `Int`, `Decimal`, `Date`, `Bit`, `VarBinary`) before execution. Procedure identifiers are literals in server code, e.g. `request.execute("dbo.Employee_List")`; values are bound separately, not concatenated into procedure names or SQL text. The result's `recordset` is translated by mapper functions into application types. Account/audit repositories similarly map database rows into restricted response shapes; password salt/hash never appear in managed-user list output.

The inline alternative also uses fixed statements in server repositories and typed `.input()` bindings. Its employee list interpolates only sort field and direction selected from hard-coded allow-lists; values remain bound parameters. It does not accept a query string as SQL. SQL Studio examples/reference material are educational; the separate teaching console described below is an execution endpoint, distinct from ordinary CRUD.

**Source-based illustrative invocation:** the following is an SSMS call shape copied from the known `Employee_List` signature, using known-safe sample arguments; it has not been run here. Run only in your disposable test database after setup. It requests the first page of 10 employees, with optional filters null:

```sql
EXEC dbo.Employee_List
    @SearchTerm = NULL,
    @DepartmentID = NULL,
    @Status = NULL,
    @PageNumber = 1,
    @PageSize = 10;
```

For setup-specific server connection examples, replace placeholders explicitly; do not mistake this placeholder for a real credential:

```dotenv
SQL_SERVER=<your-non-production-sql-server-host>
SQL_PORT=1433
SQL_DATABASE=<your-non-production-database>
SQL_USER=<least-privilege-runtime-user>
SQL_PASSWORD=<secret-from-protected-runtime-configuration>
SQL_ACCESS_MODE=procedures
STAFFSQL_SESSION_SECRET=<at-least-32-random-bytes>
```

## 6. Application request flows

### Example: employee read

1. `GET /api/employees` parses `mode`, page, page size, search, department, status, sort key and direction. It bounds/validates these values; invalid input returns HTTP 400.
2. `getRepository(mode)` selects demo data only when all required SQL connection values are absent. Partial SQL configuration throws rather than silently falling back. With SQL ready, it selects the procedure or inline repository.
3. Procedure repository binds search/department/status/page parameters and executes `dbo.Employee_List`; it makes a separate parameterized count query, maps rows and reports pagination. Departments are fetched through `dbo.Department_List`. The API returns data with no-store caching; unexpected SQL errors are logged server-side and become a generic 503 response.

### Example: employee mutation

For POST, API input validation precedes repository work. The repository begins a SQL transaction, binds each employee field, executes `dbo.Employee_Create`, maps the returned row and records audit metadata using that same transaction; commit occurs only after both succeed. A PATCH containing only `status` takes the focused status path; other PATCH bodies go through full employee input validation and update. DELETE in the route is a reversible status change to `Inactive`, not a SQL `DELETE`. Missing employees produce 404; validation errors 400; other errors generic 503. Employee audit events store actor, entity, action, mode, allow-listed changed-field names and reason code, not field values.

### Example: SQL-backed sign-in and account administration

Login rejects operation unless SQL is fully configured and checks same-origin browser request context. It validates credentials, normalizes email and uses the selected lookup path (procedure or fixed parameterized query). Password verification is performed in application code; missing accounts take a dummy-verification path. Inactive/locked users are rejected. Failed attempts and successful last-login state are recorded via the mode's fixed operation; success issues an HTTP-only session cookie with secure/same-site context. User-management repository functions bind inputs, generate password verifiers in app code and only return non-secret account data. Creation, update and deactivation plus audit use a shared transaction; password update resets lockout. Deactivation requires expected-email confirmation and refuses to leave zero active users. The UI/API validation layer handles input; database uniqueness/check constraints are a further integrity layer, not a substitute for validation.

### Audit reads and writes

`withSqlTransaction` commits work on success and rolls back on error. `recordSqlAuditEvent` filters changed fields through the audit allow-list, serializes JSON, binds fields and either executes `AuditEvent_Record` or inserts into the audit table depending on mode. Listing returns up to 100 newest events, via `AuditEvent_List` or a fixed inline SELECT, then maps base SQL actions to application action names. This is an application-generated audit trail: README warns it is not tamper-proof SQL Server Audit and does not capture DBA/SSMS actions outside the app.

## 7. Access mode, SQL Studio, and arbitrary SQL

`SQL_ACCESS_MODE=inline` selects inline as the default; otherwise the default is procedures. Standard employee, user, and audit API flows still use these fixed code paths: procedure calls with separately bound parameters, or fixed inline parameterized queries. Neither path takes browser-supplied SQL text.

The separate, opt-in **Teaching SQL console** is different: for signed-in same-origin requests, its server endpoint submits the supplied multi-statement T-SQL batch to SQL Server via `request.query()` using a distinct SQL Studio identity. This is unrestricted SQL execution, not a read-only query tool; statements can read or change data, perform DDL, delete records, or otherwise damage the connected database. The console is for an isolated, disposable, nonproduction teaching database only. Never enable or connect it to production or real HR data.

Enable it with server-only environment configuration:

```dotenv
SQL_STUDIO_ENABLED=true
SQL_STUDIO_USER=<dedicated-training-database-user>
SQL_STUDIO_PASSWORD=<secret-from-protected-runtime-configuration>
```

The regular SQL connection must also be configured (`SQL_SERVER` and `SQL_DATABASE` are shared; the ordinary app connection uses `SQL_USER`/`SQL_PASSWORD`). Studio environment values are read only by server code and are not sent to the browser; status reports readiness/missing names rather than credential values. The Studio pool uses encrypted TLS with certificate verification, a 10-second connection timeout, 30-second request timeout, and a separate pool. Input is limited to 64 KiB, each request times out after 30 seconds, and the UI displays at most 500 rows per result set (the returned row count indicates truncation). `GO` is not supported: it is a client-side SSMS batch separator, not T-SQL; submit statements without it. These limits do not make arbitrary execution safe.

Because unrestricted teaching SQL, seeding, and SQL restore need broad table/schema rights, assign this identity `db_owner` only in a dedicated disposable, nonproduction teaching database. Do not grant `db_owner` to the ordinary app identity, and never use the Studio identity against production. Studio runs the submitted batch under that database identity; it does not add per-user SQL permissions.

### Automatic fictional seed synchronization

After the first successful connection of the configured application SQL pool, the app schedules seed synchronization only when the separate SQL Studio identity is enabled and complete. It first verifies that the core StaffSQL tables and schema-version table exist; missing setup causes the sync to fail rather than creating a replacement application schema. Within a serializable transaction and application lock, it records seed version/hash history, inserts only missing fictional departments by department name, then inserts fictional employees only when their email is absent. Existing department-name matches are reused; employee email conflicts are skipped. It never updates or deletes existing department or employee rows, and it does not seed accounts or passwords. The history marker is protected by the lock and records seed key/version, content hash, inserted/skipped counts, and timestamp. This is additive sample-data synchronization, not a migration or reconciliation mechanism.

## 8. Server environment and secret boundaries

The ordinary SQL connector requires server-side `SQL_SERVER`, `SQL_DATABASE`, `SQL_USER`, `SQL_PASSWORD`; `SQL_PORT` is optional and defaults to 1433. The opt-in Studio identity separately requires `SQL_STUDIO_ENABLED=true`, `SQL_STUDIO_USER`, and `SQL_STUDIO_PASSWORD` (plus the shared server/database settings). It validates port range, configures TLS encryption and certificate verification (`encrypt: true`, `trustServerCertificate: false`), and applies finite connection/request timeouts and a shared bounded pool. `SQL_ACCESS_MODE` selects the default; `STAFFSQL_SESSION_SECRET` is required for session signing per README and should be at least 32 random bytes. Keep all values in ignored local `.env.local` for local development or protected hosting runtime configuration for deployment. Studio settings are server-only and must never use `NEXT_PUBLIC_*`. Restart/redeploy after changes as appropriate.

No secrets belong in `NEXT_PUBLIC_*`, browser code/storage, logs, source control, SQL setup scripts, setup downloads or user-facing status responses. The public browser is not a credential form. The SQL runtime account is a shared service identity, not an individual employee SQL login. The app's own signed session does not create per-user SQL permissions. The README also warns there are no roles: each signed-in sample account shares tutorial operations, so add proper authorization, MFA and organizational controls before adapting to sensitive data.

When all required SQL values are absent, demo mode is fictional, process-memory-backed and volatile. Partial configuration or an unreachable configured SQL server fails closed; do not expect fallback to demo to hide a misconfiguration. Never store real data in demo mode.

## 9. Least-privilege permissions

Use separate identities for schema setup/migrations, operator account provisioning and web runtime. The procedure setup comments provide an example `EXECUTE`-only list for department/employee operations, account login/list/create/update/deactivate and audit record/list. Tailor it to actual endpoints and mode. Do not grant `AppUser_Provision`, `Employee_Purge` or `AppUser_Purge` to ordinary runtime access unless a separately reviewed requirement explicitly demands it; README says purge procedures are not granted to the sample runtime principal.

For inline mode, setup comments show `SELECT, INSERT, UPDATE` on `dbo.Employee`, `SELECT` on `dbo.Department`, `SELECT, INSERT, UPDATE` on `dbo.AppUser`, and `SELECT, INSERT` on `dbo.AuditEvent`. Treat these as example permissions that need endpoint-by-endpoint review; inline implementation includes update/insert behavior, and no routine hard-delete. Keep `DELETE`, DDL privileges, `ALTER`, `CONTROL`, `db_owner` and arbitrary SQL execution away from the ordinary web identity. The separate Studio identity is an explicit exception only on a dedicated disposable nonproduction teaching database, where unrestricted exercises, seeding, and restore require broad rights; never point it at production. Check actual grants with a DBA; repository code does not establish effective permissions on a live server.

## 10. Upgrades, testing, backup, and restore drills

For existing databases, follow `sql/migrations/README.md` and the root README: take and verify an appropriate backup, clone to non-production, apply only matching current setup/migration guidance to the clone, inspect compatibility of tables/columns/constraints/indexes/procedures and other application objects, then exercise relevant application flows before scheduling production change. The baseline scripts are idempotent for the objects they create but are not a universal migration engine. Do not run both setup alternatives. Establish whether old app versions remain compatible and define a database rollback/recovery plan: reverting application code alone does not undo schema changes.

Test in a disposable SQL instance/database with the chosen setup and least-privilege runtime principal. Validate connection/TLS, reads and pagination, create/update/status change, duplicate/invalid inputs, login success/failure/lockout, user management, audit atomicity and audit field filtering. Verify the actual setup script compiles and inspect permissions and result shape. Test expected failures without using real personal information. The project README explicitly says SQL DDL, procedures, grants, TLS, login, persistence and backup/restore examples have not been verified against a live SQL Server.

Settings does not provide application backups; use SQL Server-native backup and restore for the training database (see `sql/operations/`).

The repository's `sql/operations/backup.sql` and `restore-drill.sql` remain operator-reviewed examples only. Review/edit SQLCMD placeholders, use an approved non-production source, verify native backups with checksums, and restore only to a separate disposable `*_RestoreTest` database. Protect backup files, restrict access, and define retention. Do not point an example restore at production or overwrite a source database.

## 11. Verification limits

This tutorial reflects source-code review only; it does not assert a connection to SQL Server or successful execution of any example. The `AppUser_Purge` procedure captures the account fields, including `@WasActive`, under lock before deletion, then returns that snapshot after the delete; this source-level fix still requires compilation and behavior checks on a disposable SQL Server. No live credentials or SQL execution were configured. No live SQL Server behavior, setup compilation, procedure invocation, GRANT effect, persistence, concurrency outcome, TLS negotiation, seed synchronization, or backup/restore has been verified here. The SQL and unrestricted Studio are educational only: never use them against production, and require review, testing, and an approved recovery plan for any database operation.
