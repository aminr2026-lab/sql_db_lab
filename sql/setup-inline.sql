/*
  StaffSQL SQL Server setup — inline-query mode
  Run this script in SSMS against the intended database. Requires SQL Server 2016 SP1+
  for the table definitions below. This alternative intentionally creates no application
  stored procedures; Next.js owns the fixed parameterized employee and auth statements.
  No SQL login password or plaintext application password belongs in this file.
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

/*
  Provision the first account with scripts/create-app-user.mjs. It prompts without echo and
  emits only a salt/hash verifier statement. The website never accepts public registration.

  Least-privilege example for the inline runtime identity:
    GRANT SELECT, INSERT, UPDATE ON OBJECT::dbo.Employee TO [StaffAppInline];
    GRANT SELECT ON OBJECT::dbo.Department TO [StaffAppInline];
    GRANT SELECT, INSERT, UPDATE ON OBJECT::dbo.AppUser TO [StaffAppInline];
    GRANT SELECT, INSERT ON OBJECT::dbo.AuditEvent TO [StaffAppInline];

  Keep table DDL, account provisioning, and database ownership outside the runtime identity.
  Do not grant DELETE, ALTER, CONTROL, or arbitrary SQL execution to the website.
*/

IF NOT EXISTS (SELECT 1 FROM dbo.StaffSQLSchemaVersion WHERE Version = 2)
    INSERT dbo.StaffSQLSchemaVersion (Version) VALUES (2);
GO
IF NOT EXISTS (SELECT 1 FROM dbo.StaffSQLSchemaVersion WHERE Version = 3)
    INSERT dbo.StaffSQLSchemaVersion (Version) VALUES (3);
GO
