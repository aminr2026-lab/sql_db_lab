/*
  SQL Server restore drill — operator review and edits are required.
  Never point this drill at production or restore over a production database.
  The target must be a distinct, disposable *_RestoreTest database.
  This file is documentation/example SQL; it has not been executed or tested.
*/

:setvar BackupFile "E:\\SqlBackups\\StaffApp_NonProduction_20261029_0125.bak"
:setvar RestoreDatabaseName "StaffApp_NonProduction_RestoreTest"

-- Step 1: inspect the backup's logical files before preparing the restore.
RESTORE FILELISTONLY
FROM DISK = N'$(BackupFile)';
GO

/*
  STOP AND REVIEW THE FILELISTONLY OUTPUT ABOVE.
  Replace BOTH placeholder logical file names and BOTH destination paths below
  with the actual logical names and suitable, distinct file paths based on that
  output and the target server's approved non-production storage locations.
  If the backup contains more data files, add a MOVE clause for each one.
  Confirm the target database name ends in _RestoreTest and is not production.
  Do not remove this safeguard or add WITH REPLACE.
*/

RESTORE DATABASE [$(RestoreDatabaseName)]
FROM DISK = N'$(BackupFile)'
WITH
    MOVE N'<REPLACE_WITH_DATA_LOGICAL_NAME_FROM_FILELISTONLY>'
         TO N'<REPLACE_WITH_NEW_NONPRODUCTION_DATA_FILE_PATH>',
    MOVE N'<REPLACE_WITH_LOG_LOGICAL_NAME_FROM_FILELISTONLY>'
         TO N'<REPLACE_WITH_NEW_NONPRODUCTION_LOG_FILE_PATH>',
    CHECKSUM,
    STATS = 10;
GO
