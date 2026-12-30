import "server-only";
import { randomBytes, scrypt as nodeScrypt, scryptSync, timingSafeEqual } from "node:crypto";

export const PASSWORD_SALT_BYTES = 16;
export const PASSWORD_HASH_BYTES = 64;
const SCRYPT_OPTIONS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;

// A fixed dummy verifier keeps unknown-account login work comparable without exposing whether an email exists.
const DUMMY_SALT = Buffer.alloc(PASSWORD_SALT_BYTES, 0x5a);
const DUMMY_HASH = Buffer.alloc(PASSWORD_HASH_BYTES, 0xa5);

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validateLoginCredentials(email: unknown, password: unknown): { email: string; password: string } {
  if (typeof email !== "string" || email.trim().length < 3 || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new Error("Enter a valid email address and password.");
  }
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    throw new Error("Enter a valid email address and password.");
  }
  return { email: normalizeEmail(email), password };
}

export async function derivePasswordHash(password: string, salt: Buffer): Promise<Buffer> {
  return await new Promise<Buffer>((resolve, reject) => {
    nodeScrypt(password, salt, PASSWORD_HASH_BYTES, SCRYPT_OPTIONS, (error, derived) => {
      if (error) reject(error);
      else resolve(derived);
    });
  });
}

export async function verifyPassword(password: string, salt: Buffer, expectedHash: Buffer): Promise<boolean> {
  const derived = await derivePasswordHash(password, salt);
  return derived.length === expectedHash.length && timingSafeEqual(derived, expectedHash);
}

export async function verifyWithDummy(password: string): Promise<void> {
  await derivePasswordHash(password, DUMMY_SALT);
  timingSafeEqual(DUMMY_HASH, DUMMY_HASH);
}

export function createPasswordVerifier(password: string): { salt: Buffer; hash: Buffer } {
  const salt = randomBytes(PASSWORD_SALT_BYTES);
  const hash = scryptSync(password, salt, PASSWORD_HASH_BYTES, SCRYPT_OPTIONS);
  return { salt, hash };
}
