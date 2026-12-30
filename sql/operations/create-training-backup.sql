/*
  SQL Server training-database backup example.
  Run only as an authorized DBA on the self-managed SQL Server host.
  This creates a COPY_ONLY full backup candidate for the dedicated training database.
  It does not configure the StaffSQL web app or grant backup rights to SQL Studio users.

  Configure an existing staging directory that the SQL Server service account can write to.
  Promote a verified candidate to a separate read-only/immutable archive before treating it
  as an approved restore point. Do not store real HR data in this training database.
*/
:on error exit
USE [master];
SET NOCOUNT ON;

DECLARE @TrainingDatabase sysname = N'StaffSQL_Training';
DECLARE @StagingDirectory nvarchar(4000) = N'D:\SqlBackups\StaffSQL\Staging';
DECLARE @UtcStamp nvarchar(40) =
    REPLACE(REPLACE(REPLACE(REPLACE(CONVERT(nvarchar(23), SYSUTCDATETIME(), 126), N'-', N''), N':', N''), N'.', N''), N'T', N'_');
DECLARE @UniqueSuffix nvarchar(32) = REPLACE(CONVERT(nvarchar(36), NEWID()), N'-', N'');
DECLARE @BackupFile nvarchar(4000);
DECLARE @DirectorySeparator nvarchar(1) = CASE WHEN RIGHT(@StagingDirectory, 1) = N'\' THEN N'' ELSE N'\' END;

IF @TrainingDatabase IN (N'master', N'model', N'msdb', N'tempdb')
    THROW 51000, 'Refusing to back up a SQL Server system database.', 1;
IF DB_ID(@TrainingDatabase) IS NULL
    THROW 51001, 'The configured training database does not exist on this SQL Server.', 1;
IF @StagingDirectory IS NULL OR LEN(@StagingDirectory) = 0
    THROW 51002, 'Set an existing server-side staging directory first.', 1;
IF NOT EXISTS (SELECT 1 FROM sys.databases WHERE name = @TrainingDatabase AND state_desc = N'ONLINE')
    THROW 51003, 'The training database must be online before backup.', 1;

SET @BackupFile = @StagingDirectory + @DirectorySeparator
    + N'StaffSQL_Training_' + @UtcStamp + N'_' + @UniqueSuffix + N'.bak';

PRINT N'Creating a full COPY_ONLY training backup candidate at:';
SELECT @BackupFile AS CandidateBackupFile, @TrainingDatabase AS DatabaseName, SYSUTCDATETIME() AS RequestedAtUtc;
PRINT N'Pause training activity first if this backup must represent a specific lesson checkpoint.';

BACKUP DATABASE @TrainingDatabase
TO DISK = @BackupFile
WITH COPY_ONLY, INIT, CHECKSUM, COMPRESSION, STATS = 5;

RESTORE VERIFYONLY
FROM DISK = @BackupFile
WITH FILE = 1, CHECKSUM;

PRINT N'Backup candidate passed RESTORE VERIFYONLY. Review the header below and promote it to protected read-only storage before use as a restore point.';
RESTORE HEADERONLY FROM DISK = @BackupFile;
