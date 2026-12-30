import "server-only";
import { recordSqlAuditEvent, withSqlTransaction } from "@/lib/audit/sql-transaction";
import { getSqlPool, sql } from "./sqlserver";
import { mapDepartment, mapEmployee } from "./sql-mapper";
import type { Department, Employee, EmployeeFilters, EmployeeInput, EmployeePage, EmployeeRepository, EmployeeSortKey, EmployeeStatus, PageRequest, SortDirection } from "./types";

export const procedureRepository: EmployeeRepository = {
  source: "sqlserver",
  async listEmployees(filters: EmployeeFilters, page: PageRequest, sort: { key: EmployeeSortKey; direction: SortDirection } = { key: "name", direction: "asc" }): Promise<EmployeePage> {
    const request = (await getSqlPool()).request();
    request.input("SearchTerm", sql.NVarChar(100), filters.search?.trim() || null);
    request.input("DepartmentID", sql.Int, filters.departmentId || null);
    request.input("Status", sql.NVarChar(20), filters.status && filters.status !== "All" ? filters.status : null);
    request.input("PageNumber", sql.Int, page.page);
    request.input("PageSize", sql.Int, page.pageSize);
    const result = await request.execute("dbo.Employee_List");
    const countRequest = (await getSqlPool()).request();
    countRequest.input("search", sql.NVarChar(100), filters.search?.trim() || null);
    countRequest.input("departmentId", sql.Int, filters.departmentId || null);
    countRequest.input("status", sql.NVarChar(20), filters.status && filters.status !== "All" ? filters.status : null);
    const countResult = await countRequest.query(`SELECT COUNT(*) AS total FROM dbo.Employee AS e WHERE (@search IS NULL OR e.FirstName LIKE N'%' + @search + N'%' OR e.LastName LIKE N'%' + @search + N'%' OR e.Email LIKE N'%' + @search + N'%' OR e.JobTitle LIKE N'%' + @search + N'%') AND (@departmentId IS NULL OR e.DepartmentID = @departmentId) AND (@status IS NULL OR e.Status = @status);`);
    const total = Number(countResult.recordset?.[0]?.total ?? 0);
    return { employees: (result.recordset ?? []).map(mapEmployee), page: page.page, pageSize: page.pageSize, total, totalPages: Math.max(1, Math.ceil(total / page.pageSize)) };
  },
  async listDepartments(): Promise<Department[]> {
    const result = await (await getSqlPool()).request().execute("dbo.Department_List");
    return (result.recordset ?? []).map(mapDepartment);
  },
  async createEmployee(input: EmployeeInput, actorEmail: string): Promise<Employee> {
    return withSqlTransaction(async (transaction) => {
      const request = transaction.request();
      bindEmployee(request, input);
      const result = await request.execute("dbo.Employee_Create");
      if (!result.recordset?.[0]) throw new Error("Employee_Create returned no employee row.");
      const employee = mapEmployee(result.recordset[0]);
      await recordSqlAuditEvent(transaction, {
        actorEmail, entityType: "employee", entityId: employee.id, action: "employee.created", accessMode: "procedures",
        changedFields: Object.keys(input), reasonCode: null,
      }, "procedures");
      return employee;
    });
  },
  async updateEmployee(id: number, input: EmployeeInput, actorEmail: string, changedFields: string[]): Promise<Employee | null> {
    return withSqlTransaction(async (transaction) => {
      const request = transaction.request();
      request.input("EmployeeID", sql.Int, id);
      bindEmployee(request, input);
      const result = await request.execute("dbo.Employee_Update");
      if (!result.recordset?.[0]) return null;
      const employee = mapEmployee(result.recordset[0]);
      await recordSqlAuditEvent(transaction, {
        actorEmail, entityType: "employee", entityId: id, action: "employee.updated", accessMode: "procedures",
        changedFields, reasonCode: null,
      }, "procedures");
      return employee;
    });
  },
  async setEmployeeStatus(id: number, status: EmployeeStatus, actorEmail: string): Promise<Employee | null> {
    return withSqlTransaction(async (transaction) => {
      const request = transaction.request();
      request.input("EmployeeID", sql.Int, id);
      request.input("Status", sql.NVarChar(20), status);
      const result = await request.execute("dbo.Employee_SetStatus");
      if (!result.recordset?.[0]) return null;
      const employee = mapEmployee(result.recordset[0]);
      await recordSqlAuditEvent(transaction, {
        actorEmail, entityType: "employee", entityId: id,
        action: status === "Inactive" ? "employee.deactivated" : "employee.status_changed",
        accessMode: "procedures", changedFields: ["status"], reasonCode: null,
      }, "procedures");
      return employee;
    });
  },
};

function bindEmployee(request: sql.Request, input: EmployeeInput): void {
  request.input("FirstName", sql.NVarChar(60), input.firstName);
  request.input("LastName", sql.NVarChar(60), input.lastName);
  request.input("Email", sql.NVarChar(254), input.email);
  request.input("DepartmentID", sql.Int, input.departmentId);
  request.input("JobTitle", sql.NVarChar(100), input.title);
  request.input("Salary", sql.Decimal(12, 2), input.salary);
  request.input("HireDate", sql.Date, new Date(`${input.hireDate}T00:00:00.000Z`));
  request.input("Status", sql.NVarChar(20), input.status);
}
