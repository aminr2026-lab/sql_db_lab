# StaffSQL

StaffSQL is an educational SQL tutorial and employee directory web application.

> **Database Notice:** This website uses a **MySQL database** for live SQL query execution via the **MySQL Lab** tab. When no database is configured, the main directory runs in **fictional demo mode** (in-memory sample data). **Do not enter real employee or HR data.**

## Quick Start

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

- **Build & Typecheck:** `pnpm typecheck && pnpm build`
- **Production Start:** `pnpm start`

## Database Modes

1. **MySQL Lab (Live MySQL DB):** Connect to a MySQL database from the **MySQL Lab** tab in SQL Studio to run live SQL queries.
2. **Fictional Demo Mode:** When no SQL Server credentials are configured in `.env.local`, the employee directory, users, and audit log use in-memory fictional data (changes are lost on restart).
3. **Optional SQL Server Training Mode:** Supports fixed stored procedures (`sql/setup.sql`) or fixed parameterized queries (`sql/setup-inline.sql`) against a dedicated non-production SQL Server database.

## Environment Variables (`.env.local`)

Leave SQL settings blank for fictional demo mode, or configure them for a non-production database:

```dotenv
SQL_SERVER=your-sql-server-host
SQL_PORT=1433
SQL_DATABASE=your-nonproduction-training-database
SQL_USER=staffsql_app
SQL_PASSWORD=use-a-secret-manager
SQL_ACCESS_MODE=procedures
STAFFSQL_SESSION_SECRET=at-least-32-random-bytes

# Optional: enable only for a disposable teaching database
SQL_STUDIO_ENABLED=true
SQL_STUDIO_USER=staffsql_studio
SQL_STUDIO_PASSWORD=use-a-secret-manager
```

## Key Features

- **Employees (`/`):** Search, filter by department/status, sort, paginate, add/edit/deactivate fictional employees, and export the current page to CSV.
- **SQL Studio (`/sql`):**
  - **MySQL Lab:** Connect to a MySQL database and execute live SQL queries.
  - **Reference Library & Exercises:** 34 SQL examples and 24 practice exercises with hints and solutions.
  - **Teaching SQL Console:** Optional server-side T-SQL batch runner (requires `SQL_STUDIO_ENABLED=true`).
- **Users (`/users`):** Manage workspace accounts (create, edit, deactivate/reactivate).
- **Audit Log (`/audit`):** View recorded application changes.
- **Settings (`/settings`):** Inspect connection and seed-sync status (read-only).

## Account Provisioning

There is no public self-registration. To provision a SQL-backed account from the terminal:

```bash
pnpm provision:user
pnpm provision:user -- --mode=inline
```

## Documentation

See [docs/user-manual.md](docs/user-manual.md) for a concise user guide.
