# StaffSQL User Manual

> **Database Notice:** This website uses a **MySQL database** for live SQL query execution in the **MySQL Lab** tab. The main employee directory runs in **fictional demo mode** unless a backend database is configured. **Do not enter real employee or HR data.**

## 1. Navigation

- **Employees (`/`):** Browse, search, filter, sort, and manage fictional employee records.
- **SQL Studio (`/sql`):** Access the **MySQL Lab**, SQL reference library, practice exercises, and the Teaching SQL console.
- **Users (`/users`):** View, create, edit, and deactivate/reactivate workspace accounts.
- **Audit Log (`/audit`):** Review recorded changes made through the application.
- **Settings (`/settings`):** Check database connection and seed-sync status.
- **Sign In (`/login`):** Sign in when a live SQL-backed deployment is configured.

## 2. Employee Dashboard

- **Search & Filter:** Filter by name/email/title, department, or status (`Active`, `On leave`, `Inactive`).
- **Sort & Paginate:** Click column headers to sort; use the footer controls to move between pages (8 records per page).
- **Export:** Click **Export page** to download the currently loaded page as a CSV file.
- **Add / Edit / Status:** Use **Add employee** or a row's edit/status controls. Deactivating an employee keeps the record and can be reversed.

## 3. SQL Studio & MySQL Lab

- **MySQL Lab:** Open the **MySQL Lab** tab in SQL Studio to connect to a MySQL database (host, port, username, password, database) and execute live SQL queries.
- **Reference Library & Exercises:** Browse 34 SQL examples and 24 guided exercises with hints, solutions, and optional browser-side query shape checks.
- **Teaching SQL Console:** Available when `SQL_STUDIO_ENABLED=true` is configured on the server for a disposable training database.

## 4. Demo Mode vs. Live Database

- **Demo Mode:** Uses in-memory fictional data. Changes are temporary and reset when the server restarts.
- **Live Mode:** Persists data to the configured database. Never connect this application to production or real HR data.
