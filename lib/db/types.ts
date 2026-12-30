export type EmployeeStatus = "Active" | "On leave" | "Inactive";
export type DataAccessMode = "procedures" | "inline";

export type Department = { id: number; name: string };

export type Employee = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  departmentId: number;
  department: string;
  title: string;
  salary: number;
  hireDate: string;
  status: EmployeeStatus;
};

export type EmployeeInput = {
  firstName: string;
  lastName: string;
  email: string;
  departmentId: number;
  title: string;
  salary: number;
  hireDate: string;
  status: EmployeeStatus;
};

export type EmployeeFilters = {
  search?: string;
  departmentId?: number;
  status?: EmployeeStatus | "All";
};

export type EmployeeSortKey = "name" | "department" | "title" | "status" | "salary" | "hireDate";
export type SortDirection = "asc" | "desc";
export type PageRequest = { page: number; pageSize: number };
export type PageMeta = { page: number; pageSize: number; total: number; totalPages: number };
export type EmployeePage = PageMeta & { employees: Employee[] };

export interface EmployeeRepository {
  readonly source: "demo" | "sqlserver";
  listEmployees(filters: EmployeeFilters, page: PageRequest, sort?: { key: EmployeeSortKey; direction: SortDirection }): Promise<EmployeePage>;
  listDepartments(): Promise<Department[]>;
  createEmployee(input: EmployeeInput, actorEmail: string): Promise<Employee>;
  updateEmployee(id: number, input: EmployeeInput, actorEmail: string, changedFields: string[]): Promise<Employee | null>;
  setEmployeeStatus(id: number, status: EmployeeStatus, actorEmail: string): Promise<Employee | null>;
}

export const departments: Department[] = [
  { id: 1, name: "Engineering" },
  { id: 2, name: "Design" },
  { id: 3, name: "People" },
  { id: 4, name: "Operations" },
  { id: 5, name: "Sales" },
];

export const employeeStatuses: EmployeeStatus[] = ["Active", "On leave", "Inactive"];
export const employeeSortKeys: EmployeeSortKey[] = ["name", "department", "title", "status", "salary", "hireDate"];
