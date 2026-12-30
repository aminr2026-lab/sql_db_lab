import "server-only";
import sql from "mssql";

const studioKeys = ["SQL_STUDIO_USER", "SQL_STUDIO_PASSWORD"] as const;

type StudioState = "disabled" | "incomplete" | "ready";

export function sqlStudioState(): { state: StudioState; missingKeys: string[] } {
  if (process.env.SQL_STUDIO_ENABLED?.trim().toLowerCase() !== "true") return { state: "disabled", missingKeys: [] };
  const required = ["SQL_SERVER", "SQL_DATABASE", ...studioKeys];
  const missingKeys = required.filter((key) => !process.env[key]?.trim());
  return { state: missingKeys.length ? "incomplete" : "ready", missingKeys };
}

function studioConnectionConfig(): sql.config {
  const state = sqlStudioState();
  if (state.state !== "ready") throw new Error("SQL Studio teaching connection is not configured.");
  const portText = process.env.SQL_PORT?.trim() || "1433";
  const port = Number(portText);
  if (!/^\d+$/.test(portText) || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("SQL_PORT must be a valid TCP port.");
  return {
    server: process.env.SQL_SERVER!,
    port,
    database: process.env.SQL_DATABASE!,
    user: process.env.SQL_STUDIO_USER!,
    password: process.env.SQL_STUDIO_PASSWORD!,
    connectionTimeout: 10000,
    requestTimeout: 30000,
    pool: { max: 3, min: 0, idleTimeoutMillis: 30000 },
    options: { encrypt: true, trustServerCertificate: false, enableArithAbort: true },
  };
}

declare global {
  var __staffSqlStudioPool: Promise<sql.ConnectionPool> | undefined;
}

export async function getSqlStudioPool(): Promise<sql.ConnectionPool> {
  if (sqlStudioState().state !== "ready") throw new Error("SQL Studio teaching connection is not configured.");
  globalThis.__staffSqlStudioPool ??= new sql.ConnectionPool(studioConnectionConfig())
    .connect()
    .catch((error: unknown) => {
      globalThis.__staffSqlStudioPool = undefined;
      throw error;
    });
  return globalThis.__staffSqlStudioPool;
}

export { sql };
