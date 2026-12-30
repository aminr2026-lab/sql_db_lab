import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { getRepository } from "@/lib/db";
import { InputError, parseEmployeeInput, parseMode } from "@/lib/db/validation";
import { employeeSortKeys, employeeStatuses } from "@/lib/db/types";
import type { EmployeeFilters, EmployeeSortKey, EmployeeStatus, SortDirection } from "@/lib/db/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const mode = parseMode(params.get("mode"));
    const page = parsePageParam(params.get("page"), 1, 100000, "Page");
    const pageSize = parsePageParam(params.get("pageSize"), 8, 200, "Page size");
    const search = params.get("search") ?? "";
    if (search.length > 100) throw new InputError("Search must be 100 characters or fewer.");
    const rawDepartmentId = params.get("departmentId");
    let departmentId: number | undefined;
    if (rawDepartmentId !== null) {
      if (!/^\d+$/.test(rawDepartmentId)) throw new InputError("Department ID must be a positive integer.");
      departmentId = Number(rawDepartmentId);
      if (!Number.isSafeInteger(departmentId) || departmentId < 1 || departmentId > 10000) throw new InputError("Department ID must be a positive integer.");
    }
    const rawStatus = params.get("status") ?? "All";
    if (rawStatus !== "All" && !employeeStatuses.includes(rawStatus as EmployeeStatus)) throw new InputError("Choose a valid employee status.");
    const filters: EmployeeFilters = { search, departmentId, status: rawStatus as EmployeeStatus | "All" };
    const sortKey = (params.get("sort") ?? "name") as EmployeeSortKey;
    if (!employeeSortKeys.includes(sortKey)) throw new InputError("Choose a valid employee sort field.");
    const direction: SortDirection = params.get("direction") === "desc" ? "desc" : "asc";
    const repository = getRepository(mode);
    const [result, departments] = await Promise.all([repository.listEmployees(filters, { page, pageSize }, { key: sortKey, direction }), repository.listDepartments()]);
    return NextResponse.json({ ...result, departments, source: repository.source, mode }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[employees:list] SQL Server request failed", error);
    return NextResponse.json({ error: "Employee data could not be loaded. Check the SQL Server setup and server logs." }, { status: 503 });
  }
}

function parsePageParam(raw: string | null, fallback: number, max: number, label: string): number {
  if (raw === null) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < 1 || value > max) throw new InputError(`${label} must be between 1 and ${max}.`);
  return value;
}

export async function POST(request: NextRequest) {
  const mode = parseMode(request.nextUrl.searchParams.get("mode"));
  try {
    const input = parseEmployeeInput(await request.json());
    const repository = getRepository(mode);
    const actor = await getCurrentSessionUser();
    const employee = await repository.createEmployee(input, actor?.email ?? "Demo visitor");
    return NextResponse.json({ employee, source: repository.source, mode }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[employees:create] SQL Server request failed", error);
    return NextResponse.json({ error: "Employee could not be created. Check for a duplicate email or review the server logs." }, { status: 503 });
  }
}
