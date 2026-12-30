import "server-only";
import { getSqlPool, sql } from "@/lib/db/sqlserver";
import { normalizeEmail, verifyPassword, verifyWithDummy } from "./password";
import type { DataAccessMode } from "@/lib/db/types";

const MAX_FAILED_ATTEMPTS = 5;

export type AuthenticatedUser = { id: number; email: string };

type AccountRecord = {
  id: number;
  email: string;
  salt: Buffer;
  hash: Buffer;
  failedAttempts: number;
  lockedUntil: Date | null;
  isActive: boolean;
};

function accountFromRow(row: Record<string, unknown> | undefined): AccountRecord | null {
  if (!row) return null;
  const salt = Buffer.isBuffer(row.PasswordSalt) ? row.PasswordSalt : Buffer.from(row.PasswordSalt as Uint8Array);
  const hash = Buffer.isBuffer(row.PasswordHash) ? row.PasswordHash : Buffer.from(row.PasswordHash as Uint8Array);
  return {
    id: Number(row.AppUserID),
    email: String(row.NormalizedEmail ?? ""),
    salt,
    hash,
    failedAttempts: Number(row.FailedAttempts ?? 0),
    lockedUntil: row.LockedUntil instanceof Date ? row.LockedUntil : row.LockedUntil ? new Date(String(row.LockedUntil)) : null,
    isActive: Boolean(row.IsActive),
  };
}

function locked(account: AccountRecord): boolean {
  return Boolean(account.lockedUntil && account.lockedUntil.getTime() > Date.now());
}

async function lookupWithProcedure(email: string): Promise<AccountRecord | null> {
  const request = (await getSqlPool()).request();
  request.input("Email", sql.NVarChar(254), email);
  const result = await request.execute("dbo.AppUser_LoginLookup");
  return accountFromRow(result.recordset?.[0] as Record<string, unknown> | undefined);
}

async function recordWithProcedure(id: number, succeeded: boolean): Promise<void> {
  const request = (await getSqlPool()).request();
  request.input("AppUserID", sql.Int, id);
  request.input("Succeeded", sql.Bit, succeeded);
  await request.execute("dbo.AppUser_RecordLogin");
}

async function lookupInline(email: string): Promise<AccountRecord | null> {
  const request = (await getSqlPool()).request();
  request.input("email", sql.NVarChar(254), email);
  const result = await request.query(`
    SELECT TOP (1) AppUserID, NormalizedEmail, PasswordSalt, PasswordHash,
           FailedAttempts, LockedUntil, IsActive
    FROM dbo.AppUser
    WHERE NormalizedEmail = @email;`);
  return accountFromRow(result.recordset?.[0] as Record<string, unknown> | undefined);
}

async function recordInline(id: number, succeeded: boolean): Promise<void> {
  const request = (await getSqlPool()).request();
  request.input("appUserId", sql.Int, id);
  request.input("succeeded", sql.Bit, succeeded);
  await request.query(`
    DECLARE @now datetime2(0) = SYSUTCDATETIME();
    UPDATE dbo.AppUser
    SET FailedAttempts = CASE
          WHEN @succeeded = 1 OR (LockedUntil IS NOT NULL AND LockedUntil <= @now) THEN 0
          ELSE FailedAttempts + 1
        END,
        LockedUntil = CASE
          WHEN @succeeded = 1 THEN NULL
          WHEN (CASE WHEN LockedUntil IS NOT NULL AND LockedUntil <= @now THEN 0 ELSE FailedAttempts END) + 1 >= ${MAX_FAILED_ATTEMPTS}
            THEN DATEADD(MINUTE, 15, @now)
          ELSE NULL
        END,
        LastLoginAt = CASE WHEN @succeeded = 1 THEN @now ELSE LastLoginAt END
    WHERE AppUserID = @appUserId;`);
}

export async function authenticateAccount(mode: DataAccessMode, email: string, password: string): Promise<AuthenticatedUser | null> {
  const normalizedEmail = normalizeEmail(email);
  const account = mode === "inline" ? await lookupInline(normalizedEmail) : await lookupWithProcedure(normalizedEmail);

  if (!account) {
    await verifyWithDummy(password);
    return null;
  }

  if (!account.isActive || locked(account)) {
    await verifyPassword(password, account.salt, account.hash);
    return null;
  }

  const valid = await verifyPassword(password, account.salt, account.hash);
  if (!valid) {
    if (mode === "inline") await recordInline(account.id, false);
    else await recordWithProcedure(account.id, false);
    return null;
  }

  if (mode === "inline") await recordInline(account.id, true);
  else await recordWithProcedure(account.id, true);
  return { id: account.id, email: account.email };
}
