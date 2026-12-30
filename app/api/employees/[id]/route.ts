import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { getRepository } from "@/lib/db";
import { InputError, parseEmployeeInput, parseId, parseMode, parseStatus } from "@/lib/db/validation";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const mode = parseMode(request.nextUrl.searchParams.get("mode"));
  try {
    const { id: rawId } = await context.params;
    const id = parseId(rawId);
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") throw new InputError("A JSON object is required.");
    const fields = body as Record<string, unknown>;
    const repository = getRepository(mode);
    const actor = await getCurrentSessionUser();
    const employee = "status" in fields && Object.keys(fields).length === 1
      ? await repository.setEmployeeStatus(id, parseStatus(fields.status), actor?.email ?? "Demo visitor")
      : await repository.updateEmployee(id, parseEmployeeInput(fields), actor?.email ?? "Demo visitor", Object.keys(fields));
    if (!employee) return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    return NextResponse.json({ employee, source: repository.source, mode }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[employees:update] SQL Server request failed", error);
    return NextResponse.json({ error: "Employee could not be updated. Check for a duplicate email or review the server logs." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const mode = parseMode(request.nextUrl.searchParams.get("mode"));
  try {
    const { id: rawId } = await context.params;
    const actor = await getCurrentSessionUser();
    const employee = await getRepository(mode).setEmployeeStatus(parseId(rawId), "Inactive", actor?.email ?? "Demo visitor");
    if (!employee) return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    return NextResponse.json({ deactivated: true, employee }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[employees:deactivate] SQL Server request failed", error);
    return NextResponse.json({ error: "Employee could not be deactivated. Check the server logs." }, { status: 503 });
  }
}
