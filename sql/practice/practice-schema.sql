/*
  StaffSQL practice add-on (optional)
  ------------------------------------------------------------------
  Adds a richer, isolated practice schema on top of the core StaffSQL tables so the
  exercises in SQL Studio have many-to-many relationships, history data, a view,
  functions and a trigger to work with.

  Run AFTER sql/setup.sql or sql/setup-inline.sql (either mode), in the same NON-PRODUCTION
  training database. Everything lives in the [practice] schema; it does not alter
  dbo.Employee, dbo.Department or any application procedure. Safe to re-run (idempotent).
  Run sql/practice/practice-teardown.sql to remove it.

  All data is fictional. NOT verified against a live SQL Server by the project authors:
  review and test in a disposable database first. Requires SQL Server 2016 SP1+.
*/
SET NOCOUNT ON;
GO

IF SCHEMA_ID(N'practice') IS NULL EXEC (N'CREATE SCHEMA practice AUTHORIZATION dbo;');
GO

IF OBJECT_ID(N'practice.Project', N'U') IS NULL
BEGIN
    CREATE TABLE practice.Project
    (
        ProjectID int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Project PRIMARY KEY,
        ProjectName nvarchar(100) NOT NULL CONSTRAINT UQ_Project_ProjectName UNIQUE,
        DepartmentID int NOT NULL CONSTRAINT FK_Project_Department REFERENCES dbo.Department (DepartmentID),
        Budget decimal(14,2) NOT NULL CONSTRAINT CK_Project_Budget CHECK (Budget >= 0),
        StartDate date NOT NULL,
        EndDate date NULL,
        CONSTRAINT CK_Project_Dates CHECK (EndDate IS NULL OR EndDate >= StartDate)
    );
END;
GO

IF OBJECT_ID(N'practice.EmployeeProject', N'U') IS NULL
BEGIN
    CREATE TABLE practice.EmployeeProject
    (
        EmployeeID int NOT NULL CONSTRAINT FK_EmployeeProject_Employee REFERENCES dbo.Employee (EmployeeID),
        ProjectID int NOT NULL CONSTRAINT FK_EmployeeProject_Project REFERENCES practice.Project (ProjectID),
        ProjectRole nvarchar(40) NOT NULL,
        AllocationPercent tinyint NOT NULL CONSTRAINT CK_EmployeeProject_Allocation CHECK (AllocationPercent BETWEEN 1 AND 100),
        AssignedOn date NOT NULL,
        CONSTRAINT PK_EmployeeProject PRIMARY KEY (EmployeeID, ProjectID)
    );
END;
GO

IF OBJECT_ID(N'practice.SalaryHistory', N'U') IS NULL
BEGIN
    CREATE TABLE practice.SalaryHistory
    (
        SalaryHistoryID int IDENTITY(1,1) NOT NULL CONSTRAINT PK_SalaryHistory PRIMARY KEY,
        EmployeeID int NOT NULL CONSTRAINT FK_SalaryHistory_Employee REFERENCES dbo.Employee (EmployeeID),
        Salary decimal(12,2) NOT NULL CONSTRAINT CK_SalaryHistory_Salary CHECK (Salary >= 0),
        EffectiveFrom date NOT NULL,
        Reason nvarchar(40) NOT NULL,
        CONSTRAINT UQ_SalaryHistory_Employee_Date UNIQUE (EmployeeID, EffectiveFrom)
    );
END;
GO

IF OBJECT_ID(N'practice.ProjectBudgetLog', N'U') IS NULL
BEGIN
    CREATE TABLE practice.ProjectBudgetLog
    (
        LogID int IDENTITY(1,1) NOT NULL CONSTRAINT PK_ProjectBudgetLog PRIMARY KEY,
        ProjectID int NOT NULL,
        OldBudget decimal(14,2) NOT NULL,
        NewBudget decimal(14,2) NOT NULL,
        ChangedAt datetime2(0) NOT NULL CONSTRAINT DF_ProjectBudgetLog_ChangedAt DEFAULT SYSUTCDATETIME(),
        ChangedBy sysname NOT NULL CONSTRAINT DF_ProjectBudgetLog_ChangedBy DEFAULT SUSER_SNAME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM practice.Project)
BEGIN
    INSERT INTO practice.Project (ProjectName, DepartmentID, Budget, StartDate, EndDate)
    SELECT v.ProjectName, d.DepartmentID, v.Budget, v.StartDate, v.EndDate
    FROM (VALUES
        (N'Orion Platform Migration', N'Engineering', 450000.00, '2024-01-08', NULL),
        (N'Atlas API Gateway',        N'Engineering', 280000.00, '2023-06-01', '2024-09-30'),
        (N'Northstar Brand Refresh',  N'Design',      120000.00, '2024-03-04', '2024-12-20'),
        (N'Onboarding Experience',    N'People',       90000.00, '2024-02-12', NULL),
        (N'Office Consolidation',     N'Operations',  200000.00, '2023-09-18', '2025-03-31'),
        (N'Regional Sales Playbook',  N'Sales',       150000.00, '2024-05-06', NULL)
    ) AS v (ProjectName, DepartmentName, Budget, StartDate, EndDate)
    INNER JOIN dbo.Department AS d ON d.DepartmentName = v.DepartmentName;
END;
GO

-- Assignments: mostly same-department work plus a few cross-department placements
-- (deterministic, so every learner sees the same rows). Allocations are intentionally
-- not capped per person, so an exercise can find over-allocated employees.
INSERT INTO practice.EmployeeProject (EmployeeID, ProjectID, ProjectRole, AllocationPercent, AssignedOn)
SELECT
    e.EmployeeID,
    p.ProjectID,
    CASE e.EmployeeID % 3 WHEN 0 THEN N'Lead' WHEN 1 THEN N'Contributor' ELSE N'Reviewer' END,
    CAST(25 + (e.EmployeeID % 4) * 25 AS tinyint),
    DATEADD(DAY, e.EmployeeID % 60, p.StartDate)
FROM dbo.Employee AS e
INNER JOIN practice.Project AS p
    ON (p.DepartmentID = e.DepartmentID AND (e.EmployeeID + p.ProjectID) % 2 = 0)
    OR (e.EmployeeID + p.ProjectID) % 11 = 0
WHERE e.Status <> N'Inactive'
  AND NOT EXISTS (SELECT 1 FROM practice.EmployeeProject AS ep WHERE ep.EmployeeID = e.EmployeeID AND ep.ProjectID = p.ProjectID);
GO

INSERT INTO practice.SalaryHistory (EmployeeID, Salary, EffectiveFrom, Reason)
SELECT e.EmployeeID, CAST(ROUND(e.Salary * 0.85, 0) AS decimal(12,2)), e.HireDate, N'Hire'
FROM dbo.Employee AS e
WHERE NOT EXISTS (SELECT 1 FROM practice.SalaryHistory AS h WHERE h.EmployeeID = e.EmployeeID AND h.EffectiveFrom = e.HireDate);
GO

INSERT INTO practice.SalaryHistory (EmployeeID, Salary, EffectiveFrom, Reason)
SELECT e.EmployeeID, e.Salary, DATEADD(YEAR, 1, e.HireDate), N'Annual review'
FROM dbo.Employee AS e
WHERE DATEADD(YEAR, 1, e.HireDate) <= CAST(SYSUTCDATETIME() AS date)
  AND NOT EXISTS (SELECT 1 FROM practice.SalaryHistory AS h WHERE h.EmployeeID = e.EmployeeID AND h.EffectiveFrom = DATEADD(YEAR, 1, e.HireDate));
GO

-- A view that deliberately omits salary: expose only what a directory needs.
CREATE OR ALTER VIEW practice.vw_ActiveEmployeeDirectory
AS
SELECT e.EmployeeID,
       CONCAT(e.FirstName, N' ', e.LastName) AS FullName,
       e.Email,
       d.DepartmentName,
       e.JobTitle,
       e.HireDate
FROM dbo.Employee AS e
INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
WHERE e.Status = N'Active';
GO

-- Scalar function: whole years of service.
CREATE OR ALTER FUNCTION practice.fn_TenureYears (@HireDate date)
RETURNS int
AS
BEGIN
    DECLARE @Today date = CAST(SYSUTCDATETIME() AS date);
    RETURN DATEDIFF(YEAR, @HireDate, @Today)
         - CASE WHEN DATEADD(YEAR, DATEDIFF(YEAR, @HireDate, @Today), @HireDate) > @Today THEN 1 ELSE 0 END;
END;
GO

-- Inline table-valued function: people assigned to one project.
CREATE OR ALTER FUNCTION practice.fn_ProjectStaffing (@ProjectID int)
RETURNS TABLE
AS
RETURN
(
    SELECT e.EmployeeID, e.FirstName, e.LastName, ep.ProjectRole, ep.AllocationPercent
    FROM practice.EmployeeProject AS ep
    INNER JOIN dbo.Employee AS e ON e.EmployeeID = ep.EmployeeID
    WHERE ep.ProjectID = @ProjectID
);
GO

-- Trigger: log every budget change. Set-based: it must handle multi-row UPDATEs.
CREATE OR ALTER TRIGGER practice.tr_Project_BudgetChange
ON practice.Project
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(Budget) RETURN;

    INSERT INTO practice.ProjectBudgetLog (ProjectID, OldBudget, NewBudget)
    SELECT i.ProjectID, d.Budget, i.Budget
    FROM inserted AS i
    INNER JOIN deleted AS d ON d.ProjectID = i.ProjectID
    WHERE i.Budget <> d.Budget;
END;
GO
