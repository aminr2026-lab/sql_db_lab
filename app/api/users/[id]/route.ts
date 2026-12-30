import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { deactivateDemoUser, listDemoUsers, updateDemoUser } from "@/lib/auth/demo-user-repository";
import { parseUserId, parseUserInput } from "@/lib/auth/user-validation";
import { deactivateUser, listUsers, updateUser } from "@/lib/auth/user-repository";
import { InputError, parseMode } from "@/lib/db/validation";
import { sqlConfigurationState } from "@/lib/db/sqlserver";
import type { DataAccessMode } from "@/lib/db/types";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

function selectedMode(request: NextRequest): DataAccessMode | "demo" {
  const state = sqlConfigurationState();
  if (state === "partial") throw new Error("User management is locked until SQL Server configuration is complete.");
  return state === "missing" ? "demo" : parseMode(request.nextUrl.searchParams.get("mode"));
}

function confirmedEmail(body: unknown): string {
  if (!body || typeof body !== "object") throw new InputError("Confirm the account email address to change its sign-in status.");
  const value = (body as Record<string, unknown>).confirmationEmail;
  if (typeof value !== "string" || value.trim().length > 254) throw new InputError("Confirm the account email address to change its sign-in status.");
  return value.trim().toLowerCase();
}

function isLastActiveError(error: unknown): boolean {
  return error instanceof Error && error.message.includes("At least one active account must remain.");
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = parseUserId(rawId);
    const mode = selectedMode(request);
    const body: unknown = await request.json();
    const input = parseUserInput(body, false);
    const existingUsers = mode === "demo" ? listDemoUsers(1, 200).users : (await listUsers(mode, { page: 1, pageSize: 200 })).users;
    const existing = existingUsers.find((user) => user.id === id);
    if (!existing) return NextResponse.json({ error: "User not found." }, { status: 404 });

    const statusChanged = input.isActive !== existing.isActive;
    const confirmed = statusChanged ? confirmedEmail(body) : "";
    if (statusChanged && confirmed !== existing.email.trim().toLowerCase()) {
      throw new InputError("To change account status, confirm the account's current email address.");
    }
    const actor = await getCurrentSessionUser();
    const actorEmail = actor?.email ?? "Demo visitor";
    if (statusChanged && !input.isActive) {
      const user = mode === "demo"
        ? deactivateDemoUser(id, confirmed, actorEmail)
        : await deactivateUser(mode, id, confirmed, actorEmail);
      if (!user) return NextResponse.json({ error: "User not found or account confirmation did not match." }, { status: 404 });
      return NextResponse.json({ user, mode, deactivated: true }, { headers: { "Cache-Control": "no-store" } });
    }

    const bodyFields = body as Record<string, unknown>;
    const changedFields = [
      ...(input.email !== existing.email ? ["email"] : []),
      ...(input.password ? ["passwordReset"] : []),
      ...(statusChanged ? ["isActive"] : []),
    ];
    const user = mode === "demo"
      ? updateDemoUser(id, input, actorEmail, changedFields)
      : await updateUser(mode, id, input, actorEmail, changedFields);
    if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
    return NextResponse.json({ user, mode }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: 400 });
    if (isLastActiveError(error)) return NextResponse.json({ error: "At least one active account must remain." }, { status: 409 });
    console.error("[users:update] failed", error);
    return NextResponse.json({ error: "User could not be updated. Check for a duplicate email or review the server logs." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id: rawId } = await context.params;
    const id = parseUserId(rawId);
    const mode = selectedMode(request);
    const email = confirmedEmail(await request.json());
    const existingUsers = mode === "demo" ? listDemoUsers(1, 200).users : (await listUsers(mode, { page: 1, pageSize: 200 })).users;
    const existing = existingUsers.find((user) => user.id === id);
    if (!existing || existing.email.trim().toLowerCase() !== email) {
      return NextResponse.json({ error: "User not found or account confirmation did not match." }, { status: 404 });
    }
    const actor = await getCurrentSessionUser();
    const user = mode === "demo"
      ? deactivateDemoUser(id, email, actor?.email ?? "Demo visitor")
      : await deactivateUser(mode, id, email, actor?.email ?? "Demo visitor");
    if (!user) return NextResponse.json({ error: "User not found or account confirmation did not match." }, { status: 404 });
    return NextResponse.json({ user, mode, deactivated: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: 400 });
    if (isLastActiveError(error)) return NextResponse.json({ error: "At least one active account must remain." }, { status: 409 });
    console.error("[users:deactivate] failed", error);
    return NextResponse.json({ error: "User could not be deactivated. Check the account and server logs." }, { status: 503 });
  }
}
