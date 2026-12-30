import { InputError } from "@/lib/db/validation";
import { normalizeEmail } from "./password";
import type { ManagedUserInput } from "./user-repository";

export function parseUserId(value: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new InputError("User ID must be a positive integer.");
  return id;
}

export function parseUserInput(value: unknown, requirePassword: boolean): ManagedUserInput {
  if (!value || typeof value !== "object") throw new InputError("A JSON user object is required.");
  const body = value as Record<string, unknown>;
  if (typeof body.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) || body.email.trim().length > 254) throw new InputError("Enter a valid email address.");
  if (requirePassword && (typeof body.password !== "string" || body.password.length < 12 || body.password.length > 128)) throw new InputError("Password must be between 12 and 128 characters.");
  if (!requirePassword && body.password !== undefined && (typeof body.password !== "string" || (body.password.length > 0 && (body.password.length < 12 || body.password.length > 128)))) throw new InputError("A new password must be between 12 and 128 characters.");
  if (typeof body.isActive !== "boolean") throw new InputError("Choose whether the account is active.");
  return { email: normalizeEmail(body.email), displayName: typeof body.displayName === "string" ? body.displayName.trim().slice(0, 120) : undefined, password: typeof body.password === "string" && body.password.length > 0 ? body.password : undefined, isActive: body.isActive };
}
