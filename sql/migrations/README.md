# Schema setup and migration guidance

The baseline setup scripts in this repository represent alternative setup modes. **Never run both baseline setup modes** against the same database. Follow only the setup instructions matching the intended deployment mode and the current project guidance.

For a schema update, take and verify an appropriate backup first, then clone the database into a non-production environment. Run only the matching current setup or migration instructions against that clone. Check schema and database-object compatibility (including tables, columns, constraints, indexes, procedures, and other objects used by the application) and exercise the relevant application behavior before planning a production change.

Consider whether the old application version remains compatible with the updated schema throughout deployment. A schema change may make application rollback unsafe or impossible without a separate, tested database recovery plan; identify these limitations and define a rollback approach before deployment. Do not assume that restoring an old application binary reverses a database migration.

These instructions are guidance only. No live SQL connection, migration, or SQL test has been performed here.
