import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { parseMode } from "@/lib/db/validation";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const requested = request.nextUrl.searchParams.get("mode");
  const practice = requested === "practice";
  const mode = parseMode(requested);
  const filename = practice ? join("practice", "practice-schema.sql") : mode === "inline" ? "setup-inline.sql" : "setup.sql";
  const downloadName = practice ? "staffsql-practice-schema.sql" : `staffsql-${mode}-setup.sql`;
  try {
    const content = await readFile(join(process.cwd(), "sql", filename), "utf8");
    return new NextResponse(content, { headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": `attachment; filename="${downloadName}"`, "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(`[setup-script] ${filename} unavailable`, error);
    return NextResponse.json({ error: "The requested SQL setup script is unavailable." }, { status: 404 });
  }
}
