import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { isSqlConfigured } from "@/lib/db";
import { getSqlStudioPool, sqlStudioState } from "@/lib/db/sql-studio";
import { isSameOriginBrowserRequest } from "@/lib/security/origin";

export const runtime = "nodejs";
const maxQueryBytes = 64 * 1024;
const rowsPerResultSet = 500;

function safeValue(value: unknown): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Uint8Array) return `0x${Buffer.from(value).subarray(0, 64).toString("hex")}${value.byteLength > 64 ? "…" : ""}`;
  return String(value);
}

function errorMessage(error: unknown): string {
  let message = error instanceof Error ? error.message : "SQL Server rejected the batch.";
  for (const key of ["SQL_PASSWORD", "SQL_STUDIO_PASSWORD", "SQL_USER", "SQL_STUDIO_USER", "SQL_SERVER"]) {
    const secret = process.env[key];
    if (secret) message = message.replaceAll(secret, "[redacted]");
  }
  return message.slice(0, 500);
}

export async function POST(request: NextRequest) {
  if (!isSameOriginBrowserRequest(request)) return NextResponse.json({ error: "A same-origin browser request is required." }, { status: 403 });
  if (!isSqlConfigured()) return NextResponse.json({ error: "SQL execution is unavailable until the application is connected to SQL Server." }, { status: 503 });
  if (!await getCurrentSessionUser()) return NextResponse.json({ error: "Sign in before running SQL against the training database." }, { status: 401 });
  const studio = sqlStudioState();
  if (studio.state !== "ready") return NextResponse.json({ error: "The separate SQL Studio training identity is not enabled or configured." }, { status: 503 });
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxQueryBytes) return NextResponse.json({ error: "SQL batches must be 64 KiB or smaller." }, { status: 413 });
  const query = await request.text();
  if (Buffer.byteLength(query, "utf8") > maxQueryBytes) return NextResponse.json({ error: "SQL batches must be 64 KiB or smaller." }, { status: 413 });
  if (!query.trim()) return NextResponse.json({ error: "Enter a T-SQL batch before running it." }, { status: 400 });

  const started = Date.now();
  try {
    const sqlRequest = (await getSqlStudioPool()).request();
    const result = await sqlRequest.query(query);
    const recordsets = result.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    const resultSets = recordsets.map((recordset) => {
      const rows = (recordset ?? []) as Array<Record<string, unknown>>;
      const columns = rows.length ? Object.keys(rows[0]) : Object.keys((recordset as unknown as { columns?: Record<string, unknown> })?.columns ?? {});
      return {
        columns,
        rowCount: rows.length,
        truncated: rows.length > rowsPerResultSet,
        rows: rows.slice(0, rowsPerResultSet).map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, safeValue(value)]))),
      };
    });
    return NextResponse.json({ resultSets, rowsAffected: result.rowsAffected, durationMs: Date.now() - started }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = errorMessage(error);
    console.warn("[sql-studio:execute] SQL Server rejected a teaching batch.");
    return NextResponse.json({ error: message }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
