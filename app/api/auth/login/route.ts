import { NextRequest, NextResponse } from "next/server";
import { authenticateAccount } from "@/lib/auth/repository";
import { issueSessionToken, SESSION_COOKIE_NAME, sessionCookieContext } from "@/lib/auth/session";
import { sqlConfigurationState, sql } from "@/lib/db/sqlserver";
import { parseMode } from "@/lib/db/validation";
import { validateLoginCredentials } from "@/lib/auth/password";
import { checkRateLimit, clientAddress } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (sqlConfigurationState() !== "ready") {
    return NextResponse.json({ error: "Sign-in is unavailable until the SQL Server connection is fully configured." }, { status: 503 });
  }

  const cookieContext = sessionCookieContext(request.headers.get("origin"), request.headers.get("sec-fetch-site"));
  if (!cookieContext) return NextResponse.json({ error: "A same-origin browser request is required for sign-in." }, { status: 403 });

  const limit = checkRateLimit(`login:${clientAddress(request.headers)}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many sign-in attempts. Try again in a few minutes." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds), "Cache-Control": "no-store" } });
  }

  try {
    const body = await request.json() as { email?: unknown; password?: unknown; mode?: string };
    const credentials = validateLoginCredentials(body.email, body.password);
    const mode = parseMode(typeof body.mode === "string" ? body.mode : process.env.SQL_ACCESS_MODE ?? null);
    const user = await authenticateAccount(mode, credentials.email, credentials.password);
    if (!user) return NextResponse.json({ error: "The email or password is incorrect." }, { status: 401, headers: { "Cache-Control": "no-store" } });

    const response = NextResponse.json({ authenticated: true, user: { email: user.email }, mode }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(SESSION_COOKIE_NAME, issueSessionToken(user), { httpOnly: true, secure: cookieContext.secure, sameSite: cookieContext.sameSite, path: "/", maxAge: 60 * 60 });
    return response;
  } catch (error) {
    if (error instanceof Error && error.message === "Enter a valid email address and password.") return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[auth:login] SQL account authentication failed", error);
    return NextResponse.json({ error: "Sign-in could not be completed. Try again or contact the system operator." }, { status: 503 });
  }
}
