import type { SqlLevel } from "./index";

export type SqlExercise = {
  id: string;
  level: SqlLevel;
  topic: string;
  title: string;
  prompt: string;
  hint: string;
  solution: string;
  /** What a correct result looks like, so learners can self-check without a reference database. */
  expected: string;
  /** True when the exercise needs sql/practice/practice-schema.sql. */
  needsPractice?: boolean;
};

/**
 * Practice exercises. The solutions are written for SQL Server and the StaffSQL schema; they
 * have not been executed against a live server by the project authors, so compare your own
 * result with the "expected" description rather than trusting a single query blindly.
 */
export const sqlExercises: SqlExercise[] = [
  { id: "ex-01", level: "Beginner", topic: "SELECT / WHERE", title: "Active engineers",
    prompt: "List the first name, last name and job title of every ACTIVE employee in department 1, ordered by last name.",
    hint: "Filter on Status and DepartmentID, then ORDER BY LastName.",
    solution: `SELECT FirstName, LastName, JobTitle
FROM dbo.Employee
WHERE DepartmentID = 1
  AND Status = N'Active'
ORDER BY LastName, FirstName;`,
    expected: "Three columns, only Status = 'Active' rows, alphabetical by last name." },
  { id: "ex-02", level: "Beginner", topic: "LIMIT / ORDER BY", title: "Five highest salaries",
    prompt: "Return the five best-paid employees (name and salary), highest first.",
    hint: "LIMIT 5 needs an ORDER BY to be meaningful. Add EmployeeID as a tie-breaker.",
    solution: `SELECT FirstName, LastName, Salary
FROM dbo.Employee
ORDER BY Salary DESC, EmployeeID
LIMIT 5;`,
    expected: "Exactly 5 rows with salaries in descending order." },
  { id: "ex-03", level: "Beginner", topic: "LIKE / NULL", title: "Email domain search",
    prompt: "Find employees whose email ends with '@example.test' and whose last name starts with 'H'.",
    hint: "Use LIKE with % for the unknown part; combine both conditions with AND.",
    solution: `SELECT EmployeeID, FirstName, LastName, Email
FROM dbo.Employee
WHERE Email LIKE N'%@example.test'
  AND LastName LIKE N'H%'
ORDER BY LastName, FirstName;`,
    expected: "Only rows whose last name begins with H; all emails end with @example.test." },
  { id: "ex-04", level: "Beginner", topic: "Aggregates", title: "Headcount and payroll",
    prompt: "How many employees are there in total, and what are the average, minimum and maximum salary?",
    hint: "COUNT(*), AVG, MIN and MAX in one SELECT with no GROUP BY.",
    solution: `SELECT COUNT(*)    AS Headcount,
       AVG(Salary) AS AvgSalary,
       MIN(Salary) AS MinSalary,
       MAX(Salary) AS MaxSalary
FROM dbo.Employee;`,
    expected: "A single row with four columns." },
  { id: "ex-05", level: "Beginner", topic: "GROUP BY", title: "Employees per status",
    prompt: "Count the employees in each Status value, largest group first.",
    hint: "GROUP BY Status, then ORDER BY the count DESC.",
    solution: `SELECT Status, COUNT(*) AS Employees
FROM dbo.Employee
GROUP BY Status
ORDER BY Employees DESC;`,
    expected: "One row per status (Active, On leave, Inactive), counts summing to the total headcount." },
  { id: "ex-06", level: "Beginner", topic: "Dates", title: "Hired in 2023",
    prompt: "List employees hired during calendar year 2023 using an index-friendly date range.",
    hint: "Use >= '2023-01-01' AND < '2024-01-01' instead of YEAR(HireDate) = 2023.",
    solution: `SELECT EmployeeID, FirstName, LastName, HireDate
FROM dbo.Employee
WHERE HireDate >= '2023-01-01'
  AND HireDate <  '2024-01-01'
ORDER BY HireDate;`,
    expected: "Every HireDate falls inside 2023." },
  { id: "ex-07", level: "Beginner", topic: "INNER JOIN", title: "Employees with department names",
    prompt: "Show each employee's full name next to the NAME of their department (not the ID).",
    hint: "Join dbo.Employee to dbo.Department on DepartmentID.",
    solution: `SELECT e.FirstName + N' ' + e.LastName AS FullName,
       d.DepartmentName
FROM dbo.Employee AS e
INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
ORDER BY d.DepartmentName, e.LastName;`,
    expected: "One row per employee; DepartmentName text instead of an ID." },
  { id: "ex-08", level: "Beginner", topic: "INSERT / UPDATE (safe)", title: "Preview before you change",
    prompt: "Write a SELECT that previews which rows an UPDATE giving all 'On leave' employees in department 2 a 3% raise would touch, then write the UPDATE inside a transaction you roll back.",
    hint: "Same WHERE for both statements. Finish with ROLLBACK TRANSACTION while practising.",
    solution: `-- 1) Preview
SELECT EmployeeID, Salary, Salary * 1.03 AS NewSalary
FROM dbo.Employee
WHERE DepartmentID = 2 AND Status = N'On leave';

-- 2) Change it, but undo it
BEGIN TRANSACTION;
UPDATE dbo.Employee
SET Salary = ROUND(Salary * 1.03, 2),
    UpdatedAt = SYSUTCDATETIME()
WHERE DepartmentID = 2 AND Status = N'On leave';
SELECT @@ROWCOUNT AS RowsChanged;
ROLLBACK TRANSACTION;`,
    expected: "RowsChanged equals the number of rows in the preview; afterwards salaries are unchanged." },

  { id: "ex-09", level: "Intermediate", topic: "GROUP BY / HAVING", title: "Departments over 100k average",
    prompt: "List departments (by name) whose AVERAGE ACTIVE salary is above 100,000, with their active headcount.",
    hint: "Filter rows with WHERE (Status), filter groups with HAVING.",
    solution: `SELECT d.DepartmentName,
       COUNT(*)      AS ActiveHeadcount,
       AVG(e.Salary) AS AvgSalary
FROM dbo.Employee AS e
INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
WHERE e.Status = N'Active'
GROUP BY d.DepartmentName
HAVING AVG(e.Salary) > 100000
ORDER BY AvgSalary DESC;`,
    expected: "Only departments whose AvgSalary exceeds 100000." },
  { id: "ex-10", level: "Intermediate", topic: "LEFT JOIN", title: "Departments with no employees",
    prompt: "Find departments that currently have no employees at all.",
    hint: "LEFT JOIN from Department to Employee and keep rows where the Employee side is NULL.",
    solution: `SELECT d.DepartmentID, d.DepartmentName
FROM dbo.Department AS d
LEFT JOIN dbo.Employee AS e ON e.DepartmentID = d.DepartmentID
WHERE e.EmployeeID IS NULL;`,
    expected: "Possibly zero rows with the default data; add a department to test it." },
  { id: "ex-11", level: "Intermediate", topic: "Subquery", title: "Above-average earners",
    prompt: "Show employees paid more than the company-wide average salary.",
    hint: "Put (SELECT AVG(Salary) FROM dbo.Employee) in the WHERE clause.",
    solution: `SELECT EmployeeID, FirstName, LastName, Salary
FROM dbo.Employee
WHERE Salary > (SELECT AVG(Salary) FROM dbo.Employee)
ORDER BY Salary DESC;`,
    expected: "Every Salary is greater than the average you get from SELECT AVG(Salary)." },
  { id: "ex-12", level: "Intermediate", topic: "CASE", title: "Salary bands",
    prompt: "Label each employee 'Band A' (>= 140000), 'Band B' (100000-139999) or 'Band C' (below 100000) and count how many are in each band.",
    hint: "Compute the band in a CASE expression, then GROUP BY it (use a subquery or CROSS APPLY to avoid repeating the CASE).",
    solution: `SELECT b.Band, COUNT(*) AS Employees
FROM dbo.Employee AS e
CROSS APPLY (SELECT CASE WHEN e.Salary >= 140000 THEN N'Band A'
                         WHEN e.Salary >= 100000 THEN N'Band B'
                         ELSE N'Band C' END AS Band) AS b
GROUP BY b.Band
ORDER BY b.Band;`,
    expected: "Up to three rows; counts add up to total headcount." },
  { id: "ex-13", level: "Intermediate", topic: "Strings / Dates", title: "Tenure report",
    prompt: "Produce 'Last, First' and the whole years of service for each active employee, longest-serving first.",
    hint: "DATEDIFF(YEAR, ...) counts calendar boundaries; subtract 1 when the anniversary has not yet occurred this year, or use practice.fn_TenureYears.",
    solution: `SELECT e.LastName + N', ' + e.FirstName AS EmployeeName,
       DATEDIFF(YEAR, e.HireDate, SYSUTCDATETIME())
         - CASE WHEN DATEADD(YEAR, DATEDIFF(YEAR, e.HireDate, SYSUTCDATETIME()), e.HireDate) > CAST(SYSUTCDATETIME() AS date) THEN 1 ELSE 0 END AS TenureYears
FROM dbo.Employee AS e
WHERE e.Status = N'Active'
ORDER BY e.HireDate;`,
    expected: "Names in 'Last, First' format, TenureYears decreasing down the list." },
  { id: "ex-14", level: "Intermediate", topic: "Many-to-many", title: "Who works on what",
    prompt: "List every project with the names of the employees assigned and their role, ordered by project then allocation.",
    hint: "Join practice.EmployeeProject to both dbo.Employee and practice.Project.",
    solution: `SELECT p.ProjectName,
       e.FirstName + N' ' + e.LastName AS Employee,
       ep.ProjectRole,
       ep.AllocationPercent
FROM practice.EmployeeProject AS ep
INNER JOIN dbo.Employee     AS e ON e.EmployeeID = ep.EmployeeID
INNER JOIN practice.Project AS p ON p.ProjectID  = ep.ProjectID
ORDER BY p.ProjectName, ep.AllocationPercent DESC;`,
    expected: "One row per assignment; the same employee can appear under several projects.", needsPractice: true },
  { id: "ex-15", level: "Intermediate", topic: "Aggregates + joins", title: "Project staffing cost",
    prompt: "For each project show headcount and the total ANNUAL salary cost weighted by allocation (Salary x AllocationPercent / 100).",
    hint: "SUM(e.Salary * ep.AllocationPercent / 100.0) grouped by project.",
    solution: `SELECT p.ProjectName,
       COUNT(*) AS Staff,
       CAST(SUM(e.Salary * ep.AllocationPercent / 100.0) AS decimal(14,2)) AS WeightedSalaryCost
FROM practice.EmployeeProject AS ep
INNER JOIN dbo.Employee     AS e ON e.EmployeeID = ep.EmployeeID
INNER JOIN practice.Project AS p ON p.ProjectID  = ep.ProjectID
GROUP BY p.ProjectName
ORDER BY WeightedSalaryCost DESC;`,
    expected: "One row per staffed project; largest cost first.", needsPractice: true },
  { id: "ex-16", level: "Intermediate", topic: "Anti-join", title: "Unassigned employees",
    prompt: "Find active employees who are not assigned to any project.",
    hint: "NOT EXISTS against practice.EmployeeProject (safer than NOT IN when NULLs are possible).",
    solution: `SELECT e.EmployeeID, e.FirstName, e.LastName
FROM dbo.Employee AS e
WHERE e.Status = N'Active'
  AND NOT EXISTS (SELECT 1 FROM practice.EmployeeProject AS ep WHERE ep.EmployeeID = e.EmployeeID)
ORDER BY e.LastName;`,
    expected: "Active employees that never appear in the assignment table.", needsPractice: true },
  { id: "ex-17", level: "Intermediate", topic: "Views", title: "Query through a view",
    prompt: "Using practice.vw_ActiveEmployeeDirectory, list the directory entries for the Design department. Then explain why salary is not available through the view.",
    hint: "The view is a saved query; look at which columns it selects.",
    solution: `SELECT FullName, Email, JobTitle
FROM practice.vw_ActiveEmployeeDirectory
WHERE DepartmentName = N'Design'
ORDER BY FullName;

-- Salary is not in the view's SELECT list, so any user granted only the view cannot read it.`,
    expected: "Design department active staff only; no Salary column exists.", needsPractice: true },

  { id: "ex-18", level: "Advanced", topic: "Window functions", title: "Rank salaries within department",
    prompt: "For each department, rank employees by salary (highest = 1) and show only the top 2 per department.",
    hint: "ROW_NUMBER() or DENSE_RANK() OVER (PARTITION BY DepartmentID ORDER BY Salary DESC) in a CTE, then filter on the rank.",
    solution: `WITH ranked AS
(
    SELECT e.DepartmentID, e.FirstName, e.LastName, e.Salary,
           DENSE_RANK() OVER (PARTITION BY e.DepartmentID ORDER BY e.Salary DESC) AS SalaryRank
    FROM dbo.Employee AS e
)
SELECT d.DepartmentName, r.FirstName, r.LastName, r.Salary, r.SalaryRank
FROM ranked AS r
INNER JOIN dbo.Department AS d ON d.DepartmentID = r.DepartmentID
WHERE r.SalaryRank <= 2
ORDER BY d.DepartmentName, r.SalaryRank;`,
    expected: "At most two rank levels per department (more rows if salaries tie)." },
  { id: "ex-19", level: "Advanced", topic: "Window functions", title: "Running payroll total",
    prompt: "Show each employee's salary and a running total of salary in hire-date order (ties broken by EmployeeID).",
    hint: "SUM(Salary) OVER (ORDER BY HireDate, EmployeeID ROWS UNBOUNDED PRECEDING).",
    solution: `SELECT EmployeeID, HireDate, Salary,
       SUM(Salary) OVER (ORDER BY HireDate, EmployeeID ROWS UNBOUNDED PRECEDING) AS RunningPayroll
FROM dbo.Employee
ORDER BY HireDate, EmployeeID;`,
    expected: "RunningPayroll grows on every row; the last row equals total payroll." },
  { id: "ex-20", level: "Advanced", topic: "Recursive CTE", title: "Counting calendar months",
    prompt: "Generate one row for each of the last 12 months (first day of month) using a recursive CTE, and LEFT JOIN the number of hires in each month.",
    hint: "Anchor on the first day of the month 11 months ago; recurse with DATEADD(MONTH, 1, ...) until the current month.",
    solution: `WITH months AS
(
    SELECT DATEFROMPARTS(YEAR(DATEADD(MONTH, -11, SYSUTCDATETIME())), MONTH(DATEADD(MONTH, -11, SYSUTCDATETIME())), 1) AS MonthStart
    UNION ALL
    SELECT DATEADD(MONTH, 1, MonthStart) FROM months WHERE MonthStart < DATEFROMPARTS(YEAR(SYSUTCDATETIME()), MONTH(SYSUTCDATETIME()), 1)
)
SELECT m.MonthStart, COUNT(e.EmployeeID) AS Hires
FROM months AS m
LEFT JOIN dbo.Employee AS e
       ON e.HireDate >= m.MonthStart AND e.HireDate < DATEADD(MONTH, 1, m.MonthStart)
GROUP BY m.MonthStart
ORDER BY m.MonthStart
OPTION (MAXRECURSION 24);`,
    expected: "Exactly 12 rows, including months with 0 hires." },
  { id: "ex-21", level: "Advanced", topic: "Over-allocation", title: "Over-allocated people",
    prompt: "Find employees whose total project allocation exceeds 100%, with the total and the number of projects.",
    hint: "GROUP BY employee, HAVING SUM(AllocationPercent) > 100.",
    solution: `SELECT e.EmployeeID, e.FirstName, e.LastName,
       COUNT(*) AS Projects,
       SUM(ep.AllocationPercent) AS TotalAllocation
FROM practice.EmployeeProject AS ep
INNER JOIN dbo.Employee AS e ON e.EmployeeID = ep.EmployeeID
GROUP BY e.EmployeeID, e.FirstName, e.LastName
HAVING SUM(ep.AllocationPercent) > 100
ORDER BY TotalAllocation DESC;`,
    expected: "Only people with TotalAllocation > 100.", needsPractice: true },
  { id: "ex-22", level: "Advanced", topic: "LAG / history", title: "Salary change per review",
    prompt: "From practice.SalaryHistory, show each salary change with the previous salary and the percentage increase.",
    hint: "LAG(Salary) OVER (PARTITION BY EmployeeID ORDER BY EffectiveFrom); guard divide-by-zero with NULLIF.",
    solution: `SELECT h.EmployeeID, h.EffectiveFrom, h.Reason, h.Salary,
       LAG(h.Salary) OVER (PARTITION BY h.EmployeeID ORDER BY h.EffectiveFrom) AS PreviousSalary,
       CAST(100.0 * (h.Salary - LAG(h.Salary) OVER (PARTITION BY h.EmployeeID ORDER BY h.EffectiveFrom))
            / NULLIF(LAG(h.Salary) OVER (PARTITION BY h.EmployeeID ORDER BY h.EffectiveFrom), 0) AS decimal(6,2)) AS PercentChange
FROM practice.SalaryHistory AS h
ORDER BY h.EmployeeID, h.EffectiveFrom;`,
    expected: "First row per employee has NULL PreviousSalary; later rows show a percentage.", needsPractice: true },
  { id: "ex-23", level: "Advanced", topic: "Transactions / error handling", title: "All-or-nothing transfer",
    prompt: "Move 10 allocation points from one project to another for one employee so that either BOTH updates succeed or neither does, using TRY/CATCH.",
    hint: "BEGIN TRY ... COMMIT; BEGIN CATCH ... IF @@TRANCOUNT > 0 ROLLBACK; THROW; END CATCH. SET XACT_ABORT ON helps.",
    solution: `SET XACT_ABORT ON;
DECLARE @EmployeeID int = 1031, @FromProject int = 1, @ToProject int = 2;

BEGIN TRY
    BEGIN TRANSACTION;

    UPDATE practice.EmployeeProject SET AllocationPercent = AllocationPercent - 10
    WHERE EmployeeID = @EmployeeID AND ProjectID = @FromProject AND AllocationPercent > 10;
    IF @@ROWCOUNT <> 1 THROW 50010, 'Source assignment not found or too small.', 1;

    UPDATE practice.EmployeeProject SET AllocationPercent = AllocationPercent + 10
    WHERE EmployeeID = @EmployeeID AND ProjectID = @ToProject AND AllocationPercent <= 90;
    IF @@ROWCOUNT <> 1 THROW 50011, 'Target assignment not found or would exceed 100.', 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;`,
    expected: "Either both rows change by 10 points, or an error is raised and nothing changes.", needsPractice: true },
  { id: "ex-24", level: "Advanced", topic: "Trigger", title: "Prove the trigger works",
    prompt: "Raise the budget of every Engineering project by 5%, then show the log rows the trigger wrote. Explain why exactly one trigger execution handled several rows.",
    hint: "Update practice.Project, then SELECT from practice.ProjectBudgetLog. Triggers fire once per statement.",
    solution: `BEGIN TRANSACTION;

UPDATE p
SET Budget = ROUND(p.Budget * 1.05, 2)
FROM practice.Project AS p
INNER JOIN dbo.Department AS d ON d.DepartmentID = p.DepartmentID
WHERE d.DepartmentName = N'Engineering';

SELECT LogID, ProjectID, OldBudget, NewBudget, ChangedAt
FROM practice.ProjectBudgetLog
ORDER BY LogID DESC;

ROLLBACK TRANSACTION;
-- One UPDATE statement = one trigger execution; 'inserted' and 'deleted' held all affected rows.`,
    expected: "One log row per Engineering project, with NewBudget = OldBudget x 1.05.", needsPractice: true },
];
