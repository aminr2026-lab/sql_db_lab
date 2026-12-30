import { NextRequest, NextResponse } from "next/server";

const encoder = new TextEncoder();
const sessionCookie = "staffsql_session";
const sqlKeys = ["SQL_SERVER", "SQL_DATABASE", "SQL_USER", "SQL_PASSWORD"] as const;

function sqlState(): "missing" | "partial" | "ready" {
  const count = sqlKeys.filter((key) => Boolean(process.env[key]?.trim())).length;
  return count === 0 ? "missing" : count === sqlKeys.length ? "ready" : "partial";
}

function sessionReady(): boolean {
  return Boolean(process.env.STAFFSQL_SESSION_SECRET && Buffer.byteLength(process.env.STAFFSQL_SESSION_SECRET, "utf8") >= 32);
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function redirectToLogin(query: URLSearchParams): NextResponse {
  const suffix = query.toString();
  return new NextResponse(null, { status: 307, headers: { Location: `/login${suffix ? `?${suffix}` : ""}` } });
}

async function validSession(token: string | undefined): Promise<boolean> {
  const secret = process.env.STAFFSQL_SESSION_SECRET;
  if (!token || !secret || !sessionReady()) return false;
  const [headerPart, payloadPart, signaturePart, extra] = token.split(".");
  if (!headerPart || !payloadPart || !signaturePart || extra) return false;
  try {
    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(headerPart))) as { alg?: string; typ?: string };
    const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(payloadPart))) as { sub?: number; email?: string; exp?: number };
    const subject = claims.sub;
    if (header.alg !== "HS256" || header.typ !== "JWT" || typeof subject !== "number" || !Number.isSafeInteger(subject) || subject < 1 || typeof claims.email !== "string" || !claims.email || typeof claims.exp !== "number" || claims.exp <= Math.floor(Date.now() / 1000)) return false;
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const signatureBytes = decodeBase64Url(signaturePart);
    const signatureBuffer = new ArrayBuffer(signatureBytes.byteLength);
    new Uint8Array(signatureBuffer).set(signatureBytes);
    return await crypto.subtle.verify("HMAC", key, signatureBuffer, encoder.encode(`${headerPart}.${payloadPart}`));
  } catch {
    return false;
  }
}

function sameOriginMutation(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (!origin || fetchSite !== "same-origin") return false;
  try {
    const parsed = new URL(origin);
    return !parsed.username && !parsed.password && parsed.origin === request.nextUrl.origin;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isLogin = pathname === "/api/auth/login";
  const isLogout = pathname === "/api/auth/logout";
  const isManagedApi = pathname.startsWith("/api/employees") || pathname.startsWith("/api/departments") || pathname.startsWith("/api/users") || pathname.startsWith("/api/audit") || pathname.startsWith("/api/settings/") || pathname.startsWith("/api/sql-studio/") || pathname === "/api/database-seed-sync";
  const isProtectedPage = pathname === "/" || pathname === "/sql" || pathname === "/users" || pathname === "/audit" || pathname === "/settings";
  const isApi = pathname.startsWith("/api/");
  const isConnectionStatus = pathname === "/api/database-status" && request.method === "GET";
  const state = sqlState();
  const mutating = isLogin || isLogout || (isManagedApi && ["POST", "PATCH", "PUT", "DELETE"].includes(request.method));
  const newMutation = (pathname.startsWith("/api/settings/") || pathname.startsWith("/api/sql-studio/") || pathname === "/api/database-seed-sync") && ["POST", "PUT", "DELETE"].includes(request.method);

  if ((state !== "missing" && mutating || newMutation) && !sameOriginMutation(request)) {
    return NextResponse.json({ error: "A same-origin browser request is required for this operation." }, { status: 403 });
  }
  if (isLogin || isLogout || state === "missing") return NextResponse.next();
  if (state === "partial" || !sessionReady()) {
    if (isConnectionStatus) return NextResponse.next();
    if (isApi) return NextResponse.json({ error: "Live SQL Server access is locked until the database and session configuration is complete." }, { status: 503 });
    if (pathname === "/sql") return NextResponse.next();
    if (isProtectedPage) return redirectToLogin(new URLSearchParams({ setup: "required" }));
    return NextResponse.next();
  }
  if (await validSession(request.cookies.get(sessionCookie)?.value)) return NextResponse.next();
  if (isApi) return NextResponse.json({ error: "Sign-in is required for live employee data." }, { status: 401 });
  if (isProtectedPage) return redirectToLogin(new URLSearchParams({ next: `${pathname}${request.nextUrl.search}` }));
  return NextResponse.next();
}

export const config = { matcher: ["/", "/login", "/sql", "/users", "/audit", "/settings", "/api/database-status", "/api/audit/:path*", "/api/employees/:path*", "/api/departments/:path*", "/api/users/:path*", "/api/settings/:path*", "/api/sql-studio/:path*", "/api/database-seed-sync", "/api/auth/login", "/api/auth/logout"] };
