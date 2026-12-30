import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { getSqlPool, sql } from "@/lib/db/sqlserver";
import { syncDemoSeed } from "@/lib/db/seed-sync";
import { isSameOriginBrowserRequest } from "@/lib/security/origin";
import { InputError, parseMode } from "@/lib/db/validation";

export const runtime = "nodejs";

const baseObjects = [
  ["dbo.Employee", "U"], ["dbo.Department", "U"], ["dbo.AppUser", "U"],
  ["dbo.AuditEvent", "U"], ["dbo.StaffSQLSchemaVersion", "U"],
] as const;
const procedureObjects = [
  ["dbo.Employee_List", "P"], ["dbo.Employee_Create", "P"], ["dbo.Employee_Update", "P"], ["dbo.Employee_SetStatus", "P"],
  ["dbo.AppUser_LoginLookup", "P"], ["dbo.AppUser_RecordLogin", "P"], ["dbo.AppUser_List", "P"], ["dbo.AppUser_Create", "P"],
  ["dbo.AppUser_Update", "P"], ["dbo.AppUser_Deactivate", "P"], ["dbo.AuditEvent_Record", "P"], ["dbo.AuditEvent_List", "P"],
] as const;

export async function POST(request: NextRequest) {
  if (!isSameOriginBrowserRequest(request)) return NextResponse.json({ error: "A same-origin browser request is required." }, { status: 403 });
  if (!await getCurrentSessionUser()) return NextResponse.json({ error: "Sign in to initialize the training database." }, { status: 401 });
  try {
    const body = await request.json() as { mode?: unknown };
    const mode = parseMode(typeof body.mode === "string" ? body.mode : null);
    const objects = [...baseObjects, ...(mode === "procedures" ? procedureObjects : [])];
    const objectValues = objects.map(([name, type]) => `SELECT N'${name}' AS ObjectName, N'${type}' AS ObjectType`).join(" UNION ALL ");
    const schema = await (await getSqlPool()).request().query(`
      SELECT required.ObjectName FROM (${objectValues}) AS required
      WHERE OBJECT_ID(required.ObjectName, required.ObjectType) IS NULL;`);
    if (schema.recordset.length) return NextResponse.json({ error: "Run the selected StaffSQL setup script before synchronizing its fictional seed data.", missingObjects: schema.recordset.map((row) => String(row.ObjectName)) }, { status: 409 });
    const result = await syncDemoSeed();
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: "Choose a supported SQL access mode." }, { status: 400 });
    console.warn("[database-seed-sync] Seed synchronization did not complete.");
    return NextResponse.json({ error: error instanceof Error ? error.message : "Seed synchronization did not complete." }, { status: 503 });
  }
}
