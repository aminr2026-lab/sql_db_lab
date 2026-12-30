/*
  SQL Server backup example — operator review and edits are required.
  Run in SQLCMD mode only after confirming this is a non-production database
  and choosing a unique, approved backup destination.
  This file is documentation/example SQL; it has not been executed or tested.
*/

:setvar DatabaseName "StaffApp_NonProduction"
:setvar BackupFile "E:\\SqlBackups\\StaffApp_NonProduction_20261029_0125.bak"

BACKUP DATABASE [$(DatabaseName)]
TO DISK = N'$(BackupFile)'
WITH
    COPY_ONLY,
    CHECKSUM,
    COMPRESSION,
    STATS = 10;
GO

RESTORE VERIFYONLY
FROM DISK = N'$(BackupFile)'
WITH CHECKSUM;
GO
