import "server-only";
import { demoRepository } from "./demo-repository";
import { sqlConfigurationState } from "./sqlserver";
import { procedureRepository } from "./procedure-repository";
import { inlineRepository } from "./inline-repository";
import type { DataAccessMode, EmployeeRepository } from "./types";

export function defaultDataAccessMode(): DataAccessMode {
  return process.env.SQL_ACCESS_MODE === "inline" ? "inline" : "procedures";
}

export function isSqlConfigured(): boolean {
  return sqlConfigurationState() === "ready";
}

export function getRepository(mode: DataAccessMode): EmployeeRepository {
  const state = sqlConfigurationState();
  if (state === "missing") return demoRepository;
  if (state === "partial") {
    throw new Error("SQL Server is partly configured. Complete SQL_SERVER, SQL_DATABASE, SQL_USER, and SQL_PASSWORD; refusing to switch to demo data.");
  }
  return mode === "inline" ? inlineRepository : procedureRepository;
}

export type { DataAccessMode, Department, Employee, EmployeeFilters, EmployeeInput, EmployeeStatus } from "./types";
