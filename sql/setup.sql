/*
  StaffSQL SQL Server setup
  Run this script in SSMS against the intended database. Requires SQL Server 2016 SP1+
  for CREATE OR ALTER PROCEDURE. Review the database name, backups and permissions first.
  No SQL login password or other credential belongs in this file.
*/
SET NOCOUNT ON;
GO

IF OBJECT_ID(N'dbo.Department', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Department
    (
        DepartmentID int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Department PRIMARY KEY,
        DepartmentName nvarchar(80) NOT NULL,
        IsActive bit NOT NULL CONSTRAINT DF_Department_IsActive DEFAULT (1),
        CONSTRAINT UQ_Department_DepartmentName UNIQUE (DepartmentName)
    );
END;
GO

IF OBJECT_ID(N'dbo.Employee', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Employee
    (
        EmployeeID int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Employee PRIMARY KEY,
        FirstName nvarchar(60) NOT NULL,
        LastName nvarchar(60) NOT NULL,
        Email nvarchar(254) NOT NULL,
        DepartmentID int NOT NULL,
        JobTitle nvarchar(100) NOT NULL,
        Salary decimal(12,2) NOT NULL,
        HireDate date NOT NULL,
        Status nvarchar(20) NOT NULL CONSTRAINT DF_Employee_Status DEFAULT (N'Active'),
        CreatedAt datetime2(0) NOT NULL CONSTRAINT DF_Employee_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt datetime2(0) NOT NULL CONSTRAINT DF_Employee_UpdatedAt DEFAULT SYSUTCDATETIME(),
        RowVer rowversion NOT NULL,
        CONSTRAINT UQ_Employee_Email UNIQUE (Email),
        CONSTRAINT CK_Employee_Salary CHECK (Salary >= 0),
        CONSTRAINT CK_Employee_Status CHECK (Status IN (N'Active', N'On leave', N'Inactive')),
        CONSTRAINT FK_Employee_Department FOREIGN KEY (DepartmentID)
            REFERENCES dbo.Department(DepartmentID)
    );
END;
GO

IF OBJECT_ID(N'dbo.AppUser', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AppUser
    (
        AppUserID int IDENTITY(1,1) NOT NULL CONSTRAINT PK_AppUser PRIMARY KEY,
        Email nvarchar(254) NOT NULL,
        NormalizedEmail nvarchar(254) NOT NULL,
        PasswordSalt varbinary(16) NOT NULL,
        PasswordHash varbinary(64) NOT NULL,
        IsActive bit NOT NULL CONSTRAINT DF_AppUser_IsActive DEFAULT (1),
        FailedAttempts int NOT NULL CONSTRAINT DF_AppUser_FailedAttempts DEFAULT (0),
        LockedUntil datetime2(0) NULL,
        LastLoginAt datetime2(0) NULL,
        CreatedAt datetime2(0) NOT NULL CONSTRAINT DF_AppUser_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_AppUser_NormalizedEmail UNIQUE (NormalizedEmail),
        CONSTRAINT CK_AppUser_FailedAttempts CHECK (FailedAttempts >= 0),
        CONSTRAINT CK_AppUser_PasswordSalt CHECK (DATALENGTH(PasswordSalt) = 16),
        CONSTRAINT CK_AppUser_PasswordHash CHECK (DATALENGTH(PasswordHash) = 64)
    );
END;
GO

IF OBJECT_ID(N'dbo.AuditEvent', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AuditEvent
    (
        AuditEventID bigint IDENTITY(1,1) NOT NULL CONSTRAINT PK_AuditEvent PRIMARY KEY,
        OccurredAtUtc datetime2(3) NOT NULL CONSTRAINT DF_AuditEvent_OccurredAtUtc DEFAULT SYSUTCDATETIME(),
        ActorEmail nvarchar(254) NOT NULL,
        EntityType nvarchar(20) NOT NULL,
        EntityID int NOT NULL,
        [Action] nvarchar(40) NOT NULL,
        AccessMode nvarchar(20) NOT NULL,
        ChangedFieldsJson nvarchar(500) NOT NULL CONSTRAINT DF_AuditEvent_ChangedFieldsJson DEFAULT (N'[]'),
        ReasonCode nvarchar(40) NULL,
        CONSTRAINT CK_AuditEvent_EntityType CHECK (EntityType IN (N'employee', N'user')),
        CONSTRAINT CK_AuditEvent_AccessMode CHECK (AccessMode IN (N'procedures', N'inline')),
        CONSTRAINT CK_AuditEvent_ChangedFieldsJson CHECK (ISJSON(ChangedFieldsJson) = 1)
    );
END;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.AuditEvent') AND name = N'IX_AuditEvent_AuditEventID')
    CREATE INDEX IX_AuditEvent_AuditEventID ON dbo.AuditEvent (AuditEventID DESC);
GO
IF OBJECT_ID(N'dbo.StaffSQLSchemaVersion', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.StaffSQLSchemaVersion
    (
        Version int NOT NULL CONSTRAINT PK_StaffSQLSchemaVersion PRIMARY KEY,
        AppliedAtUtc datetime2(3) NOT NULL CONSTRAINT DF_StaffSQLSchemaVersion_AppliedAtUtc DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF OBJECT_ID(N'dbo.StaffSQLSeedHistory', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.StaffSQLSeedHistory
    (
        SeedKey nvarchar(80) NOT NULL CONSTRAINT PK_StaffSQLSeedHistory PRIMARY KEY,
        SeedVersion int NOT NULL,
        ContentHash char(64) NOT NULL,
        InsertedDepartments int NOT NULL,
        InsertedEmployees int NOT NULL,
        SkippedEmployees int NOT NULL,
        AppliedAtUtc datetime2(3) NOT NULL CONSTRAINT DF_StaffSQLSeedHistory_AppliedAtUtc DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Department)
BEGIN
    INSERT INTO dbo.Department (DepartmentName)
    VALUES (N'Engineering'), (N'Design'), (N'People'), (N'Operations'), (N'Sales');
END;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Employee)
BEGIN
    SET IDENTITY_INSERT dbo.Employee ON;
    INSERT INTO dbo.Employee
        (EmployeeID, FirstName, LastName, Email, DepartmentID, JobTitle, Salary, HireDate, Status)
    VALUES
        (1031, N'Ahmed', N'Khan', N'gabriel.kim@example.test', 1, N'Platform Engineer', 139000, '2022-12-05', N'Active'),
        (1032, N'Fatima', N'Hassan', N'renee.foster@example.test', 3, N'Talent Lead', 117000, '2020-07-20', N'Active'),
        (1033, N'Omar', N'Mansour', N'james.park@example.test', 4, N'Workplace Coordinator', 79000, '2024-05-06', N'Active'),
        (1034, N'Mariam', N'Saleh', N'ines.costa@example.test', 5, N'Sales Operations Lead', 121000, '2021-08-30', N'Active'),
        (1035, N'Khalid', N'Nasser', N'marcus.reed@example.test', 2, N'UX Researcher', 108000, '2023-10-16', N'Active'),
        (1036, N'Layla', N'Hassan', N'leila.hassan@example.test', 1, N'Engineering Manager', 159000, '2019-03-11', N'Active'),
        (1037, N'Youssef', N'Haddad', N'elliot.brooks@example.test', 4, N'Operations Analyst', 87500, '2022-09-26', N'Inactive'),
        (1038, N'Noor', N'Rahman', N'sofia.garcia@example.test', 5, N'Account Executive', 104000, '2024-01-08', N'Active'),
        (1039, N'Youssef', N'Ali', N'noah.williams@example.test', 1, N'Frontend Engineer', 126000, '2020-11-02', N'Active'),
        (1040, N'Fatima', N'Saeed', N'priya.shah@example.test', 3, N'People Partner', 98000, '2023-06-19', N'On leave'),
        (1041, N'Omar', N'Mansour', N'theo.martin@example.test', 2, N'Product Designer', 112000, '2022-02-07', N'Active'),
        (1042, N'Mariam', N'Hassan', N'amara.chen@example.test', 1, N'Staff Engineer', 148000, '2021-04-12', N'Active');
    SET IDENTITY_INSERT dbo.Employee OFF;
    DBCC CHECKIDENT (N'dbo.Employee', RESEED, 1042) WITH NO_INFOMSGS;
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Employee') AND name = N'IX_Employee_Department_Status')
    CREATE INDEX IX_Employee_Department_Status
        ON dbo.Employee (DepartmentID, Status, LastName, EmployeeID)
        INCLUDE (FirstName, Email, JobTitle, Salary, HireDate);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.AppUser') AND name = N'IX_AppUser_LoginState')
    CREATE INDEX IX_AppUser_LoginState
        ON dbo.AppUser (NormalizedEmail, IsActive, LockedUntil)
        INCLUDE (FailedAttempts, LastLoginAt);
GO

CREATE OR ALTER PROCEDURE dbo.AuditEvent_Record
    @ActorEmail nvarchar(254), @EntityType nvarchar(20), @EntityID int,
    @Action nvarchar(40), @AccessMode nvarchar(20), @ChangedFieldsJson nvarchar(500),
    @ReasonCode nvarchar(40) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @EntityType IS NULL OR @EntityType NOT IN (N'employee', N'user') THROW 50020, 'Invalid audit entity type.', 1;
    IF @AccessMode IS NULL OR @AccessMode NOT IN (N'procedures', N'inline') THROW 50021, 'Invalid audit access mode.', 1;
    IF @Action IS NULL OR @Action NOT IN (N'create', N'update', N'status_change', N'deactivate', N'purge', N'login')
        THROW 50022, 'Invalid audit action.', 1;
    IF @ChangedFieldsJson IS NULL OR ISJSON(@ChangedFieldsJson) <> 1
        THROW 50023, 'Invalid audit changed-fields JSON.', 1;
    INSERT dbo.AuditEvent (ActorEmail, EntityType, EntityID, [Action], AccessMode, ChangedFieldsJson, ReasonCode)
    VALUES (@ActorEmail, @EntityType, @EntityID, @Action, @AccessMode, @ChangedFieldsJson, @ReasonCode);
END;
GO

CREATE OR ALTER PROCEDURE dbo.AuditEvent_List @TopCount int = 100
AS
BEGIN
    SET NOCOUNT ON;
    IF @TopCount < 1 OR @TopCount > 100 THROW 50024, 'TopCount must be between 1 and 100.', 1;
    SELECT TOP (@TopCount) AuditEventID, OccurredAtUtc, ActorEmail, EntityType, EntityID,
           [Action], AccessMode, ChangedFieldsJson, ReasonCode
    FROM dbo.AuditEvent ORDER BY AuditEventID DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.Department_List
AS
BEGIN
    SET NOCOUNT ON;
    SELECT DepartmentID, DepartmentName
    FROM dbo.Department
    WHERE IsActive = 1
    ORDER BY DepartmentName;
END;
GO

CREATE OR ALTER PROCEDURE dbo.Employee_List
    @SearchTerm nvarchar(100) = NULL,
    @DepartmentID int = NULL,
    @Status nvarchar(20) = NULL,
    @PageNumber int = 1,
    @PageSize int = 50
AS
BEGIN
    SET NOCOUNT ON;
    IF @PageNumber < 1 OR @PageSize < 1 OR @PageSize > 200
        THROW 50001, 'PageNumber must be positive and PageSize must be between 1 and 200.', 1;
    IF @Status IS NOT NULL AND @Status NOT IN (N'Active', N'On leave', N'Inactive')
        THROW 50002, 'Invalid employee status.', 1;

    DECLARE @Offset int = (@PageNumber - 1) * @PageSize;
    SELECT e.EmployeeID, e.FirstName, e.LastName, e.Email, e.DepartmentID,
           d.DepartmentName, e.JobTitle, e.Salary, e.HireDate, e.Status
    FROM dbo.Employee AS e
    INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
    WHERE (@SearchTerm IS NULL OR @SearchTerm = N''
        OR e.FirstName LIKE N'%' + @SearchTerm + N'%'
        OR e.LastName LIKE N'%' + @SearchTerm + N'%'
        OR e.Email LIKE N'%' + @SearchTerm + N'%'
        OR e.JobTitle LIKE N'%' + @SearchTerm + N'%')
      AND (@DepartmentID IS NULL OR e.DepartmentID = @DepartmentID)
      AND (@Status IS NULL OR e.Status = @Status)
    ORDER BY e.EmployeeID DESC
    OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
END;
GO

CREATE OR ALTER PROCEDURE dbo.Employee_Create
    @FirstName nvarchar(60), @LastName nvarchar(60), @Email nvarchar(254),
    @DepartmentID int, @JobTitle nvarchar(100), @Salary decimal(12,2),
    @HireDate date, @Status nvarchar(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Status NOT IN (N'Active', N'On leave', N'Inactive')
        THROW 50003, 'Invalid employee status.', 1;
    IF @Salary < 0 THROW 50004, 'Salary cannot be negative.', 1;
    DECLARE @created TABLE (EmployeeID int NOT NULL);
    BEGIN TRY
        BEGIN TRANSACTION;
        INSERT INTO dbo.Employee (FirstName, LastName, Email, DepartmentID, JobTitle, Salary, HireDate, Status)
        OUTPUT inserted.EmployeeID INTO @created(EmployeeID)
        VALUES (@FirstName, @LastName, @Email, @DepartmentID, @JobTitle, @Salary, @HireDate, @Status);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
    SELECT e.EmployeeID, e.FirstName, e.LastName, e.Email, e.DepartmentID,
           d.DepartmentName, e.JobTitle, e.Salary, e.HireDate, e.Status
    FROM dbo.Employee AS e
    INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
    INNER JOIN @created AS c ON c.EmployeeID = e.EmployeeID;
END;
GO

CREATE OR ALTER PROCEDURE dbo.Employee_Update
    @EmployeeID int, @FirstName nvarchar(60), @LastName nvarchar(60), @Email nvarchar(254),
    @DepartmentID int, @JobTitle nvarchar(100), @Salary decimal(12,2),
    @HireDate date, @Status nvarchar(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Status NOT IN (N'Active', N'On leave', N'Inactive')
        THROW 50003, 'Invalid employee status.', 1;
    IF @Salary < 0 THROW 50004, 'Salary cannot be negative.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        UPDATE dbo.Employee
        SET FirstName = @FirstName, LastName = @LastName, Email = @Email,
            DepartmentID = @DepartmentID, JobTitle = @JobTitle, Salary = @Salary,
            HireDate = @HireDate, Status = @Status, UpdatedAt = SYSUTCDATETIME()
        WHERE EmployeeID = @EmployeeID;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
    SELECT e.EmployeeID, e.FirstName, e.LastName, e.Email, e.DepartmentID,
           d.DepartmentName, e.JobTitle, e.Salary, e.HireDate, e.Status
    FROM dbo.Employee AS e
    INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
    WHERE e.EmployeeID = @EmployeeID;
END;
GO

CREATE OR ALTER PROCEDURE dbo.Employee_SetStatus
    @EmployeeID int, @Status nvarchar(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Status NOT IN (N'Active', N'On leave', N'Inactive')
        THROW 50003, 'Invalid employee status.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        UPDATE dbo.Employee
        SET Status = @Status, UpdatedAt = SYSUTCDATETIME()
        WHERE EmployeeID = @EmployeeID;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
    SELECT e.EmployeeID, e.FirstName, e.LastName, e.Email, e.DepartmentID,
           d.DepartmentName, e.JobTitle, e.Salary, e.HireDate, e.Status
    FROM dbo.Employee AS e
    INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
    WHERE e.EmployeeID = @EmployeeID;
END;
GO

CREATE OR ALTER PROCEDURE dbo.Employee_Purge
    @EmployeeID int, @ConfirmedEmployeeID int, @ReasonCode nvarchar(40), @ActorEmail nvarchar(254)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @EmployeeID IS NULL OR @ConfirmedEmployeeID IS NULL OR @EmployeeID <> @ConfirmedEmployeeID THROW 50025, 'Confirmation ID does not match.', 1;
    IF @ReasonCode IS NULL OR @ReasonCode NOT IN (N'test_cleanup', N'duplicate_record', N'data_correction', N'retention_request')
        THROW 50026, 'Invalid purge reason.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        DELETE FROM dbo.Employee WHERE EmployeeID = @EmployeeID;
        IF @@ROWCOUNT <> 1 THROW 50027, 'Employee not found.', 1;
        INSERT dbo.AuditEvent (ActorEmail, EntityType, EntityID, [Action], AccessMode, ChangedFieldsJson, ReasonCode)
        VALUES (@ActorEmail, N'employee', @EmployeeID, N'purge', N'procedures', N'[]', @ReasonCode);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.AppUser_LoginLookup
    @Email nvarchar(254)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP (1) AppUserID, NormalizedEmail, PasswordSalt, PasswordHash,
           FailedAttempts, LockedUntil, IsActive
    FROM dbo.AppUser
    WHERE NormalizedEmail = LOWER(LTRIM(RTRIM(@Email)));
END;
GO

CREATE OR ALTER PROCEDURE dbo.AppUser_RecordLogin
    @AppUserID int,
    @Succeeded bit
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @now datetime2(0) = SYSUTCDATETIME();
    DECLARE @failedAttempts int;
    DECLARE @lockedUntil datetime2(0);

    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT @failedAttempts = FailedAttempts, @lockedUntil = LockedUntil
        FROM dbo.AppUser WITH (UPDLOCK, HOLDLOCK)
        WHERE AppUserID = @AppUserID;

        IF @Succeeded = 1
        BEGIN
            UPDATE dbo.AppUser
            SET FailedAttempts = 0, LockedUntil = NULL, LastLoginAt = @now
            WHERE AppUserID = @AppUserID;
        END
        ELSE IF @failedAttempts IS NOT NULL
        BEGIN
            SET @failedAttempts = CASE WHEN @lockedUntil IS NOT NULL AND @lockedUntil <= @now THEN 1 ELSE @failedAttempts + 1 END;
            UPDATE dbo.AppUser
            SET FailedAttempts = @failedAttempts,
                LockedUntil = CASE WHEN @failedAttempts >= 5 THEN DATEADD(MINUTE, 15, @now) ELSE NULL END
            WHERE AppUserID = @AppUserID;
        END;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.AppUser_Provision
    @Email nvarchar(254),
    @PasswordSalt varbinary(16),
    @PasswordHash varbinary(64)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @NormalizedEmail nvarchar(254) = LOWER(LTRIM(RTRIM(@Email)));
    IF @NormalizedEmail = N'' OR @NormalizedEmail NOT LIKE N'%@%.%' THROW 50010, 'A valid email is required.', 1;
    IF DATALENGTH(@PasswordSalt) <> 16 OR DATALENGTH(@PasswordHash) <> 64 THROW 50011, 'The password verifier has an invalid size.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;
        IF EXISTS (SELECT 1 FROM dbo.AppUser WHERE NormalizedEmail = @NormalizedEmail)
            UPDATE dbo.AppUser
            SET Email = @Email, PasswordSalt = @PasswordSalt, PasswordHash = @PasswordHash,
                IsActive = 1, FailedAttempts = 0, LockedUntil = NULL
            WHERE NormalizedEmail = @NormalizedEmail;
        ELSE
            INSERT INTO dbo.AppUser (Email, NormalizedEmail, PasswordSalt, PasswordHash)
            VALUES (@Email, @NormalizedEmail, @PasswordSalt, @PasswordHash);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT AppUserID, NormalizedEmail FROM dbo.AppUser WHERE NormalizedEmail = @NormalizedEmail;
END;
GO

CREATE OR ALTER PROCEDURE dbo.AppUser_List
AS
BEGIN
    SET NOCOUNT ON;
    SELECT AppUserID, NormalizedEmail, IsActive, FailedAttempts, LockedUntil, LastLoginAt, CreatedAt
    FROM dbo.AppUser
    ORDER BY NormalizedEmail;
END;
GO

CREATE OR ALTER PROCEDURE dbo.AppUser_Deactivate
    @AppUserID int, @ExpectedEmail nvarchar(254)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @NormalizedEmail nvarchar(254) = LOWER(LTRIM(RTRIM(@ExpectedEmail)));
    DECLARE @WasActive bit = 0;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT @WasActive = IsActive FROM dbo.AppUser WITH (UPDLOCK, HOLDLOCK)
        WHERE AppUserID = @AppUserID AND NormalizedEmail = @NormalizedEmail;
        IF @@ROWCOUNT <> 1
            THROW 50028, 'User confirmation did not match.', 1;
        IF @WasActive = 1
           AND (SELECT COUNT(*) FROM dbo.AppUser WITH (UPDLOCK, HOLDLOCK) WHERE IsActive = 1) <= 1
            THROW 50012, 'At least one active account must remain.', 1;
        IF @WasActive = 1 UPDATE dbo.AppUser SET IsActive = 0 WHERE AppUserID = @AppUserID;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
    SELECT AppUserID, NormalizedEmail, IsActive, FailedAttempts, LockedUntil, LastLoginAt, CreatedAt, @WasActive AS WasActive
    FROM dbo.AppUser WHERE AppUserID = @AppUserID;
END;
GO

CREATE OR ALTER PROCEDURE dbo.AppUser_Create
    @Email nvarchar(254),
    @PasswordSalt varbinary(16),
    @PasswordHash varbinary(64),
    @IsActive bit = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @NormalizedEmail nvarchar(254) = LOWER(LTRIM(RTRIM(@Email)));
    IF @NormalizedEmail = N'' OR @NormalizedEmail NOT LIKE N'%@%.%' THROW 50010, 'A valid email is required.', 1;
    IF DATALENGTH(@PasswordSalt) <> 16 OR DATALENGTH(@PasswordHash) <> 64 THROW 50011, 'The password verifier has an invalid size.', 1;
    INSERT INTO dbo.AppUser (Email, NormalizedEmail, PasswordSalt, PasswordHash, IsActive)
    VALUES (@Email, @NormalizedEmail, @PasswordSalt, @PasswordHash, @IsActive);
    SELECT AppUserID, NormalizedEmail, IsActive, FailedAttempts, LockedUntil, LastLoginAt, CreatedAt
    FROM dbo.AppUser WHERE AppUserID = SCOPE_IDENTITY();
END;
GO

CREATE OR ALTER PROCEDURE dbo.AppUser_Update
    @AppUserID int,
    @Email nvarchar(254),
    @PasswordSalt varbinary(16) = NULL,
    @PasswordHash varbinary(64) = NULL,
    @IsActive bit = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @NormalizedEmail nvarchar(254) = LOWER(LTRIM(RTRIM(@Email)));
    IF @NormalizedEmail = N'' OR @NormalizedEmail NOT LIKE N'%@%.%' THROW 50010, 'A valid email is required.', 1;
    IF (@PasswordSalt IS NULL AND @PasswordHash IS NOT NULL) OR (@PasswordSalt IS NOT NULL AND @PasswordHash IS NULL)
        THROW 50011, 'The password verifier must include both salt and hash.', 1;
    IF @PasswordSalt IS NOT NULL AND (DATALENGTH(@PasswordSalt) <> 16 OR DATALENGTH(@PasswordHash) <> 64)
        THROW 50011, 'The password verifier has an invalid size.', 1;
    UPDATE dbo.AppUser
    SET Email = @Email, NormalizedEmail = @NormalizedEmail,
        PasswordSalt = COALESCE(@PasswordSalt, PasswordSalt), PasswordHash = COALESCE(@PasswordHash, PasswordHash),
        IsActive = @IsActive,
        FailedAttempts = CASE WHEN @PasswordHash IS NOT NULL THEN 0 ELSE FailedAttempts END,
        LockedUntil = CASE WHEN @PasswordHash IS NOT NULL THEN NULL ELSE LockedUntil END
    WHERE AppUserID = @AppUserID;
    SELECT AppUserID, NormalizedEmail, IsActive, FailedAttempts, LockedUntil, LastLoginAt, CreatedAt
    FROM dbo.AppUser WHERE AppUserID = @AppUserID;
END;
GO

CREATE OR ALTER PROCEDURE dbo.AppUser_Purge
    @AppUserID int, @ConfirmedAppUserID int, @ReasonCode nvarchar(40), @ActorEmail nvarchar(254)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @WasActive bit;
    DECLARE @NormalizedEmail nvarchar(254);
    DECLARE @FailedAttempts int;
    DECLARE @LockedUntil datetime2(0);
    DECLARE @LastLoginAt datetime2(0);
    DECLARE @CreatedAt datetime2(0);
    IF @AppUserID IS NULL OR @ConfirmedAppUserID IS NULL OR @AppUserID <> @ConfirmedAppUserID THROW 50025, 'Confirmation ID does not match.', 1;
    IF @ReasonCode IS NULL OR @ReasonCode NOT IN (N'test_cleanup', N'duplicate_record', N'data_correction', N'retention_request')
        THROW 50026, 'Invalid purge reason.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT @NormalizedEmail = NormalizedEmail, @WasActive = IsActive,
               @FailedAttempts = FailedAttempts, @LockedUntil = LockedUntil,
               @LastLoginAt = LastLoginAt, @CreatedAt = CreatedAt
        FROM dbo.AppUser WITH (UPDLOCK, HOLDLOCK)
        WHERE AppUserID = @AppUserID;
        IF @WasActive IS NULL THROW 50029, 'User not found.', 1;
        IF @WasActive = 1
           AND (SELECT COUNT(*) FROM dbo.AppUser WITH (UPDLOCK, HOLDLOCK) WHERE IsActive = 1) <= 1
            THROW 50012, 'At least one active account must remain.', 1;
        DELETE FROM dbo.AppUser WHERE AppUserID = @AppUserID;
        IF @@ROWCOUNT <> 1 THROW 50029, 'User not found.', 1;
        INSERT dbo.AuditEvent (ActorEmail, EntityType, EntityID, [Action], AccessMode, ChangedFieldsJson, ReasonCode)
        VALUES (@ActorEmail, N'user', @AppUserID, N'purge', N'procedures', N'[]', @ReasonCode);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
    SELECT @AppUserID AS AppUserID, @NormalizedEmail AS NormalizedEmail,
           @WasActive AS IsActive, @FailedAttempts AS FailedAttempts,
           @LockedUntil AS LockedUntil, @LastLoginAt AS LastLoginAt,
           @CreatedAt AS CreatedAt, @WasActive AS WasActive;
END;
GO

/*
  Least-privilege example. Provision the SQL database user separately; no password is stored here.
  Do not grant db_owner or direct table DML to the application identity when using procedure mode.
  Uncomment and tailor grants for the deployed application's database principal:

  GRANT EXECUTE ON OBJECT::dbo.Department_List TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.Employee_List TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.Employee_Create TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.Employee_Update TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.Employee_SetStatus TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.AppUser_LoginLookup TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.AppUser_RecordLogin TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.AppUser_List TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.AppUser_Create TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.AppUser_Update TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.AuditEvent_Record TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.AuditEvent_List TO [StaffAppExecutor];
  GRANT EXECUTE ON OBJECT::dbo.AppUser_Deactivate TO [StaffAppExecutor];

  Keep AppUser_Provision restricted to an operator or deployment principal. Do not grant it to the
  runtime identity used by the website.

  For inline-query mode, grant only the required SELECT/INSERT/UPDATE permissions on dbo.Employee
  and SELECT on dbo.Department to a separate application identity; never use a database owner.
*/

IF NOT EXISTS (SELECT 1 FROM dbo.StaffSQLSchemaVersion WHERE Version = 2)
    INSERT dbo.StaffSQLSchemaVersion (Version) VALUES (2);
GO
IF NOT EXISTS (SELECT 1 FROM dbo.StaffSQLSchemaVersion WHERE Version = 3)
    INSERT dbo.StaffSQLSchemaVersion (Version) VALUES (3);
GO
