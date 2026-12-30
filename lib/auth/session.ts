import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "staffsql_session";
export const SESSION_TTL_SECONDS = 60 * 60;

export type SessionUser = { id: number; email: string };

type SessionClaims = { sub: number; email: string; iat: number; exp: number };

export function sessionSecretConfigured(): boolean {
  const secret = process.env.STAFFSQL_SESSION_SECRET;
  return Boolean(secret && Buffer.byteLength(secret, "utf8") >= 32);
}

function secret(): string {
  const value = process.env.STAFFSQL_SESSION_SECRET;
  if (!value || Buffer.byteLength(value, "utf8") < 32) throw new Error("STAFFSQL_SESSION_SECRET must contain at least 32 random bytes.");
  return value;
}

function sign(input: string): string {
  return createHmac("sha256", secret()).update(input).digest("base64url");
}

export function issueSessionToken(user: SessionUser): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: user.id, email: user.email.trim().toLowerCase(), iat: now, exp: now + SESSION_TTL_SECONDS })).toString("base64url");
  const signingInput = `${header}.${payload}`;
  return `${signingInput}.${sign(signingInput)}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token || !sessionSecretConfigured()) return null;
  const [headerPart, payloadPart, signaturePart, extra] = token.split(".");
  if (!headerPart || !payloadPart || !signaturePart || extra) return null;
  try {
    const expected = Buffer.from(sign(`${headerPart}.${payloadPart}`), "base64url");
    const supplied = Buffer.from(signaturePart, "base64url");
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
    const header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8")) as { alg?: string; typ?: string };
    const claims = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8")) as Partial<SessionClaims>;
    const subject = claims.sub;
    if (header.alg !== "HS256" || header.typ !== "JWT" || typeof subject !== "number" || !Number.isSafeInteger(subject) || subject < 1 || typeof claims.email !== "string" || !claims.email || typeof claims.exp !== "number" || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return { id: subject, email: claims.email.toLowerCase() };
  } catch {
    return null;
  }
}

export function sessionCookieContext(originHeader: string | null, fetchSite: string | null): { secure: boolean; sameSite: "none" | "lax" } | null {
  if (!originHeader || fetchSite !== "same-origin") return null;
  try {
    const origin = new URL(originHeader);
    if (origin.origin !== originHeader || origin.username || origin.password) return null;
    if (origin.protocol === "https:") return { secure: true, sameSite: "none" };
    if (origin.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)) return { secure: false, sameSite: "lax" };
    return null;
  } catch {
    return null;
  }
}
