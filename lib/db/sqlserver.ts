import "server-only";
import sql from "mssql";
import { sqlStudioState } from "./sql-studio";

export const sqlRequiredEnvironmentKeys = ["SQL_SERVER", "SQL_DATABASE", "SQL_USER", "SQL_PASSWORD"] as const;

export function missingSqlEnvironmentKeys(): string[] {
  return sqlRequiredEnvironmentKeys.filter((key) => !process.env[key]?.trim());
}

export function sqlConfigurationState(): "missing" | "partial" | "ready" {
  const missing = missingSqlEnvironmentKeys().length;
  return missing === sqlRequiredEnvironmentKeys.length ? "missing" : missing > 0 ? "partial" : "ready";
}

function connectionConfig(): sql.config {
  if (sqlConfigurationState() !== "ready") {
    throw new Error("SQL Server configuration is incomplete. Check the server-side environment variables.");
  }
  const port = Number(process.env.SQL_PORT ?? "1433");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SQL_PORT must be a valid TCP port.");
  }
  return {
    server: process.env.SQL_SERVER!,
    port,
    database: process.env.SQL_DATABASE!,
    user: process.env.SQL_USER!,
    password: process.env.SQL_PASSWORD!,
    connectionTimeout: 10000,
    requestTimeout: 15000,
    pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
    options: {
      encrypt: true,
      trustServerCertificate: false,
      enableArithAbort: true,
    },
  };
}

declare global {
  // A shared connection pool avoids creating a new TCP pool for every request in Next.js dev.
  var __staffSqlConnectionPool: Promise<sql.ConnectionPool> | undefined;
  var __staffSqlAutoSeedPromise: Promise<void> | undefined;
  var __staffSqlAutoSeedRetryAt: number | undefined;
}

function scheduleAutomaticSeedSync(): void {
  if (sqlStudioState().state !== "ready" || globalThis.__staffSqlAutoSeedPromise || (globalThis.__staffSqlAutoSeedRetryAt ?? 0) > Date.now()) return;
  globalThis.__staffSqlAutoSeedPromise = import("./seed-sync")
    .then(({ syncDemoSeed }) => syncDemoSeed())
    .then(() => { globalThis.__staffSqlAutoSeedRetryAt = undefined; })
    .catch(() => {
      globalThis.__staffSqlAutoSeedPromise = undefined;
      globalThis.__staffSqlAutoSeedRetryAt = Date.now() + 60_000;
      console.warn("[sqlserver] automatic StaffSQL seed synchronization did not complete; check SQL Studio settings and database setup.");
    });
}

export async function getSqlPool(): Promise<sql.ConnectionPool> {
  globalThis.__staffSqlConnectionPool ??= new sql.ConnectionPool(connectionConfig())
    .connect()
    .catch((error: unknown) => {
      globalThis.__staffSqlConnectionPool = undefined;
      throw error;
    });
  const pool = await globalThis.__staffSqlConnectionPool;
  scheduleAutomaticSeedSync();
  return pool;
}

export { sql };
