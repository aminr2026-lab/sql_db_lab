import { recordDemoAuditEvent } from "@/lib/audit/demo-events";
import type { Department, Employee, EmployeeFilters, EmployeeInput, EmployeePage, EmployeeRepository, EmployeeSortKey, EmployeeStatus, PageRequest, SortDirection } from "./types";
import { departments } from "./types";

const existingSeed: Employee[] = [
  { id: 1042, firstName: "Ahmed", lastName: "Khan", email: "amara.chen@example.test", departmentId: 1, department: "Engineering", title: "Staff Engineer", salary: 148000, hireDate: "2021-04-12", status: "Active" },
  { id: 1041, firstName: "Omar", lastName: "Mansour", email: "theo.martin@example.test", departmentId: 2, department: "Design", title: "Product Designer", salary: 112000, hireDate: "2022-02-07", status: "Active" },
  { id: 1040, firstName: "Fatima", lastName: "Shah", email: "priya.shah@example.test", departmentId: 3, department: "People", title: "People Partner", salary: 98000, hireDate: "2023-06-19", status: "On leave" },
  { id: 1039, firstName: "Youssef", lastName: "Williams", email: "noah.williams@example.test", departmentId: 1, department: "Engineering", title: "Frontend Engineer", salary: 126000, hireDate: "2020-11-02", status: "Active" },
  { id: 1038, firstName: "Noor", lastName: "Garcia", email: "sofia.garcia@example.test", departmentId: 5, department: "Sales", title: "Account Executive", salary: 104000, hireDate: "2024-01-08", status: "Active" },
  { id: 1037, firstName: "Khalid", lastName: "Brooks", email: "elliot.brooks@example.test", departmentId: 4, department: "Operations", title: "Operations Analyst", salary: 87500, hireDate: "2022-09-26", status: "Inactive" },
  { id: 1036, firstName: "Layla", lastName: "Hassan", email: "leila.hassan@example.test", departmentId: 1, department: "Engineering", title: "Engineering Manager", salary: 159000, hireDate: "2019-03-11", status: "Active" },
  { id: 1035, firstName: "Mariam", lastName: "Reed", email: "marcus.reed@example.test", departmentId: 2, department: "Design", title: "UX Researcher", salary: 108000, hireDate: "2023-10-16", status: "Active" },
  { id: 1034, firstName: "Amira", lastName: "Costa", email: "ines.costa@example.test", departmentId: 5, department: "Sales", title: "Sales Operations Lead", salary: 121000, hireDate: "2021-08-30", status: "Active" },
  { id: 1033, firstName: "Hassan", lastName: "Park", email: "james.park@example.test", departmentId: 4, department: "Operations", title: "Workplace Coordinator", salary: 79000, hireDate: "2024-05-06", status: "Active" },
  { id: 1032, firstName: "Hana", lastName: "Foster", email: "renee.foster@example.test", departmentId: 3, department: "People", title: "Talent Lead", salary: 117000, hireDate: "2020-07-20", status: "Active" },
  { id: 1031, firstName: "Zayd", lastName: "Kim", email: "gabriel.kim@example.test", departmentId: 1, department: "Engineering", title: "Platform Engineer", salary: 139000, hireDate: "2022-12-05", status: "Active" },
];

const generatedFirstNames = [
  "Muftah", "Ali", "Salem", "Ibrahim", "Fathi", "Abdurrahman", "Nuri", "Tarek",
  "Youssef", "Omar", "Khalifa", "Mabruk", "Suleiman", "Mansour", "Adel", "Hisham",
  "Aisha", "Fatima", "Khadija", "Halima", "Salma", "Naima", "Suad", "Huda",
  "Muna", "Wafa", "Asma", "Zainab", "Raja", "Samira", "Nadia", "Latifa",
  "Ayman", "Walid", "Bashir", "Imad", "Jamal"
];
const generatedLastNames = [
  "Al-Senussi", "Al-Fitouri", "Al-Zawi", "Al-Maghribi", "Al-Tajouri", "Al-Barasi",
  "Al-Obeidi", "Al-Warfali", "Al-Qadiri", "Al-Misrati", "Al-Janzouri", "Al-Ghariani",
  "Al-Zintani", "Al-Suwaidi", "Al-Dursi", "Al-Hashemi", "Al-Sharif", "Al-Mansouri",
  "Al-Mabrouk", "Al-Kikli", "Al-Tarhouni", "Al-Baccoush", "Al-Ghanimi", "Al-Riyashi",
  "Al-Fakhri", "Al-Naji", "Al-Sagheer", "Al-Grew", "Al-Shibani", "Al-Kikhia", "Al-Muntasser"
];
const generatedTitles = ["Software Engineer", "Product Designer", "People Partner", "Operations Analyst", "Account Executive", "Project Manager"];
const generatedStatuses: EmployeeStatus[] = ["Active", "Active", "Active", "On leave", "Inactive"];

const generatedSeed: Employee[] = Array.from({ length: 1020 }, (_, index) => {
  const firstName = generatedFirstNames[index % generatedFirstNames.length];
  const lastName = generatedLastNames[Math.floor(index / generatedFirstNames.length) % generatedLastNames.length];
  const departmentId = (index % departments.length) + 1;
  const hireYear = 2018 + (index % 8);
  const hireMonth = String((index % 12) + 1).padStart(2, "0");
  const hireDay = String((index % 27) + 1).padStart(2, "0");
  return {
    id: index + 1,
    firstName,
    lastName,
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${index + 1}@example.test`,
    departmentId,
    department: departments[departmentId - 1].name,
    title: generatedTitles[index % generatedTitles.length],
    salary: 76000 + ((index * 1379) % 88000),
    hireDate: `${hireYear}-${hireMonth}-${hireDay}`,
    status: generatedStatuses[index % generatedStatuses.length],
  };
});

const seed: Employee[] = [...existingSeed, ...generatedSeed];

export function getDemoSeedDepartments(): Department[] {
  return departments.map((department) => ({ ...department }));
}

export function getDemoSeedEmployees(): Employee[] {
  return seed.map((employee) => ({ ...employee }));
}

declare global {
  // Demo records deliberately live only in this server process; use SQL Server for persistence.
  var __staffSqlDemoEmployees: Employee[] | undefined;
  var __staffSqlDemoNextId: number | undefined;
}

function records(): Employee[] {
  globalThis.__staffSqlDemoEmployees ??= seed.map((employee) => ({ ...employee }));
  globalThis.__staffSqlDemoNextId ??= 1100;
  return globalThis.__staffSqlDemoEmployees;
}

function byId(id: number): Employee | undefined {
  return records().find((employee) => employee.id === id);
}

function withDepartment(employee: EmployeeInput, id: number): Employee {
  return {
    ...employee,
    id,
    department: departments.find((department) => department.id === employee.departmentId)?.name ?? "Unassigned",
  };
}

export const demoRepository: EmployeeRepository = {
  source: "demo",
  async listEmployees(filters: EmployeeFilters, page: PageRequest, sort: { key: EmployeeSortKey; direction: SortDirection } = { key: "name", direction: "asc" }): Promise<EmployeePage> {
    const query = (filters.search ?? "").trim().toLowerCase();
    const filtered = records()
      .filter((employee) => !filters.departmentId || employee.departmentId === filters.departmentId)
      .filter((employee) => !filters.status || filters.status === "All" || employee.status === filters.status)
      .filter((employee) => !query || `${employee.firstName} ${employee.lastName} ${employee.email} ${employee.title}`.toLowerCase().includes(query))
      .sort((left, right) => {
        const leftValue = sort.key === "name" ? `${left.lastName} ${left.firstName}` : sort.key === "department" ? left.department : sort.key === "title" ? left.title : sort.key === "salary" ? left.salary : sort.key === "hireDate" ? left.hireDate : left.status;
        const rightValue = sort.key === "name" ? `${right.lastName} ${right.firstName}` : sort.key === "department" ? right.department : sort.key === "title" ? right.title : sort.key === "salary" ? right.salary : sort.key === "hireDate" ? right.hireDate : right.status;
        const result = typeof leftValue === "number" && typeof rightValue === "number" ? leftValue - rightValue : String(leftValue).localeCompare(String(rightValue));
        return sort.direction === "asc" ? result : -result;
      });
    const total = filtered.length;
    return { employees: filtered.slice((page.page - 1) * page.pageSize, page.page * page.pageSize).map((employee) => ({ ...employee })), page: page.page, pageSize: page.pageSize, total, totalPages: Math.max(1, Math.ceil(total / page.pageSize)) };
  },
  async listDepartments(): Promise<Department[]> {
    return departments.map((department) => ({ ...department }));
  },
  async createEmployee(input, actorEmail) {
    const id = globalThis.__staffSqlDemoNextId ?? 1100;
    globalThis.__staffSqlDemoNextId = id + 1;
    const employee = withDepartment(input, id);
    records().unshift(employee);
    recordDemoAuditEvent({ actorEmail, entityType: "employee", entityId: id, action: "employee.created", accessMode: "demo", changedFields: Object.keys(input), reasonCode: null });
    return { ...employee };
  },
  async updateEmployee(id, input, actorEmail, changedFields) {
    const current = byId(id);
    if (!current) return null;
    const updated = withDepartment(input, id);
    Object.assign(current, updated);
    recordDemoAuditEvent({ actorEmail, entityType: "employee", entityId: id, action: "employee.updated", accessMode: "demo", changedFields, reasonCode: null });
    return { ...current };
  },
  async setEmployeeStatus(id: number, status: EmployeeStatus, actorEmail: string) {
    const employee = byId(id);
    if (!employee) return null;
    employee.status = status;
    recordDemoAuditEvent({ actorEmail, entityType: "employee", entityId: id, action: status === "Inactive" ? "employee.deactivated" : "employee.status_changed", accessMode: "demo", changedFields: ["status"], reasonCode: null });
    return { ...employee };
  },
};
