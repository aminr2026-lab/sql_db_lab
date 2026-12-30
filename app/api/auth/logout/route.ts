import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, sessionCookieContext } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const cookieContext = sessionCookieContext(request.headers.get("origin"), request.headers.get("sec-fetch-site"));
  if (!cookieContext) return NextResponse.json({ error: "A same-origin browser request is required for sign-out." }, { status: 403 });
  const response = NextResponse.json({ authenticated: false }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(SESSION_COOKIE_NAME, "", { httpOnly: true, secure: cookieContext.secure, sameSite: cookieContext.sameSite, path: "/", maxAge: 0 });
  return response;
}
