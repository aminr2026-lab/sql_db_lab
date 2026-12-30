import { recordDemoAuditEvent } from "@/lib/audit/demo-events";
import type { ManagedUser, ManagedUserInput } from "./user-repository";
import { createPasswordVerifier } from "./password";

export type DemoStoredUser = ManagedUser & { salt: Buffer; hash: Buffer };

declare global {
  var __staffSqlDemoUsers: DemoStoredUser[] | undefined;
  var __staffSqlDemoNextUserId: number | undefined;
}

function users(): DemoStoredUser[] {
  globalThis.__staffSqlDemoUsers ??= [
    { id: 1, email: "operator@example.test", displayName: "Ahmed Al Mansour", isActive: true, failedAttempts: 0, lockedUntil: null, lastLoginAt: null, createdAt: "2026-01-15T00:00:00.000Z", salt: Buffer.alloc(16), hash: Buffer.alloc(64) },
    { id: 2, email: "people@example.test", displayName: "Fatima Hassan", isActive: true, failedAttempts: 0, lockedUntil: null, lastLoginAt: null, createdAt: "2026-01-16T00:00:00.000Z", salt: Buffer.alloc(16), hash: Buffer.alloc(64) },
  ];
  globalThis.__staffSqlDemoNextUserId ??= 3;
  return globalThis.__staffSqlDemoUsers;
}

function view(user: DemoStoredUser): ManagedUser {
  const { salt: _salt, hash: _hash, ...safe } = user;
  return { ...safe };
}

export function listDemoUsers(page = 1, pageSize = 8): { users: ManagedUser[]; page: number; pageSize: number; total: number; totalPages: number } {
  const all = users().map(view).sort((a, b) => a.email.localeCompare(b.email));
  return { users: all.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: all.length, totalPages: Math.max(1, Math.ceil(all.length / pageSize)) };
}

export function createDemoUser(input: ManagedUserInput, actorEmail: string): ManagedUser {
  if (!input.password) throw new Error("A password is required when creating an account.");
  const id = globalThis.__staffSqlDemoNextUserId ?? 3;
  globalThis.__staffSqlDemoNextUserId = id + 1;
  const verifier = createPasswordVerifier(input.password);
  const user: DemoStoredUser = { id, email: input.email, displayName: input.displayName?.trim() || input.email.split("@")[0], isActive: input.isActive, failedAttempts: 0, lockedUntil: null, lastLoginAt: null, createdAt: new Date().toISOString(), salt: verifier.salt, hash: verifier.hash };
  users().push(user);
  recordDemoAuditEvent({ actorEmail, entityType: "user", entityId: id, action: "user.created", accessMode: "demo", changedFields: ["email", "isActive", "passwordReset"], reasonCode: null });
  return view(user);
}

export function updateDemoUser(id: number, input: ManagedUserInput, actorEmail: string, changedFields: string[]): ManagedUser | null {
  const user = users().find((item) => item.id === id);
  if (!user) return null;
  user.email = input.email;
  user.displayName = input.displayName?.trim() || input.email.split("@")[0];
  user.isActive = input.isActive;
  if (input.password) {
    const verifier = createPasswordVerifier(input.password);
    user.salt = verifier.salt;
    user.hash = verifier.hash;
    user.failedAttempts = 0;
    user.lockedUntil = null;
  }
  recordDemoAuditEvent({ actorEmail, entityType: "user", entityId: id, action: "user.updated", accessMode: "demo", changedFields, reasonCode: null });
  return view(user);
}

export function deactivateDemoUser(id: number, expectedEmail: string, actorEmail: string): ManagedUser | null {
  const list = users();
  const user = list.find((item) => item.id === id);
  if (!user || user.email.trim().toLowerCase() !== expectedEmail.trim().toLowerCase()) return null;
  if (user.isActive && list.filter((item) => item.isActive).length <= 1) throw new Error("At least one active account must remain.");
  const wasActive = user.isActive;
  user.isActive = false;
  if (wasActive) recordDemoAuditEvent({ actorEmail, entityType: "user", entityId: id, action: "user.deactivated", accessMode: "demo", changedFields: ["isActive"], reasonCode: null });
  return view(user);
}
