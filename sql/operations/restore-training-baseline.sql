/*
  SQL Server full training-database restore example.
  Run only as an authorized DBA in a maintenance window on the self-managed SQL Server host.
  The selected .bak must be an approved, immutable backup stored where SQL Server can read it.
  This replaces the COMPLETE target database (data, schema, procedures, and database users).
  It does not restore instance-level logins, SQL Agent jobs, or other server-level objects.

  Safe default: @ExecuteRestore = 0. First run this file as preflight only, inspect every
  RESTORE HEADERONLY and RESTORE FILELISTONLY result, confirm the expected database, full
  backup type, backup-set position, timestamp, and logical/physical files, and verify the
  candidate is the intended version. Only then set @ExecuteRestore = 1, type the exact
  confirmation shown below, and rerun. Never run this against production or real HR data.
*/
:on error exit
USE [master];
SET NOCOUNT ON;

DECLARE @TrainingDatabase sysname = N'StaffSQL_Training';
DECLARE @BackupFile nvarchar(4000) = N'D:\SqlBackups\StaffSQL\Approved\StaffSQL_Training_Original.bak';
DECLARE @BackupSetPosition int = 1;
DECLARE @ExecuteRestore bit = 0;
DECLARE @TypedConfirmation nvarchar(300) = N'';
DECLARE @RequiredConfirmation nvarchar(300) = N'RESTORE ' + @TrainingDatabase + N' FROM APPROVED BACKUP';
DECLARE @SetSingleUserSql nvarchar(1000);
DECLARE @SetMultiUserSql nvarchar(1000);

IF @TrainingDatabase IN (N'master', N'model', N'msdb', N'tempdb')
    THROW 51010, 'Refusing to restore a SQL Server system database.', 1;
IF DB_ID(@TrainingDatabase) IS NULL
    THROW 51011, 'The fixed target training database must already exist.', 1;
IF @BackupFile IS NULL OR LEN(@BackupFile) = 0
    THROW 51012, 'Set the approved server-side .bak path first.', 1;
IF @BackupSetPosition < 1
    THROW 51013, 'Backup-set position must be a positive integer.', 1;

PRINT N'Fixed restore target and approved backup path:';
SELECT @TrainingDatabase AS TargetDatabase, @BackupFile AS ApprovedBackupFile, @BackupSetPosition AS BackupSetPosition;
PRINT N'Inspect RESTORE HEADERONLY: confirm DatabaseName matches the intended training database, BackupType is a full database backup (1), and the selected Position is correct.';
RESTORE HEADERONLY FROM DISK = @BackupFile;
PRINT N'Inspect RESTORE FILELISTONLY and confirm logical/physical file paths are appropriate for this same SQL Server instance.';
RESTORE FILELISTONLY FROM DISK = @BackupFile WITH FILE = @BackupSetPosition;
PRINT N'Verifying the selected backup set and checksums. This does not replace a periodic restore drill.';
RESTORE VERIFYONLY FROM DISK = @BackupFile WITH FILE = @BackupSetPosition, CHECKSUM;

IF @ExecuteRestore = 0
BEGIN
    PRINT N'PREFLIGHT ONLY: no database changes were made.';
    PRINT N'After manually reviewing the metadata and confirming the target, set @ExecuteRestore = 1 and @TypedConfirmation to:';
    PRINT @RequiredConfirmation;
    RETURN;
END;

IF @TypedConfirmation <> @RequiredConfirmation
    THROW 51014, 'Restore refused: typed confirmation does not match the fixed target.', 1;

SET @SetSingleUserSql = N'ALTER DATABASE ' + QUOTENAME(@TrainingDatabase) + N' SET SINGLE_USER WITH ROLLBACK IMMEDIATE;';
SET @SetMultiUserSql = N'ALTER DATABASE ' + QUOTENAME(@TrainingDatabase) + N' SET MULTI_USER;';

BEGIN TRY
    PRINT N'Taking the fixed training database to SINGLE_USER and terminating active connections.';
    EXEC sys.sp_executesql @SetSingleUserSql;

    RESTORE DATABASE @TrainingDatabase
    FROM DISK = @BackupFile
    WITH FILE = @BackupSetPosition, REPLACE, RECOVERY, CHECKSUM, STATS = 5;

    EXEC sys.sp_executesql @SetMultiUserSql;
    PRINT N'Full training database restore completed; the database is back in MULTI_USER mode.';
END TRY
BEGIN CATCH
    BEGIN TRY
        IF DB_ID(@TrainingDatabase) IS NOT NULL
            EXEC sys.sp_executesql @SetMultiUserSql;
    END TRY
    BEGIN CATCH
        PRINT N'WARNING: SQL Server could not return the target to MULTI_USER mode. A DBA must inspect and recover the database.';
    END CATCH;
    THROW;
END CATCH;
