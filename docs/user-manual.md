# StaffSQL User Manual

StaffSQL is available at **https://staffsql-gymbzyhc.manus.space**. It is a teaching and demonstration website for a small people directory and two server-side SQL Server access patterns. It is **not a production HR system**, an employee self-service portal, or a general-purpose SQL console. The published deployment currently has no SQL credentials configured and uses fictional demo data. No live SQL Server was configured or verified for this deployment. **Do not enter real employee or HR information.**

## Contents

1. [What StaffSQL is—and is not](#what-staffsql-isand-is-not)
2. [Before you begin: demo and configured SQL modes](#before-you-begin-demo-and-configured-sql-modes)
3. [Navigation and pages](#navigation-and-pages)
4. [Employee dashboard](#employee-dashboard)
5. [SQL Studio](#sql-studio)
6. [Settings and seed synchronization](#settings-and-seed-synchronization)
7. [Users and account management](#users-and-account-management)
8. [Audit log](#audit-log)
9. [Set up a non-production SQL Server](#set-up-a-non-production-sql-server)
10. [Account provisioning and sign-in](#account-provisioning-and-sign-in)
11. [Safety and upgrades](#safety-and-upgrades)
12. [Troubleshooting and common errors](#troubleshooting-and-common-errors)
13. [What the application does not support](#what-the-application-does-not-support)

## What StaffSQL is—and is not

StaffSQL illustrates two fixed, server-side ways for a Next.js application to access SQL Server: stored procedures prepared in SQL Server Management Studio (SSMS), or fixed parameterized SQL statements in Next.js repositories. Its employee directory, account-management screen, audit view, connection check, and SQL reference library make those patterns tangible.

Routine application CRUD is deliberately separate from the teaching console: normal employee, account, and audit operations use fixed stored procedures or fixed parameterized repository queries on the server, with validated/bound values. The browser does not connect directly to SQL Server and never receives database credentials. Separately, the optional SQL Studio teaching console submits a user-authored T-SQL batch to a server endpoint for execution by a dedicated training identity. That path can run DML and DDL and multiple statements; it is powerful and potentially destructive, not a safe extension of normal CRUD.

The example intentionally has no role-based HR authorization: every signed-in SQL account can perform the same tutorial operations, including managing users and employee records. It is not a complete identity, compliance, payroll, benefits, recruitment, or workforce-management product. Do not adapt it to sensitive or real records without a separate security, privacy, authorization, operational, and compliance design.

## Before you begin: demo and configured SQL modes

### Published deployment: fictional demo

At the published URL, SQL connection credentials have not been configured. The site uses a fictional sample employee dataset and in-process demo account and audit repositories. Demo changes exist only in the running server process. They **can disappear when the server restarts or the deployment instance is replaced**, and are not reliable storage or a backup. This demo is for exploration only; do not enter real HR data.

The code switches to demo data only when all required SQL connection values are absent. If configuration is partial or a configured database is unreachable, the application fails closed rather than silently replacing the requested SQL data with demo records. The live SQL connectivity panel does not contact a database when settings are absent.

Demo data is not a demonstration login account. Do not assume seeded usernames or passwords. The published fictional demo is usable without configuring a database account, but SQL-backed sign-in is unavailable until an operator provisions and configures it.

### Configured non-production SQL Server

When an operator has configured all required server-side settings and a compatible non-production SQL Server, the application can use persistent SQL-backed employee, account, and audit data. That is a distinct operating state from this published no-credentials demo. A connectivity result means the server accepted the panel's limited test; it is not a production-readiness certification. The panel checks `SELECT 1` and expected objects for the selected access mode. No live SQL Server was configured or verified for this deployment.

The UI may disable an action or show an error when its data source is unavailable, the SQL setup is incomplete, or an account/session is not configured. For example, the Employees “Add employee” button is disabled until employee data loads with a verified source. The database panel reports missing configuration or missing schema objects. User administration in the demo can operate on fictional in-memory accounts; SQL-backed account actions require complete SQL configuration and a compatible schema. Sign-in specifically requires a fully configured SQL Server and session secret.

## Navigation and pages

The sidebar labels the workspace **Northstar Studio**. The application has six routes/pages; sign-in is shown when needed, while the sidebar provides the five workspace destinations:

- **Employees** (`/`) — directory, summary metrics, team distribution, employee record actions, and export.
- **SQL Studio** (`/sql`) — choose an access pattern, inspect reference snippets, check server connectivity, and view setup guidance.
- **Users** (`/users`) — view and maintain application sign-in accounts.
- **Audit log** (`/audit`) — inspect the latest application-recorded changes.
- **Settings** (`/settings`) — view server-only database/training identity/seed status and the native-backup readiness panel.
- **Sign in** (`/login`) — authenticate to a configured SQL-backed deployment; this is not a public registration page.

The sidebar also identifies whether the profile is a fictional demo workspace or a SQL account. In SQL-backed operation, a **Sign out** control is shown on the employee page after sign-in. The theme control is available in the application chrome where displayed.

The selected SQL access mode is shared in the browser's local storage under `staffsql-access-mode`; it is a preference for selecting the application's fixed implementation, not a credential and not a way to connect to a different database. Changing the mode does not configure a server or make the two setup scripts interchangeable.

## Employee dashboard

### Read the summaries

The top cards show employees loaded on the current page and the number active there, active share for that page, the number of departments and those with people on the page, and average annual salary for the loaded page. The directory footer separately reports the total matching records and how many are loaded on the current page. These are page-level summaries where stated; filtering and paging affect what is loaded. The salary values are presented in USD. In demo mode they are fictional sample values.

The **Team distribution** panel shows department counts based on the currently loaded employees. Use it as a quick view rather than a company-wide report when the directory has multiple pages.

### Find, filter, sort, and page through records

1. Enter a name, email, or job-title term in **Search people…**. Search is case-insensitive and the app also matches names together. The search limit is 100 characters.
2. Choose a team in **All teams** or a specific department.
3. Choose **All status**, **Active**, **On leave**, or **Inactive**.
4. Click a table heading—Employee, Department, Role, Status, Salary / yr, or Joined—to sort that field. Click the same heading again to reverse the direction. Name, department, role, and status start ascending; salary and hire date start descending when first selected.
5. Use the previous/next page controls at the bottom. Changing search, filters, or sort returns to page one. The interface loads eight records per page.
6. **Export page** downloads a CSV of the currently loaded page, not every record matching the filters. Apply filters and move to the desired page before exporting. The CSV includes ID, names, email, department, title, salary, hire date, and status.

### Add or edit an employee

1. Select **Add employee** to open the form. The control is unavailable while records are loading or when the data source cannot be confirmed.
2. Enter first and last name, work email, department, job title, annual salary in USD, hire date, and status. Required fields must be valid; the app accepts a non-negative salary up to 10,000,000 and a real calendar date in `YYYY-MM-DD` form. Email must be valid and unique in the data store.
3. Select **Create employee**. If validation or saving fails, read the message in the form, correct the input, and try again.
4. To update a record, use its pencil/Edit control, change the fields, then choose **Save changes**. Employee IDs are retained; routine UI actions do not hard-delete records.

### Change employee status

Use the status control on a row to deactivate an employee; the app asks for confirmation and explains that the record is kept, not deleted. An inactive employee can be reactivated using the row's Reactivate control. Status values include Active, On leave, and Inactive. Changes may be reversible, but in demo mode they are still volatile.

## SQL Studio

### Choose an access mode

SQL Studio presents two alternatives; the mode selection also appears in the employee directory and other access-mode controls.

1. **SSMS stored procedures** (procedure mode): the database owns the approved operations. An operator creates the procedures in SSMS, and Next.js calls named procedures using the runtime SQL identity.
2. **Next.js parameterized SQL** (inline mode): fixed SQL statements live in server-side repositories, and values are bound as typed parameters. The browser does not execute those CRUD statements.

The choice selects between the normal app's existing fixed implementations. It does not configure credentials or change the target database. The separate **Teaching SQL console** below is an additional server-side path, not either CRUD mode. A configured deployment's default can be set with `SQL_ACCESS_MODE`; the UI remembers the selected mode in browser local storage.

### Run a teaching batch (separate, high-risk path)

The SQL page includes a **Teaching SQL console** separate from the read/copy reference library and normal app CRUD. When enabled and ready, enter a T-SQL batch and choose **Run batch**. The browser sends the text to the application server; the server executes the full batch against the configured `SQL_DATABASE` using the separate SQL Studio identity, then returns result sets, affected-row counts, and duration. This permits reads, inserts, updates, deletes, DDL, and multiple statements. A destructive or mistaken batch can permanently alter the target database. Use only an isolated, disposable training database with fictional data—never production or real HR data.

Execution requires all normal SQL application settings (`SQL_SERVER`, `SQL_DATABASE`, `SQL_USER`, `SQL_PASSWORD`), a signed-in SQL-backed user, and `SQL_STUDIO_ENABLED=true` plus `SQL_STUDIO_USER` and `SQL_STUDIO_PASSWORD`. The training identity must target the same dedicated database. It has broad `db_owner` authority within that one disposable training database to support teaching batches and seed operations; it must not be a production identity. Keep all values in the protected server environment.

A submitted request is limited to **64 KiB**, runs with a **30-second request timeout**, and displays at most **500 rows per result set** (additional rows are truncated in the display). `GO` is not supported: it is an SSMS client-side batch separator, not a T-SQL command. Submit statements without `GO`. Execution errors are returned as a bounded, redacted message; avoid putting secrets or sensitive data in query text.

### Browse reference snippets

Use the category list or the **Find a pattern…** search to narrow the reference library. Select an example to read its title, explanation, SQL Server/T-SQL code, and practice note. The **Copy** / **Copy code** controls copy the selected snippet to the clipboard if the browser allows clipboard access. Examples target SQL Server and the `dbo.Employee` / `dbo.Department` schema. Parameter placeholders in snippets are templates, not browser-executable input. Review and adapt any snippet with a qualified database operator before running it in an appropriate environment.

### Practice exercises and the optional practice schema

Below the teaching console, **Practice exercises** lists 24 graded tasks (Beginner, Intermediate, Advanced). Select one to read the task and a "check yourself" description of a correct result; reveal a **hint** and then the **solution** only when you need them. **Mark complete** records progress in your browser's local storage (this device only; **Reset progress** clears it). Solutions are one possible answer and have not been run against a live SQL Server by the project authors.

Some exercises and reference examples use the optional `practice` schema (projects, an employee–project bridge table, salary history, a view, functions and a trigger). Download it from the exercise page or `/api/setup-script?mode=practice` (file: `sql/practice/practice-schema.sql`) and run it in SSMS in the same disposable training database **after** the core setup script and after the demo seed has loaded. It is idempotent and isolated from the application's `dbo` objects; `sql/practice/practice-teardown.sql` removes it. Run exercise statements in the teaching console (if enabled) or in SSMS; wrap data changes in a transaction and roll back while practising.

### Check database connectivity

The **SQL Server connectivity** card performs a server-side test when SQL settings exist and provides **Test connection** to retry. Statuses mean:

- **Not configured** — no required SQL connection values are present; the app uses fictional demo data and the panel does not contact SQL Server.
- **Configuration incomplete** — only some required SQL values are present; add the missing server-side values. The app will not silently fall back to demo data.
- **SQL Server unreachable** — the connection test failed, or the port is invalid. The card offers a safe diagnostic code and general checks; it does not disclose raw driver errors or credentials.
- **Connected · schema ready** — the fixed test succeeded and the expected objects for the selected access mode were found.
- **Connected · setup needed** — SQL Server answered, but one or more expected tutorial objects are absent. Run the matching setup alternative after checking the target database.

The panel separately warns if the session secret is missing. A successful SQL connectivity test alone does not enable sign-in without `STAFFSQL_SESSION_SECRET` (at least 32 random bytes). It may list missing tutorial objects for the selected mode. Use **Environment setup guide** to return to the setup instructions. The panel never accepts or displays environment-variable values. It also reports whether the separate teaching identity and fictional seed synchronization are disabled, incomplete, pending, applied, or unavailable; SQL connection settings and these results are server-side status only.

The heading's setup download offers the selected setup script (`sql/setup.sql` in procedure mode or `sql/setup-inline.sql` in inline mode). These are alternatives. **Do not run both against the same database.**

## Settings and seed synchronization

Open **Settings** (`/settings`) for a server-side summary of the active data mode, separate teaching identity, and fictional seed synchronization status. Status responses are not a place to enter configuration: secret values are never displayed. In SQL mode, viewing settings requires sign-in.

### Fictional seed synchronization

After a successful connection-pool connection, if the separate Studio identity is fully configured and the selected core application schema is ready, StaffSQL automatically checks/applies its fictional seed synchronization. The connection-status card and Settings report progress/status; the first connection may therefore trigger seed writes. The sync inserts only missing fictional departments (by department name) and employees (by email); existing name/email conflicts are skipped, never overwritten. It does not update or delete existing rows, and it does not seed application users or passwords. It uses a serializable transaction, a transaction-scoped SQL application lock, and a version/content-hash marker to avoid repeating an unchanged seed. An operator can retry a pending sync from the connectivity card.

The published deployment currently has no SQL credentials and no live SQL tests; no external database or seed writes have been performed or verified for that deployment.

## Users and account management

The Users page lists application accounts in pages of eight, with account email/display name and ID, active/inactive status, visible lockout-until date where applicable, failed-attempt count, last sign-in, and account creation date. Password salts and hashes are not returned to the UI.

### Create an account

Choose **Add user**, enter an email and a password of 12–128 characters, and select **Create account**. Account creation in a configured SQL deployment creates a database-backed sign-in account. No public self-registration is provided: initial provisioning is performed by an operator as described below. Never use demo users or demo passwords as real identities.

### Update an account

Choose **Edit** on an account to change its email or optionally set a new password. Leave the optional new-password field empty if you are not changing it. Passwords are stored as salted verifiers; the application does not show existing passwords or verifiers. Current active status is displayed in the edit dialog; change status using the separate row action.

### Deactivate or reactivate

Use the power control and confirm the prompt. Status changes require confirmation of the account's current email. Deactivation preserves the account and its history but disables sign-in; reactivation allows sign-in again. At least one active account must remain, so attempting to deactivate the last active account is rejected. Routine app actions do not hard-delete accounts.

In a configured SQL deployment, users need an available database and appropriate setup. With partial SQL configuration the Users API locks management rather than treating it as demo mode; correct the server configuration. The UI may show a generic unavailable error if SQL access fails. Demo-mode account changes are fictional and volatile.

**Important limitation:** all signed-in accounts have the same sample permissions. There are no roles or per-user HR restrictions. Do not treat an account as an administrator boundary or use this sample to expose sensitive data.

## Audit log

The Audit log shows the latest 100 application-recorded events. Use the access selector to choose procedure or inline mode and **Refresh** to reload. Columns show:

- **When (UTC):** event time in UTC.
- **Actor:** the account email recorded as the actor (demo events may identify the visitor as “Demo visitor”).
- **Action:** the type of application operation, such as employee created/updated/status changed/deactivated or account created/updated/deactivated.
- **Record:** employee or account and its record ID.
- **Access:** SSMS/procedure mode, inline mode, or demo.
- **Fields:** allow-listed changed-field names; a reason code is shown when present.

The application audit log intentionally excludes passwords, password verifiers, credentials, SQL text, and field values. In demo mode, events are kept only in the process and may disappear on restart or replacement. With SQL Server, application audit rows are stored in the database as part of application mutations. This is not tamper-proof SQL Server Audit: direct DBA/SSMS changes outside the application are not recorded. In particular, an audit failure or unavailable database may prevent the audit page from loading; this page is not a live SQL audit feed.

## Set up a non-production SQL Server

Only an authorized operator should perform this setup. Use an isolated, non-production database and consult your organization's database and security procedures. No SQL Server for the published deployment has been configured or verified.

1. **Choose exactly one access mode.** Use `sql/setup.sql` for procedure mode or `sql/setup-inline.sql` for inline mode. These baseline scripts create the shared fictional Department, Employee, AppUser, audit, and schema-version structures and seed fictional tutorial records. Procedure mode also creates the stored procedures; inline mode intentionally does not create employee/authentication procedure dependencies. Both use the same general schema and are alternatives, not cumulative scripts.
2. **Review and run the selected setup in SSMS** against the intended non-production database. The scripts state SQL Server 2016 SP1+ requirements. Review the database name, existing schema and permissions first; the scripts are not a universal migration engine. Setup includes fictional example records, not an organization roster.
3. **Create the normal runtime SQL identity** with only operations required by the chosen CRUD mode. Keep provisioning and schema administration separate. Procedure mode should use exact procedure execution permissions; inline mode should use appropriately limited table permissions. Do not grant the normal CRUD identity `DELETE`, `db_owner`, `ALTER`, `CONTROL`, or arbitrary SQL execution. If deliberately enabling the separate teaching/backup/restore/seed features, configure a different `SQL_STUDIO_USER` / `SQL_STUDIO_PASSWORD` identity with `db_owner` limited to this one dedicated disposable training database only. This broad authority is required for full T-SQL teaching and replacement restore; never target production or real HR data.
4. **Provision an initial application account** from a trusted operator terminal (next section). There is no website self-registration.
5. **Set protected server-side environment variables** for the Next.js process, not in the browser. Required values are `SQL_SERVER`, `SQL_DATABASE`, `SQL_USER`, and `SQL_PASSWORD`; `SQL_PORT` is optional and defaults to 1433. Set `SQL_ACCESS_MODE` to `procedures` or `inline` to select the default. Set `STAFFSQL_SESSION_SECRET` to at least 32 random bytes. Use a secret manager or the host's protected runtime environment. For local development, use an ignored `.env.local`, then restart the app.
6. **Check the SQL Server connectivity card** for the selected mode. Resolve missing configuration or missing objects before using SQL-backed features. A test only establishes the limited connectivity/object-check result; verify actual behavior and permissions separately in the non-production environment.
7. **Only if needed, enable training operations deliberately.** Set `SQL_STUDIO_ENABLED=true`, `SQL_STUDIO_USER`, and `SQL_STUDIO_PASSWORD` in the protected environment. The separate identity connects to the same `SQL_SERVER`/`SQL_DATABASE` and needs broad `db_owner` only within the dedicated disposable training database. Enabling it makes arbitrary teaching batches and destructive restores possible. Leave it disabled otherwise.

The application uses TLS encryption and certificate verification. Do not weaken certificate validation to bypass TLS problems; correct the server certificate/trust configuration with the database operator.

### Account provisioning utility

On the trusted application/operator environment, the repository provides:

```bash
pnpm provision:user
pnpm provision:user -- --mode=inline
```

The utility prompts for a password without echo and emits a salt/hash verifier statement for the selected SQL mode. Review and execute the output only through an authorized, secure operator workflow. It does not write the plaintext password into project files. Keep generated output and secrets appropriately protected. The utility is not a public signup route and does not create an account through the website.

### Setup script and operational files

`sql/setup.sql` and `sql/setup-inline.sql` are separate baseline/setup alternatives. Schema version 2 is recorded; the scripts' idempotence for created objects does not turn them into a general-purpose migration engine. `sql/migrations/README.md` describes a safer upgrade process. `sql/operations/backup.sql` and `restore-drill.sql` are operator-reviewed examples with SQLCMD placeholders; they have not been executed against a live server. Edit only for an approved non-production source, verify backup checksums, and restore drills only to a separate disposable `*_RestoreTest` database.

## Account provisioning and sign-in

There is no public self-registration and no seeded demo credential to use. For SQL-backed sign-in, the operator must first set all required SQL connection values, install the matching schema, provision an account, and configure `STAFFSQL_SESSION_SECRET`. Then visit the sign-in page, choose the authentication data-access mode that matches the SQL setup, enter the provisioned email and password, and choose **Sign in securely**. Successful sign-in establishes an HTTP-only session cookie. Repeated failures can lock an account temporarily; the Users page reports failed attempts and lockout state when it can access the account store. Ask the system operator to check the account/configuration if you cannot sign in; do not share passwords in support messages.

If sign-in is unavailable because SQL or the session secret is not configured, the page explains that live access is locked. Do not attempt to bypass this with a demo credential or by entering connection credentials into the website.

## Safety and upgrades

- Treat this published site as a fictional demonstration. Do not enter real names, email addresses, salaries, or other HR/personal information. Demo changes are volatile and can disappear at server restart or replacement.
- Never paste SQL credentials or application secrets into the website, browser storage, source code, source control, chat, or URL query strings. The connection panel only reports missing variable names and safe status codes.
- Do not execute teaching batches or educational snippets on production or real HR data. The optional Teaching SQL console does execute arbitrary server-side T-SQL batches using its dedicated training identity; review every statement and restrict the identity to an isolated disposable database. Normal app CRUD remains on fixed stored procedures/parameterized repositories.
- Before a schema update, take and verify an appropriate backup, clone the database to non-production, review schema/object compatibility, run the matching upgrade/setup instructions on the clone, and validate relevant app behavior. Define a database recovery and application rollback plan; restoring an old application build does not automatically reverse a schema change.
- Protect backup files as sensitive data: encrypt them, restrict access, verify checksums, and apply retention controls. Test restores only in a separate disposable restore-test database. The sample backup and restore-drill scripts are examples, not verified operational procedures for your environment.
- The sample has no role-based access control, MFA, organizational controls, or tamper-proof database audit. Add and independently validate these controls before any sensitive-data use.

## Troubleshooting and common errors

| Message or symptom | What it means and what to do |
|---|---|
| **Not configured** | No required SQL credentials are configured. On the published deployment this is expected: explore fictional demo data only. To use SQL-backed data, an operator must configure the server environment; users cannot configure it in the browser. |
| **Configuration incomplete** / “Required server-side environment variables are missing” | Some but not all required connection values are present. The app fails closed. Ask the operator to complete `SQL_SERVER`, `SQL_DATABASE`, `SQL_USER`, and `SQL_PASSWORD` in the protected process environment and restart the app. |
| **SQL Server unreachable** | Check the host/database/user settings, optional TCP port (1–65535; default 1433), server availability, firewall/network path, and TLS certificate/trust. Use the displayed safe diagnostic code; raw driver details are deliberately withheld from the browser. |
| **Connected · setup needed** or “Missing tutorial objects” | The SQL host answered but the schema expected for the selected mode is missing or incomplete. Confirm the intended database and selected mode, then have an operator run only the matching setup alternative in non-production. |
| **Sign-in is unavailable until the SQL Server connection is fully configured** | Sign-in requires a fully configured SQL Server. Complete configuration and ensure an account is provisioned. |
| **Live SQL access is locked** / session secret warning | Configure `STAFFSQL_SESSION_SECRET` with at least 32 random bytes in the protected server environment, then restart or redeploy as appropriate. A connectivity test without a session secret does not enable live sign-in. |
| **The email or password is incorrect** | Check the provisioned account email and password, keyboard layout, and account status. Repeated failed attempts may cause a temporary lockout. Do not infer or guess credentials. |
| **User management is locked until SQL Server configuration is complete** | SQL settings are partial. Complete the required values; the app will not silently use demo accounts when some live settings are supplied. |
| **At least one active account must remain** | The last active account cannot be deactivated. Reactivate or retain another account before retrying. |
| **Employee could not be created; check for a duplicate email** | Email may already exist, or the backend/schema may reject the operation. Check the duplicate, form constraints, selected mode/schema, and operator logs. |
| **Invalid employee input** (email, salary, date, department, status) | Correct the highlighted field: valid email, a real `YYYY-MM-DD` date, non-negative salary within the stated limit, an existing department, and a supported status. |
| **Employee data could not be loaded** / source unverified | The employee API could not confirm a source or database operation failed. Check SQL configuration/schema and server logs with the operator. Until data loads, create/export controls may be unavailable. |
| **Audit history is unavailable** or no events shown | The audit view requires its data source. Check whether the SQL setup includes audit objects and whether the selected mode is correct. An empty list can simply mean no application changes have been recorded. Direct SSMS/DBA activity does not appear. |
| **Export page is disabled** | There are no employee rows loaded on the current page. Load matching records before exporting. The export includes only that page. |
| **Copied state does not appear** | Clipboard access may be blocked by the browser or page context. Copying a reference snippet does not execute it; use approved, secure means to review it. |
| **Teaching console is unavailable** | Verify complete normal SQL configuration, sign-in, and `SQL_STUDIO_ENABLED=true` with both Studio credentials. Ensure the training identity targets the configured database and the app is not in demo mode. |
| **Batch rejected / timed out / no rows shown** | Keep the batch under 64 KiB, omit `GO`, and allow for the 30-second timeout. The display caps each result set at 500 rows; use a narrower query if needed. Check the database operator's safe diagnostics. |

For persistent SQL errors, provide the operator with the page, selected access mode, exact user-facing error, and safe diagnostic code if shown. Never send passwords, connection strings, or real HR data in a troubleshooting request. Operators should consult protected server logs and database diagnostics.

## What the application does not support

- Normal app CRUD does not execute user-authored SQL: it uses fixed stored procedures or parameterized repositories. The optional Teaching SQL console is a separate server-side feature that executes full user-authored T-SQL batches with the dedicated training identity, including destructive DML/DDL; it is not appropriate for production or real HR data. `GO` is unsupported.
- It does not provide live database credentials or a website-based connection-configuration form.
- It does not provide public self-registration, pre-supplied demo passwords, role-based authorization, MFA, or fine-grained employee visibility.
- It does not hard-delete employee or account records through routine UI actions. Manual purge procedures in procedure-mode setup are explicit operator/database actions, require matching record IDs and an allow-listed reason, record a purge event, and are not granted to the sample runtime principal.
- It does not capture direct database administrator/SSMS changes in the application audit log or promise tamper-proof auditing.
- It cannot run T-SQL in fictional demo mode: the teaching console and exercises need a configured SQL Server (the demo has no SQL engine).
- It does not make demo data persistent. Configure and validate an appropriately secured non-production SQL Server for persistence; a SQL configuration failure is not a signal that demo storage is safe for real data.
- It does not provide in-app backup or restore. Use a separate native SQL Server backup process (see `sql/operations/`).
- It does not certify DDL, procedures, grants, TLS connectivity, sign-in, persistence, backup/restore, seed sync, or the teaching console against a live SQL Server. The published deployment has no SQL credentials and no live SQL tests; no external seed writes have been performed or verified.

## 14. Learning workflow improvements

SQL Studio includes a six-step guided path. Follow it from top to bottom if SQL Server is new to you: read and filter rows, join related tables, summarize data, think in sets, analyze across rows, and finish with transactions, parameterization, permissions, and indexes. The path is a navigation aid, not a formal certification; completion is stored only in the current browser.

The Safe demo query lab provides curated read-only T-SQL shapes and fictional sample result tables without connecting to SQL Server. It is designed for first contact with the material. Its result tables are fixtures and must not be interpreted as live query output.

Read-only exercises include an optional browser shape check. It looks for the main clauses required by the exercise and rejects common write/DDL/permission/backup/restore keywords. This check does not execute SQL, inspect a database, verify returned rows, or replace the configured teaching console or SSMS. Exercises involving writes, transactions, triggers, or the optional `practice` schema remain manual-review tasks and should be run only in the dedicated disposable training database.
