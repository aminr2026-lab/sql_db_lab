import { NextRequest, NextResponse } from "next/server";
import { listDemoAuditEvents } from "@/lib/audit/demo-events";
import { listSqlAuditEvents } from "@/lib/audit/sql-repository";
import { sqlConfigurationState } from "@/lib/db/sqlserver";
import { InputError, parseMode } from "@/lib/db/validation";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const state = sqlConfigurationState();
    if (state === "partial") {
      return NextResponse.json({ error: "Audit history is unavailable until SQL Server configuration is complete." }, { status: 503 });
    }
    const mode = state === "missing" ? "demo" : parseMode(request.nextUrl.searchParams.get("mode"));
    const events = mode === "demo" ? listDemoAuditEvents() : await listSqlAuditEvents(mode);
    return NextResponse.json({ events, source: state === "missing" ? "demo" : "sqlserver", mode }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[audit:list] SQL Server request failed", error);
    return NextResponse.json({ error: "Audit history could not be loaded. Check SQL Server setup and server logs." }, { status: 503 });
  }
}
