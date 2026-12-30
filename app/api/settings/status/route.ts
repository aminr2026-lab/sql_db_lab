import { NextResponse } from "next/server";
import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { sqlConfigurationState } from "@/lib/db/sqlserver";
import { getSeedSyncStatus } from "@/lib/db/seed-sync";
import { sqlStudioState } from "@/lib/db/sql-studio";

export const runtime = "nodejs";

export async function GET() {
  const databaseState = sqlConfigurationState();
  if (databaseState === "ready" && !await getCurrentSessionUser()) return NextResponse.json({ error: "Sign in to view database settings." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const studio = sqlStudioState();
  const seed = databaseState === "ready" ? await getSeedSyncStatus() : { state: "disabled" as const };
  const dataMode = databaseState === "ready" ? "sqlserver" : databaseState === "missing" ? "demo" : "incomplete";
  const nativeBackup = {
    state: "unavailable" as const,
    adminRoleConfigured: false,
    hostHelperConfigured: false,
    reason: databaseState === "ready"
      ? "SQL Server is configured, but an independent Administrator identity and fixed-target backup/restore helper are not connected."
      : "Full .bak operations require a dedicated training SQL Server, an independent Administrator identity, and a fixed-target host helper.",
  };
  return NextResponse.json({ dataMode, databaseState, studio, seed, nativeBackup, warning: "StaffSQL is an educational sample. Use only fictional or disposable training data." }, { headers: { "Cache-Control": "no-store" } });
}
