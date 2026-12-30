import { employeeStatuses } from "./types";
import type { EmployeeInput, EmployeeStatus } from "./types";

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputError";
  }
}

function text(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") throw new InputError(`${label} is required.`);
  const normalized = value.trim();
  if (!normalized || normalized.length > max) throw new InputError(`${label} must be between 1 and ${max} characters.`);
  return normalized;
}

export function parseEmployeeInput(value: unknown): EmployeeInput {
  if (!value || typeof value !== "object") throw new InputError("A JSON employee object is required.");
  const body = value as Record<string, unknown>;
  const firstName = text(body.firstName, "First name", 60);
  const lastName = text(body.lastName, "Last name", 60);
  const email = text(body.email, "Email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError("Enter a valid email address.");
  const title = text(body.title, "Job title", 100);
  const departmentId = Number(body.departmentId);
  if (!Number.isInteger(departmentId) || departmentId < 1 || departmentId > 10000) throw new InputError("Choose a valid department.");
  const salary = Number(body.salary);
  if (!Number.isFinite(salary) || salary < 0 || salary > 10000000) throw new InputError("Salary must be a non-negative amount under 10,000,000.");
  const hireDate = text(body.hireDate, "Hire date", 10);
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(hireDate);
  if (!dateParts) throw new InputError("Hire date must use YYYY-MM-DD.");
  const year = Number(dateParts[1]);
  const month = Number(dateParts[2]);
  const day = Number(dateParts[3]);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysByMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysByMonth[month - 1]) throw new InputError("Hire date must be a real calendar date in YYYY-MM-DD format.");
  const status = body.status;
  if (typeof status !== "string" || !employeeStatuses.includes(status as EmployeeStatus)) throw new InputError("Choose a valid employee status.");
  return { firstName, lastName, email, departmentId, title, salary: Math.round(salary * 100) / 100, hireDate, status: status as EmployeeStatus };
}

export function parseMode(value: string | null): "procedures" | "inline" {
  return value === "inline" ? "inline" : "procedures";
}

export function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new InputError("Employee ID must be a positive integer.");
  return id;
}

export function parseStatus(value: unknown): EmployeeStatus {
  if (typeof value !== "string" || !employeeStatuses.includes(value as EmployeeStatus)) throw new InputError("Choose a valid employee status.");
  return value as EmployeeStatus;
}
