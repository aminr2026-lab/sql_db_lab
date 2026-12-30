import type { Department, Employee, EmployeeStatus } from "./types";

type DbRow = Record<string, unknown>;
const read = (row: DbRow, ...names: string[]) => names.map((name) => row[name]).find((value) => value !== undefined);
const numberValue = (value: unknown) => Number(value ?? 0);
const stringValue = (value: unknown) => String(value ?? "");

export function mapEmployee(row: DbRow): Employee {
  const rawDate = read(row, "hireDate", "HireDate");
  const hireDate = rawDate instanceof Date ? rawDate.toISOString().slice(0, 10) : stringValue(rawDate).slice(0, 10);
  return {
    id: numberValue(read(row, "id", "EmployeeID")),
    firstName: stringValue(read(row, "firstName", "FirstName")),
    lastName: stringValue(read(row, "lastName", "LastName")),
    email: stringValue(read(row, "email", "Email")),
    departmentId: numberValue(read(row, "departmentId", "DepartmentID")),
    department: stringValue(read(row, "department", "DepartmentName")),
    title: stringValue(read(row, "title", "JobTitle")),
    salary: numberValue(read(row, "salary", "Salary")),
    hireDate,
    status: stringValue(read(row, "status", "Status")) as EmployeeStatus,
  };
}

export function mapDepartment(row: DbRow): Department {
  return {
    id: numberValue(read(row, "id", "DepartmentID")),
    name: stringValue(read(row, "name", "DepartmentName")),
  };
}
