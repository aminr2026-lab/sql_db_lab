import { NextRequest, NextResponse } from "next/server";
import { sessionSecretConfigured } from "@/lib/auth/session";
import { getSqlPool, missingSqlEnvironmentKeys, sql, sqlRequiredEnvironmentKeys } from "@/lib/db/sqlserver";
import { getSeedSyncStatus } from "@/lib/db/seed-sync";
import { sqlStudioState } from "@/lib/db/sql-studio";
import { InputError, parseMode } from "@/lib/db/validation";

export const runtime = "nodejs";

function response(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function safeDiagnosticCode(error: unknown): string {
  if (error instanceof Error && error.message === "SQL_PORT must be a valid TCP port.") return "INVALID_SQL_PORT";
  const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : "";
  if (code === "ELOGIN") return "LOGIN_FAILED";
  if (code === "ETIMEOUT" || code === "ESOCKETTIMEDOUT") return "CONNECTION_TIMEOUT";
  if (code === "ESOCKET" || code === "ENOTOPEN") return "NETWORK_OR_TLS_ERROR";
  return "CONNECTION_ERROR";
}

export async function GET(request: NextRequest) {
  let mode;
  try {
    mode = parseMode(request.nextUrl.searchParams.get("mode") ?? "procedures");
  } catch (error) {
    if (error instanceof InputError) return response({ error: "Choose a supported SQL access mode." }, 400);
    return response({ error: "The SQL access mode is invalid." }, 400);
  }

  const missingKeys = missingSqlEnvironmentKeys();
  const studio = sqlStudioState();
  const common = { missingKeys, sessionSecretReady: sessionSecretConfigured(), mode, studio: { state: studio.state, missingKeys: studio.missingKeys } };
  if (missingKeys.length === sqlRequiredEnvironmentKeys.length) return response({ ...common, state: "not_configured", seed: { state: "disabled" } });
  if (missingKeys.length > 0) return response({ ...common, state: "incomplete", seed: { state: "unavailable" } });

  const portValue = process.env.SQL_PORT?.trim();
  if (portValue && (!/^\d+$/.test(portValue) || Number(portValue) < 1 || Number(portValue) > 65535)) {
    return response({ ...common, state: "unreachable", diagnosticCode: "INVALID_SQL_PORT" });
  }

  try {
    const pool = await getSqlPool();
    await pool.request().query("SELECT 1 AS Connected;");

    const requiredObjects = [
      ["dbo.Employee", "U"], ["dbo.Department", "U"], ["dbo.AppUser", "U"], ["dbo.AuditEvent", "U"], ["dbo.StaffSQLSchemaVersion", "U"],
      ...(mode === "procedures" ? [
        ["dbo.Employee_List", "P"], ["dbo.Employee_Create", "P"], ["dbo.Employee_Update", "P"], ["dbo.Employee_SetStatus", "P"],
        ["dbo.AppUser_LoginLookup", "P"], ["dbo.AppUser_RecordLogin", "P"], ["dbo.AppUser_List", "P"], ["dbo.AppUser_Create", "P"],
        ["dbo.AppUser_Update", "P"], ["dbo.AppUser_Deactivate", "P"], ["dbo.AuditEvent_Record", "P"], ["dbo.AuditEvent_List", "P"],
      ] : []),
    ] as const;
    const objectValues = requiredObjects.map(([name, type]) => `SELECT N'${name}' AS ObjectName, N'${type}' AS ObjectType`).join(" UNION ALL ");
    const schema = await pool.request().query(`
      SELECT required.ObjectName
      FROM (${objectValues}) AS required
      WHERE OBJECT_ID(required.ObjectName, required.ObjectType) IS NULL;`);
    const missingObjects = schema.recordset.map((row) => String(row.ObjectName));

    const seed = missingObjects.length === 0 ? await getSeedSyncStatus() : { state: "unavailable" as const };
    return response({ ...common, state: "connected", schemaReady: missingObjects.length === 0, missingObjects, seed });
  } catch (error) {
    const diagnosticCode = safeDiagnosticCode(error);
    console.warn(`[database-status] connection test failed (${diagnosticCode}).`);
    return response({ ...common, state: "unreachable", diagnosticCode, seed: { state: "unavailable" } });
  }
}
