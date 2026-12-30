import "server-only";
import { recordSqlAuditEvent, withSqlTransaction } from "@/lib/audit/sql-transaction";
import { getSqlPool, sql } from "./sqlserver";
import { mapDepartment, mapEmployee } from "./sql-mapper";
import type { Department, Employee, EmployeeFilters, EmployeeInput, EmployeePage, EmployeeRepository, EmployeeSortKey, EmployeeStatus, PageRequest, SortDirection } from "./types";

const employeeSelect = `
  SELECT e.EmployeeID AS id, e.FirstName AS firstName, e.LastName AS lastName,
         e.Email AS email, e.DepartmentID AS departmentId, d.DepartmentName AS department,
         e.JobTitle AS title, e.Salary AS salary, e.HireDate AS hireDate, e.Status AS status
  FROM dbo.Employee AS e
  INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID`;

export const inlineRepository: EmployeeRepository = {
  source: "sqlserver",
  async listEmployees(filters: EmployeeFilters, page: PageRequest, sort: { key: EmployeeSortKey; direction: SortDirection } = { key: "name", direction: "asc" }): Promise<EmployeePage> {
    const request = (await getSqlPool()).request();
    request.input("search", sql.NVarChar(100), filters.search?.trim() || null);
    request.input("departmentId", sql.Int, filters.departmentId || null);
    request.input("status", sql.NVarChar(20), filters.status && filters.status !== "All" ? filters.status : null);
    request.input("offset", sql.Int, (page.page - 1) * page.pageSize);
    request.input("pageSize", sql.Int, page.pageSize);
    const orderBy = { name: "e.LastName, e.FirstName", department: "d.DepartmentName", title: "e.JobTitle", status: "e.Status", salary: "e.Salary", hireDate: "e.HireDate" }[sort.key];
    const direction = sort.direction === "desc" ? "DESC" : "ASC";
    const result = await request.query(`
      ${employeeSelect}
      WHERE (@search IS NULL OR e.FirstName LIKE N'%' + @search + N'%'
          OR e.LastName LIKE N'%' + @search + N'%'
          OR e.Email LIKE N'%' + @search + N'%'
          OR e.JobTitle LIKE N'%' + @search + N'%')
        AND (@departmentId IS NULL OR e.DepartmentID = @departmentId)
        AND (@status IS NULL OR e.Status = @status)
      ORDER BY ${orderBy} ${direction}, e.EmployeeID DESC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
      SELECT COUNT(*) AS total FROM dbo.Employee AS e INNER JOIN dbo.Department AS d ON d.DepartmentID = e.DepartmentID
      WHERE (@search IS NULL OR e.FirstName LIKE N'%' + @search + N'%' OR e.LastName LIKE N'%' + @search + N'%' OR e.Email LIKE N'%' + @search + N'%' OR e.JobTitle LIKE N'%' + @search + N'%')
        AND (@departmentId IS NULL OR e.DepartmentID = @departmentId) AND (@status IS NULL OR e.Status = @status);`);
    const total = Number((result.recordsets as Array<Array<Record<string, unknown>>> | undefined)?.[1]?.[0]?.total ?? 0);
    return { employees: (result.recordset ?? []).map(mapEmployee), page: page.page, pageSize: page.pageSize, total, totalPages: Math.max(1, Math.ceil(total / page.pageSize)) };
  },
  async listDepartments(): Promise<Department[]> {
    const result = await (await getSqlPool()).request().query(`
      SELECT DepartmentID AS id, DepartmentName AS name
      FROM dbo.Department WHERE IsActive = 1 ORDER BY DepartmentName;`);
    return (result.recordset ?? []).map(mapDepartment);
  },
  async createEmployee(input: EmployeeInput, actorEmail: string): Promise<Employee> {
    return withSqlTransaction(async (transaction) => {
      const request = bindEmployee(transaction.request(), input);
      const result = await request.query(`
        DECLARE @created TABLE (EmployeeID int NOT NULL);
        INSERT INTO dbo.Employee (FirstName, LastName, Email, DepartmentID, JobTitle, Salary, HireDate, Status)
        OUTPUT inserted.EmployeeID INTO @created(EmployeeID)
        VALUES (@firstName, @lastName, @email, @departmentId, @title, @salary, @hireDate, @status);
        ${employeeSelect} INNER JOIN @created AS c ON c.EmployeeID = e.EmployeeID;`);
      if (!result.recordset?.[0]) throw new Error("Employee insert returned no employee row.");
      const employee = mapEmployee(result.recordset[0]);
      await recordSqlAuditEvent(transaction, {
        actorEmail, entityType: "employee", entityId: employee.id, action: "employee.created", accessMode: "inline",
        changedFields: Object.keys(input), reasonCode: null,
      }, "inline");
      return employee;
    });
  },
  async updateEmployee(id: number, input: EmployeeInput, actorEmail: string, changedFields: string[]): Promise<Employee | null> {
    return withSqlTransaction(async (transaction) => {
      const request = bindEmployee(transaction.request(), input);
      request.input("employeeId", sql.Int, id);
      const result = await request.query(`
        UPDATE dbo.Employee
        SET FirstName = @firstName, LastName = @lastName, Email = @email,
            DepartmentID = @departmentId, JobTitle = @title, Salary = @salary,
            HireDate = @hireDate, Status = @status, UpdatedAt = SYSUTCDATETIME()
        WHERE EmployeeID = @employeeId;
        IF @@ROWCOUNT = 0 RETURN;
        ${employeeSelect} WHERE e.EmployeeID = @employeeId;`);
      if (!result.recordset?.[0]) return null;
      const employee = mapEmployee(result.recordset[0]);
      await recordSqlAuditEvent(transaction, {
        actorEmail, entityType: "employee", entityId: id, action: "employee.updated", accessMode: "inline",
        changedFields, reasonCode: null,
      }, "inline");
      return employee;
    });
  },
  async setEmployeeStatus(id: number, status: EmployeeStatus, actorEmail: string): Promise<Employee | null> {
    return withSqlTransaction(async (transaction) => {
      const request = transaction.request();
      request.input("employeeId", sql.Int, id);
      request.input("status", sql.NVarChar(20), status);
      const result = await request.query(`
        UPDATE dbo.Employee SET Status = @status, UpdatedAt = SYSUTCDATETIME()
        WHERE EmployeeID = @employeeId;
        IF @@ROWCOUNT = 0 RETURN;
        ${employeeSelect} WHERE e.EmployeeID = @employeeId;`);
      if (!result.recordset?.[0]) return null;
      const employee = mapEmployee(result.recordset[0]);
      await recordSqlAuditEvent(transaction, {
        actorEmail, entityType: "employee", entityId: id,
        action: status === "Inactive" ? "employee.deactivated" : "employee.status_changed",
        accessMode: "inline", changedFields: ["status"], reasonCode: null,
      }, "inline");
      return employee;
    });
  },
};

function bindEmployee(request: sql.Request, input: EmployeeInput): sql.Request {
  return request
    .input("firstName", sql.NVarChar(60), input.firstName)
    .input("lastName", sql.NVarChar(60), input.lastName)
    .input("email", sql.NVarChar(254), input.email)
    .input("departmentId", sql.Int, input.departmentId)
    .input("title", sql.NVarChar(100), input.title)
    .input("salary", sql.Decimal(12, 2), input.salary)
    .input("hireDate", sql.Date, new Date(`${input.hireDate}T00:00:00.000Z`))
    .input("status", sql.NVarChar(20), input.status);
}
