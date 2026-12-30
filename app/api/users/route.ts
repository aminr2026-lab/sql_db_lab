import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { createDemoUser, listDemoUsers } from "@/lib/auth/demo-user-repository";
import { parseUserInput } from "@/lib/auth/user-validation";
import { createUser, listUsers } from "@/lib/auth/user-repository";
import { InputError } from "@/lib/db/validation";
import type { DataAccessMode } from "@/lib/db/types";
import { parseMode } from "@/lib/db/validation";
import { sqlConfigurationState } from "@/lib/db/sqlserver";

export const runtime = "nodejs";

function selectedMode(request: NextRequest): DataAccessMode | "demo" {
  const state = sqlConfigurationState();
  if (state === "partial") throw new Error("User management is locked until SQL Server configuration is complete.");
  return state === "missing" ? "demo" : parseMode(request.nextUrl.searchParams.get("mode"));
}

export async function GET(request: NextRequest) {
  try {
    const mode = selectedMode(request);
    const page = parsePage(request.nextUrl.searchParams.get("page"), 1);
    const pageSize = parsePage(request.nextUrl.searchParams.get("pageSize"), 8);
    const result = mode === "demo" ? listDemoUsers(page, pageSize) : await listUsers(mode, { page, pageSize });
    return NextResponse.json({ ...result, mode }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[users:list] failed", error);
    return NextResponse.json({ error: "User accounts could not be loaded." }, { status: 503 });
  }
}


function parsePage(raw: string | null, fallback: number): number {
  if (raw === null) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < 1 || value > 200) throw new InputError("Page values must be between 1 and 200.");
  return value;
}

export async function POST(request: NextRequest) {
  try {
    const mode = selectedMode(request);
    const input = parseUserInput(await request.json(), true);
    const actor = await getCurrentSessionUser();
    const actorEmail = actor?.email ?? "Demo visitor";
    const user = mode === "demo" ? createDemoUser(input, actorEmail) : await createUser(mode, input, actorEmail);
    return NextResponse.json({ user, mode }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[users:create] failed", error);
    return NextResponse.json({ error: "User could not be created. Check for a duplicate email or review the server logs." }, { status: 503 });
  }
}
