import { NextRequest, NextResponse } from "next/server";
import { getRepository } from "@/lib/db";
import { parseMode } from "@/lib/db/validation";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const mode = parseMode(request.nextUrl.searchParams.get("mode"));
  try {
    const repository = getRepository(mode);
    const departments = await repository.listDepartments();
    return NextResponse.json({ departments, source: repository.source, mode }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[departments:list] SQL Server request failed", error);
    return NextResponse.json({ error: "Departments could not be loaded. Check SQL Server configuration." }, { status: 503 });
  }
}
