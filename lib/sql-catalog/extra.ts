import type { SqlExample } from "./index";

/**
 * Additional reference topics. Examples that mention the [practice] schema need the optional
 * sql/practice/practice-schema.sql add-on (see README). Snippets are teaching templates and
 * have not been executed against a live SQL Server by the project authors.
 */
export const extraExamples: SqlExample[] = [
  {
    id: "constraints", category: "Schema & objects", level: "Beginner",
    title: "Constraints: PK, FK, UNIQUE, CHECK, DEFAULT",
    description: "Let the database enforce rules so bad data cannot get in, whatever the application does.",
    code: `CREATE TABLE dbo.Certification
(
    CertificationID int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Certification PRIMARY KEY,
    EmployeeID      int           NOT NULL CONSTRAINT FK_Certification_Employee REFERENCES dbo.Employee (EmployeeID),
    Code            nvarchar(20)  NOT NULL,
    IssuedOn        date          NOT NULL CONSTRAINT DF_Certification_IssuedOn DEFAULT (CAST(SYSUTCDATETIME() AS date)),
    ExpiresOn       date          NULL,
    CONSTRAINT UQ_Certification_Employee_Code UNIQUE (EmployeeID, Code),
    CONSTRAINT CK_Certification_Dates CHECK (ExpiresOn IS NULL OR ExpiresOn > IssuedOn)
);

-- Add a rule to an existing table (WITH CHECK validates existing rows too):
ALTER TABLE dbo.Certification WITH CHECK
    ADD CONSTRAINT CK_Certification_Code CHECK (LEN(Code) >= 3);

-- Each of these should FAIL, which is the point:
INSERT INTO dbo.Certification (EmployeeID, Code) VALUES (-1, N'AZ-900');            -- FK violation
INSERT INTO dbo.Certification (EmployeeID, Code, ExpiresOn) VALUES (1031, N'X1', NULL); -- CHECK violation`,
    note: "Name every constraint so error messages and later ALTER/DROP statements are readable. Run this in a disposable database: it creates a table."
  },
  {
    id: "datatypes", category: "Schema & objects", level: "Beginner",
    title: "Choosing data types",
    description: "Pick the narrowest correct type; understand the common traps with money, dates and text.",
    code: `SELECT
    CAST(10 AS int) / 4                      AS IntDivision,       -- 2   (integer math!)
    CAST(10 AS decimal(10,2)) / 4            AS DecimalDivision,   -- 2.500000
    CAST(0.1 AS float) + CAST(0.2 AS float)  AS FloatSum,          -- 0.30000000000000004 (approximate)
    CAST(0.1 AS decimal(5,2)) + CAST(0.2 AS decimal(5,2)) AS DecimalSum, -- 0.30 (exact)
    DATALENGTH(N'abc')                       AS NVarcharBytes,     -- 6 (2 bytes per character)
    DATALENGTH('abc')                        AS VarcharBytes,      -- 3
    SYSDATETIME()                            AS LocalTime,         -- server local time, datetime2
    SYSUTCDATETIME()                         AS UtcTime,           -- store timestamps in UTC
    TRY_CAST(N'2024-02-30' AS date)          AS BadDate,           -- NULL instead of an error
    TRY_CONVERT(int, N'12x')                 AS BadInt;            -- NULL

-- Rules of thumb used by this project's schema:
--   money        -> decimal(p,s)       (never float/real)
--   timestamps   -> datetime2(0..7)    (prefer over datetime; store UTC)
--   date only    -> date
--   Unicode text -> nvarchar(n)        (varchar only if you are sure it is ASCII)
--   flags        -> bit
--   row version  -> rowversion         (optimistic concurrency)`,
    note: "Implicit conversions can silently hurt index usage and change results. Compare like types, and use TRY_CAST / TRY_CONVERT for untrusted input."
  },
  {
    id: "views", category: "Schema & objects", level: "Intermediate",
    title: "Views",
    description: "Give consumers a stable, narrower shape of the data, for example a directory without salary.",
    code: `-- Requires the optional practice add-on (sql/practice/practice-schema.sql)
-- CREATE OR ALTER VIEW must be the first statement in its batch (separate with GO in SSMS).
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

-- Use it like a table:
SELECT FullName, DepartmentName, JobTitle
FROM practice.vw_ActiveEmployeeDirectory
WHERE DepartmentName = N'Engineering'
ORDER BY FullName
LIMIT 10;

-- Security pattern: grant the view, not the base table.
-- GRANT SELECT ON practice.vw_ActiveEmployeeDirectory TO [report_reader];`,
    note: "A plain view stores no data; it is a saved query. Avoid ORDER BY inside a view definition (it does not guarantee output order) and avoid stacking many views, which hides cost."
  },
  {
    id: "functions-udf", category: "Schema & objects", level: "Intermediate",
    title: "User-defined functions",
    description: "Scalar vs inline table-valued functions, and why the inline form usually performs better.",
    code: `-- Requires the optional practice add-on
-- Scalar function: one value per call
SELECT
       e.EmployeeID, e.LastName,
       practice.fn_TenureYears(e.HireDate) AS TenureYears
FROM dbo.Employee AS e
ORDER BY e.HireDate
LIMIT 10;

-- Inline table-valued function: behaves like a parameterized view
SELECT s.FirstName, s.LastName, s.ProjectRole, s.AllocationPercent
FROM practice.fn_ProjectStaffing(1) AS s
ORDER BY s.AllocationPercent DESC, s.LastName;

-- APPLY runs the function once per outer row:
SELECT p.ProjectName, s.FirstName, s.LastName
FROM practice.Project AS p
CROSS APPLY practice.fn_ProjectStaffing(p.ProjectID) AS s;`,
    note: "Scalar functions can run row by row and block parallelism on older versions; prefer an inline table-valued function or plain expression for hot paths. Functions cannot change data."
  },
  {
    id: "triggers", category: "Schema & objects", level: "Advanced",
    title: "Triggers (inserted and deleted)",
    description: "Run set-based logic automatically after data changes, such as an audit trail.",
    code: `-- Requires the optional practice add-on (the trigger is created by that script)
CREATE OR ALTER TRIGGER practice.tr_Project_BudgetChange
ON practice.Project
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE(Budget) RETURN;           -- skip if Budget was not in the SET list

    INSERT INTO practice.ProjectBudgetLog (ProjectID, OldBudget, NewBudget)
    SELECT i.ProjectID, d.Budget, i.Budget  -- deleted = old values, inserted = new values
    FROM inserted AS i
    INNER JOIN deleted AS d ON d.ProjectID = i.ProjectID
    WHERE i.Budget <> d.Budget;
END;

-- Try it: a multi-row update fires the trigger ONCE with many rows.
UPDATE practice.Project SET Budget = Budget * 1.05 WHERE DepartmentID = 1;
SELECT * FROM practice.ProjectBudgetLog ORDER BY LogID DESC LIMIT 10;`,
    note: "A trigger fires once per statement, not per row, so never assume inserted/deleted hold a single row. Triggers are invisible to callers; document them and keep them small."
  },
  {
    id: "temp-tables", category: "Schema & objects", level: "Intermediate",
    title: "Temp tables vs table variables vs CTEs",
    description: "Choose the right short-lived structure for intermediate results.",
    code: `-- Temp table: real statistics, can be indexed, visible to nested procedures, lives for the session
CREATE TABLE #DeptTotals (DepartmentID int PRIMARY KEY, Headcount int NOT NULL, Payroll decimal(14,2) NOT NULL);

INSERT INTO #DeptTotals (DepartmentID, Headcount, Payroll)
SELECT DepartmentID, COUNT(*), SUM(Salary)
FROM dbo.Employee
WHERE Status = N'Active'
GROUP BY DepartmentID;

SELECT d.DepartmentName, t.Headcount, t.Payroll
FROM #DeptTotals AS t
INNER JOIN dbo.Department AS d ON d.DepartmentID = t.DepartmentID;

DROP TABLE #DeptTotals;

-- Table variable: scoped to the batch, good for small row counts
DECLARE @Recent TABLE (EmployeeID int PRIMARY KEY, HireDate date);
INSERT INTO @Recent SELECT EmployeeID, HireDate FROM dbo.Employee WHERE HireDate >= DATEADD(YEAR, -1, SYSUTCDATETIME());
SELECT COUNT(*) AS RecentHires FROM @Recent;

-- CTE: a named query for ONE following statement; it is not materialized storage
WITH Recent AS (SELECT EmployeeID FROM dbo.Employee WHERE HireDate >= DATEADD(YEAR, -1, SYSUTCDATETIME()))
SELECT COUNT(*) AS RecentHires FROM Recent;`,
    note: "Rule of thumb: CTE for readability, temp table when you reuse a larger result several times or need indexes/statistics, table variable for small sets."
  },
  {
    id: "many-to-many", category: "Joins", level: "Intermediate",
    title: "Many-to-many joins (bridge table)",
    description: "Resolve employees and projects through the EmployeeProject association table.",
    code: `-- Requires the optional practice add-on
SELECT p.ProjectName,
       e.FirstName + N' ' + e.LastName AS Employee,
       ep.ProjectRole,
       ep.AllocationPercent
FROM practice.EmployeeProject AS ep
INNER JOIN dbo.Employee       AS e ON e.EmployeeID = ep.EmployeeID
INNER JOIN practice.Project   AS p ON p.ProjectID  = ep.ProjectID
ORDER BY p.ProjectName, ep.AllocationPercent DESC;

-- Projects with NO staff (anti-join using LEFT JOIN ... IS NULL):
SELECT p.ProjectName
FROM practice.Project AS p
LEFT JOIN practice.EmployeeProject AS ep ON ep.ProjectID = p.ProjectID
WHERE ep.ProjectID IS NULL;

-- People allocated over 100% across projects:
SELECT e.EmployeeID, e.LastName, SUM(ep.AllocationPercent) AS TotalAllocation
FROM practice.EmployeeProject AS ep
INNER JOIN dbo.Employee AS e ON e.EmployeeID = ep.EmployeeID
GROUP BY e.EmployeeID, e.LastName
HAVING SUM(ep.AllocationPercent) > 100;`,
    note: "The composite primary key (EmployeeID, ProjectID) stops the same assignment being recorded twice. Joining through the bridge table is how any many-to-many relationship is queried."
  },
  {
    id: "rollup", category: "Functions", level: "Intermediate",
    title: "ROLLUP, CUBE & GROUPING SETS",
    description: "Subtotals and grand totals in a single aggregate query.",
    code: `SELECT d.DepartmentName,
       e.Status,
       COUNT(*)      AS Headcount,
       SUM(e.Salary) AS Payroll,
       GROUPING(d.DepartmentName) AS IsDeptTotal,
       GROUPING(e.Status)         AS IsStatusTotal
FROM dbo.Employee AS e
INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
GROUP BY ROLLUP (d.DepartmentName, e.Status)   -- detail, per-department subtotal, grand total
ORDER BY GROUPING(d.DepartmentName), d.DepartmentName, GROUPING(e.Status), e.Status;

-- GROUPING SETS picks exactly the groupings you want:
SELECT d.DepartmentName, e.Status, COUNT(*) AS Headcount
FROM dbo.Employee AS e
INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
GROUP BY GROUPING SETS ((d.DepartmentName), (e.Status), ());`,
    note: "GROUPING() returns 1 on the subtotal rows where that column is collapsed, so you can tell a real NULL from a total row."
  },
  {
    id: "intersect-apply", category: "Logic & sets", level: "Intermediate",
    title: "INTERSECT, EXCEPT & APPLY",
    description: "Compare result sets, and run a correlated subquery or function per row.",
    code: `-- Employees who are active AND hired in the last two years
SELECT EmployeeID FROM dbo.Employee WHERE Status = N'Active'
INTERSECT
SELECT EmployeeID FROM dbo.Employee WHERE HireDate >= DATEADD(YEAR, -2, SYSUTCDATETIME());

-- Departments that have NO active employees
SELECT DepartmentID FROM dbo.Department
EXCEPT
SELECT DepartmentID FROM dbo.Employee WHERE Status = N'Active';

-- Top 2 best-paid active employees per department (CROSS APPLY with LIMIT)
SELECT d.DepartmentName, top2.FirstName, top2.LastName, top2.Salary
FROM dbo.Department AS d
CROSS APPLY
(
    SELECT e.FirstName, e.LastName, e.Salary
    FROM dbo.Employee AS e
    WHERE e.DepartmentID = d.DepartmentID AND e.Status = N'Active'
    ORDER BY e.Salary DESC, e.EmployeeID
    LIMIT 2
) AS top2
ORDER BY d.DepartmentName, top2.Salary DESC;`,
    note: "INTERSECT and EXCEPT compare whole rows and remove duplicates. OUTER APPLY keeps outer rows with no match, like a LEFT JOIN."
  },
  {
    id: "merge", category: "Advanced T-SQL", level: "Advanced",
    title: "MERGE (upsert) with OUTPUT",
    description: "Insert, update or delete in one statement based on a match condition.",
    code: `-- Requires the optional practice add-on. Synchronise one employee's allocations to a desired list.
DECLARE @EmployeeID int = 1031;
DECLARE @Desired TABLE (ProjectID int PRIMARY KEY, ProjectRole nvarchar(40), AllocationPercent tinyint);
INSERT INTO @Desired VALUES (1, N'Lead', 50), (2, N'Contributor', 25);

BEGIN TRANSACTION;

MERGE practice.EmployeeProject WITH (HOLDLOCK) AS target
USING @Desired AS source
   ON target.EmployeeID = @EmployeeID AND target.ProjectID = source.ProjectID
WHEN MATCHED AND (target.ProjectRole <> source.ProjectRole OR target.AllocationPercent <> source.AllocationPercent) THEN
    UPDATE SET ProjectRole = source.ProjectRole, AllocationPercent = source.AllocationPercent
WHEN NOT MATCHED BY TARGET THEN
    INSERT (EmployeeID, ProjectID, ProjectRole, AllocationPercent, AssignedOn)
    VALUES (@EmployeeID, source.ProjectID, source.ProjectRole, source.AllocationPercent, CAST(SYSUTCDATETIME() AS date))
WHEN NOT MATCHED BY SOURCE AND target.EmployeeID = @EmployeeID THEN
    DELETE
OUTPUT $action AS MergeAction, inserted.ProjectID AS NewProjectID, deleted.ProjectID AS OldProjectID;

ROLLBACK TRANSACTION;  -- change to COMMIT once you are happy with the result`,
    note: "MERGE has a history of edge-case bugs and race conditions; use HOLDLOCK, end the statement with a semicolon, and consider separate UPDATE / INSERT statements when clarity matters more than brevity."
  },
  {
    id: "pivot", category: "Advanced T-SQL", level: "Advanced",
    title: "PIVOT and UNPIVOT",
    description: "Turn row values into columns for cross-tab reports, and back again.",
    code: `-- Headcount per department, with one column per status
SELECT DepartmentName, [Active], [On leave], [Inactive]
FROM
(
    SELECT d.DepartmentName, e.Status, e.EmployeeID
    FROM dbo.Employee AS e
    INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
) AS src
PIVOT (COUNT(EmployeeID) FOR Status IN ([Active], [On leave], [Inactive])) AS pvt
ORDER BY DepartmentName;

-- The same result with conditional aggregation (often clearer and more flexible)
SELECT d.DepartmentName,
       SUM(CASE WHEN e.Status = N'Active'   THEN 1 ELSE 0 END) AS [Active],
       SUM(CASE WHEN e.Status = N'On leave' THEN 1 ELSE 0 END) AS [On leave],
       SUM(CASE WHEN e.Status = N'Inactive' THEN 1 ELSE 0 END) AS [Inactive]
FROM dbo.Employee AS e
INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
GROUP BY d.DepartmentName;`,
    note: "PIVOT needs the output column list written out in advance. For a dynamic column list you must build the statement as text, so allowlist and QUOTENAME every name (see Dynamic SQL)."
  },
  {
    id: "dynamic-sql", category: "Advanced T-SQL", level: "Advanced",
    title: "Dynamic SQL with sp_executesql",
    description: "Build a query at run time without opening the door to SQL injection.",
    code: `DECLARE @SortColumn sysname = N'HireDate';      -- identifiers cannot be parameters
DECLARE @Direction  nvarchar(4) = N'DESC';
DECLARE @MinSalary  decimal(12,2) = 90000;      -- values CAN be parameters

-- 1) Allowlist the identifier and direction. Never trust the raw text.
IF @SortColumn NOT IN (N'LastName', N'HireDate', N'Salary') THROW 50001, 'Unsupported sort column.', 1;
IF @Direction  NOT IN (N'ASC', N'DESC')                     THROW 50002, 'Unsupported direction.', 1;

-- 2) QUOTENAME the identifier; keep values as real parameters.
DECLARE @sql nvarchar(max) = N'
SELECT EmployeeID, LastName, Salary, HireDate
FROM dbo.Employee
WHERE Salary >= @MinSalary
ORDER BY ' + QUOTENAME(@SortColumn) + N' ' + @Direction + N', EmployeeID
LIMIT 25;';

EXEC sys.sp_executesql @sql, N'@MinSalary decimal(12,2)', @MinSalary = @MinSalary;`,
    note: "Never concatenate user-supplied values into the statement. sp_executesql with parameters lets SQL Server cache plans and keeps data separate from code."
  },
  {
    id: "sargable", category: "Performance & security", level: "Advanced",
    title: "Writing SARGable predicates",
    description: "Keep WHERE clauses index-friendly: do not wrap the column in a function.",
    code: `-- SLOW: the function on the column forces a scan of every row
SELECT EmployeeID FROM dbo.Employee WHERE YEAR(HireDate) = 2023;
SELECT EmployeeID FROM dbo.Employee WHERE LEFT(LastName, 1) = N'H';
SELECT EmployeeID FROM dbo.Employee WHERE Salary * 1.1 > 100000;

-- FAST: compare the bare column to a range or computed constant
SELECT EmployeeID FROM dbo.Employee
WHERE HireDate >= '2023-01-01' AND HireDate < '2024-01-01';

SELECT EmployeeID FROM dbo.Employee WHERE LastName LIKE N'H%';

SELECT EmployeeID FROM dbo.Employee WHERE Salary > 100000 / 1.1;

-- Compare the plans: SET STATISTICS IO ON; then look for Index Seek vs Index Scan.`,
    note: "Use half-open date ranges (>= start AND < next start). A leading wildcard such as LIKE '%son' also prevents an index seek."
  },
];

/** Skill level for the original examples (the new ones carry their own). */
export const baseLevels: Record<string, "Beginner" | "Intermediate" | "Advanced"> = {
  select: "Beginner", insert: "Beginner", update: "Beginner", delete: "Beginner", ddl: "Beginner", paging: "Beginner",
  joins: "Beginner", "join-types": "Intermediate",
  aggregate: "Beginner", strings: "Beginner", dates: "Beginner", "numeric-null": "Beginner", "case-arithmetic": "Beginner", window: "Advanced",
  subquery: "Intermediate", "cte-union": "Intermediate", "recursive-cte": "Advanced",
  transactions: "Intermediate", dcl: "Intermediate", index: "Advanced", security: "Intermediate",
};
