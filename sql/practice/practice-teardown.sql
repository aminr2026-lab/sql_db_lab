/*
  Removes the optional StaffSQL practice add-on. Does not touch dbo.* objects.
  Run only in the same non-production training database.
*/
SET NOCOUNT ON;
GO
DROP TRIGGER IF EXISTS practice.tr_Project_BudgetChange;
DROP FUNCTION IF EXISTS practice.fn_ProjectStaffing;
DROP FUNCTION IF EXISTS practice.fn_TenureYears;
DROP VIEW IF EXISTS practice.vw_ActiveEmployeeDirectory;
DROP TABLE IF EXISTS practice.ProjectBudgetLog;
DROP TABLE IF EXISTS practice.SalaryHistory;
DROP TABLE IF EXISTS practice.EmployeeProject;
DROP TABLE IF EXISTS practice.Project;
GO
IF SCHEMA_ID(N'practice') IS NOT NULL EXEC (N'DROP SCHEMA practice;');
GO
