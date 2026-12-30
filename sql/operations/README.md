# SQL Server backup and restore operations

These SQL files are operator-reviewed examples, not unattended procedures. Run them with the `sqlcmd` command-line tool or in SSMS with **Query → SQLCMD Mode** enabled. Edit the visible database and path settings for the approved non-production environment before use. No SQL Server connection or execution is performed by these examples.

## Training restore points

- [`create-training-backup.sql`](create-training-backup.sql) creates a uniquely named, full `COPY_ONLY` `.bak` candidate for `StaffSQL_Training`, applies checksum and compression, runs `RESTORE VERIFYONLY`, and displays the backup header for review. The SQL Server service account needs write access to the staging directory.
- [`restore-training-baseline.sql`](restore-training-baseline.sql) defaults to preflight-only. Review `RESTORE HEADERONLY`, `RESTORE FILELISTONLY`, and `RESTORE VERIFYONLY` output in a first run. Only after confirming the backup name, full-backup type, position, timestamp and file locations should an authorized DBA set the execution flag and exact typed confirmation, then run it again. It restores only the fixed training database and terminates active connections.

A generated candidate is not an immutable restore point merely because the SQL Server service created it. Promote approved files to versioned storage that trainers and the SQL Server service cannot overwrite (read-only for the SQL Server service after promotion, or an appropriate immutable storage/retention control). Keep the training SQL identity out of that storage and do not grant it server-level backup/restore permissions. The app's unrestricted teaching console must never accept a backup path or restore command from a browser user.

These examples are DBA-run SQLCMD operations; they do not yet provide an in-app Administrator button. For an in-app action, use an Administrator identity independent of the resettable training database and a fixed-target SQL Server host helper/job that can create candidate backups, promote approved versions, and restore only the selected protected version. Do not place a broad server-administrator credential in the browser or give it to `SQL_STUDIO_USER`.

A full `.bak` restore replaces the target database, including its data, schema, procedures, and database users. It does not restore SQL Server instance-level logins or SQL Agent jobs. Keep the target database name fixed, never use these examples for production, stop application/training connections before a restore, and rehearse recovery against a disposable clone. `RESTORE VERIFYONLY ... WITH CHECKSUM` checks backup readability and checksums; it does not prove that the database can be restored correctly or that the application will work. Periodic restore drills remain necessary.

## Sensitive contents and storage

Database backups can contain employee rows and password verifiers. Treat every backup as sensitive: encrypt it in transit and at rest, store it in an access-restricted location, limit access to authorized operators, and apply retention and disposal controls. Protect encryption keys separately and ensure they remain recoverable for the required retention period. Do not place real credentials in scripts or commit backup data to source control.

## Backup cadence

Choose full, differential, and (where applicable) transaction-log backup schedules to meet the service's approved recovery point objective (RPO) and recovery time objective (RTO), taking the database recovery model and operational capacity into account. Under the FULL or BULK_LOGGED recovery model, schedule and monitor log backups to prevent log growth and preserve the intended recovery chain. SIMPLE recovery does not support transaction-log backups for point-in-time recovery. Document retention, monitoring, and restore dependencies for the chosen plan.

## Verification and restore drills

Regularly restore to an isolated, distinct non-production target using the [`restore-drill.sql`](restore-drill.sql) guidance, validate database integrity and relevant application behavior, and record results. Never direct a drill at production, and never use `WITH REPLACE` for this drill.
