import "server-only";
import { recordSqlAuditEvent, withSqlTransaction } from "@/lib/audit/sql-transaction";
import { getSqlPool, sql } from "@/lib/db/sqlserver";
import type { DataAccessMode, PageMeta, PageRequest } from "@/lib/db/types";
import { createPasswordVerifier, normalizeEmail, PASSWORD_HASH_BYTES, PASSWORD_SALT_BYTES } from "./password";

export type ManagedUser = { id: number; email: string; displayName: string; isActive: boolean; failedAttempts: number; lockedUntil: string | null; lastLoginAt: string | null; createdAt: string };
export type ManagedUserInput = { email: string; displayName?: string; password?: string; isActive: boolean };
export type UserPage = PageMeta & { users: ManagedUser[] };

function dateText(value: unknown): string | null {
  return value instanceof Date ? value.toISOString() : value ? new Date(String(value)).toISOString() : null;
}

function mapUser(row: Record<string, unknown>): ManagedUser {
  const email = String(row.NormalizedEmail ?? row.email ?? "");
  return {
    id: Number(row.AppUserID ?? row.id),
    email,
    displayName: String(row.DisplayName ?? row.displayName ?? email.split("@")[0]),
    isActive: Boolean(row.IsActive ?? row.isActive),
    failedAttempts: Number(row.FailedAttempts ?? row.failedAttempts ?? 0),
    lockedUntil: dateText(row.LockedUntil ?? row.lockedUntil),
    lastLoginAt: dateText(row.LastLoginAt ?? row.lastLoginAt),
    createdAt: dateText(row.CreatedAt ?? row.createdAt) ?? "",
  };
}

function bindVerifier(request: sql.Request, password: string): void {
  const verifier = createPasswordVerifier(password);
  request.input("PasswordSalt", sql.VarBinary(PASSWORD_SALT_BYTES), verifier.salt);
  request.input("PasswordHash", sql.VarBinary(PASSWORD_HASH_BYTES), verifier.hash);
}

export async function listUsers(mode: DataAccessMode, page: PageRequest): Promise<UserPage> {
  const offset = (page.page - 1) * page.pageSize;
  if (mode === "procedures") {
    const result = await (await getSqlPool()).request().execute("dbo.AppUser_List");
    const all = (result.recordset ?? []).map((row) => mapUser(row as Record<string, unknown>));
    return { users: all.slice(offset, offset + page.pageSize), page: page.page, pageSize: page.pageSize, total: all.length, totalPages: Math.max(1, Math.ceil(all.length / page.pageSize)) };
  }
  const request = (await getSqlPool()).request();
  request.input("offset", sql.Int, offset); request.input("pageSize", sql.Int, page.pageSize);
  const result = await request.query(`SELECT AppUserID, NormalizedEmail, IsActive, FailedAttempts, LockedUntil, LastLoginAt, CreatedAt FROM dbo.AppUser ORDER BY NormalizedEmail OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY; SELECT COUNT(*) AS total FROM dbo.AppUser;`);
  const total = Number((result.recordsets as Array<Array<Record<string, unknown>>> | undefined)?.[1]?.[0]?.total ?? 0);
  return { users: (result.recordset ?? []).map((row) => mapUser(row as Record<string, unknown>)), page: page.page, pageSize: page.pageSize, total, totalPages: Math.max(1, Math.ceil(total / page.pageSize)) };
}
export async function createUser(mode: DataAccessMode, input: ManagedUserInput, actorEmail: string): Promise<ManagedUser> {
  const password = input.password;
  if (!password) throw new Error("A password is required when creating an account.");
  return withSqlTransaction(async (transaction) => {
    let row: Record<string, unknown> | undefined;
    if (mode === "procedures") {
      const request = transaction.request();
      request.input("Email", sql.NVarChar(254), input.email);
      bindVerifier(request, password);
      request.input("IsActive", sql.Bit, input.isActive);
      const result = await request.execute("dbo.AppUser_Create");
      row = result.recordset?.[0] as Record<string, unknown> | undefined;
    } else {
      const request = transaction.request();
      request.input("email", sql.NVarChar(254), input.email);
      request.input("normalizedEmail", sql.NVarChar(254), normalizeEmail(input.email));
      bindVerifier(request, password);
      request.input("isActive", sql.Bit, input.isActive);
      const result = await request.query(`
        INSERT INTO dbo.AppUser (Email, NormalizedEmail, PasswordSalt, PasswordHash, IsActive)
        OUTPUT inserted.AppUserID, inserted.NormalizedEmail, inserted.IsActive, inserted.FailedAttempts,
               inserted.LockedUntil, inserted.LastLoginAt, inserted.CreatedAt
        VALUES (@email, @normalizedEmail, @PasswordSalt, @PasswordHash, @isActive);`);
      row = result.recordset?.[0] as Record<string, unknown> | undefined;
    }
    if (!row) throw new Error("The account create operation returned no user row.");
    const user = mapUser(row);
    await recordSqlAuditEvent(transaction, {
      actorEmail, entityType: "user", entityId: user.id, action: "user.created", accessMode: mode,
      changedFields: ["email", "isActive", "passwordReset"], reasonCode: null,
    }, mode);
    return user;
  });
}

export async function updateUser(mode: DataAccessMode, id: number, input: ManagedUserInput, actorEmail: string, changedFields: string[]): Promise<ManagedUser | null> {
  return withSqlTransaction(async (transaction) => {
    let row: Record<string, unknown> | undefined;
    if (mode === "procedures") {
      const request = transaction.request();
      request.input("AppUserID", sql.Int, id);
      request.input("Email", sql.NVarChar(254), input.email);
      request.input("IsActive", sql.Bit, input.isActive);
      if (input.password) bindVerifier(request, input.password);
      else {
        request.input("PasswordSalt", sql.VarBinary(PASSWORD_SALT_BYTES), null);
        request.input("PasswordHash", sql.VarBinary(PASSWORD_HASH_BYTES), null);
      }
      const result = await request.execute("dbo.AppUser_Update");
      row = result.recordset?.[0] as Record<string, unknown> | undefined;
    } else {
      const request = transaction.request();
      request.input("appUserId", sql.Int, id);
      request.input("email", sql.NVarChar(254), input.email);
      request.input("normalizedEmail", sql.NVarChar(254), normalizeEmail(input.email));
      request.input("isActive", sql.Bit, input.isActive);
      if (input.password) bindVerifier(request, input.password);
      else {
        request.input("PasswordSalt", sql.VarBinary(PASSWORD_SALT_BYTES), null);
        request.input("PasswordHash", sql.VarBinary(PASSWORD_HASH_BYTES), null);
      }
      const result = await request.query(`
        UPDATE dbo.AppUser
        SET Email = @email, NormalizedEmail = @normalizedEmail,
            PasswordSalt = COALESCE(@PasswordSalt, PasswordSalt),
            PasswordHash = COALESCE(@PasswordHash, PasswordHash),
            IsActive = @isActive,
            FailedAttempts = CASE WHEN @PasswordHash IS NOT NULL THEN 0 ELSE FailedAttempts END,
            LockedUntil = CASE WHEN @PasswordHash IS NOT NULL THEN NULL ELSE LockedUntil END
        WHERE AppUserID = @appUserId;
        IF @@ROWCOUNT = 0 RETURN;
        SELECT AppUserID, NormalizedEmail, IsActive, FailedAttempts, LockedUntil, LastLoginAt, CreatedAt
        FROM dbo.AppUser WHERE AppUserID = @appUserId;`);
      row = result.recordset?.[0] as Record<string, unknown> | undefined;
    }
    if (!row) return null;
    const user = mapUser(row);
    await recordSqlAuditEvent(transaction, {
      actorEmail, entityType: "user", entityId: id, action: "user.updated", accessMode: mode,
      changedFields, reasonCode: null,
    }, mode);
    return user;
  });
}

export async function deactivateUser(mode: DataAccessMode, id: number, expectedEmail: string, actorEmail: string): Promise<ManagedUser | null> {
  return withSqlTransaction(async (transaction) => {
    let row: Record<string, unknown> | undefined;
    if (mode === "procedures") {
      const request = transaction.request();
      request.input("AppUserID", sql.Int, id);
      request.input("ExpectedEmail", sql.NVarChar(254), normalizeEmail(expectedEmail));
      const result = await request.execute("dbo.AppUser_Deactivate");
      row = result.recordset?.[0] as Record<string, unknown> | undefined;
    } else {
      const request = transaction.request();
      request.input("appUserId", sql.Int, id);
      request.input("expectedEmail", sql.NVarChar(254), normalizeEmail(expectedEmail));
      const result = await request.query(`
        DECLARE @StoredEmail nvarchar(254), @WasActive bit;
        SELECT @StoredEmail = NormalizedEmail, @WasActive = IsActive
        FROM dbo.AppUser WITH (UPDLOCK, HOLDLOCK) WHERE AppUserID = @appUserId;
        IF @StoredEmail = @expectedEmail
        BEGIN
          IF @WasActive = 1 AND (SELECT COUNT(*) FROM dbo.AppUser WITH (UPDLOCK, HOLDLOCK) WHERE IsActive = 1) <= 1
            THROW 50012, 'At least one active account must remain.', 1;
          IF @WasActive = 1 UPDATE dbo.AppUser SET IsActive = 0 WHERE AppUserID = @appUserId;
          SELECT AppUserID, NormalizedEmail, IsActive, FailedAttempts, LockedUntil, LastLoginAt, CreatedAt, @WasActive AS WasActive
          FROM dbo.AppUser WHERE AppUserID = @appUserId;
        END;`);
      row = result.recordset?.[0] as Record<string, unknown> | undefined;
    }
    if (!row) return null;
    const user = mapUser(row);
    if (Boolean(row.WasActive)) {
      await recordSqlAuditEvent(transaction, {
        actorEmail, entityType: "user", entityId: id, action: "user.deactivated", accessMode: mode,
        changedFields: ["isActive"], reasonCode: null,
      }, mode);
    }
    return user;
  });
}
