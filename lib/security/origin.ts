import "server-only";
import type { NextRequest } from "next/server";

function firstForwarded(value: string | null): string | null {
  return value?.split(",", 1)[0]?.trim() || null;
}

export function isSameOriginBrowserRequest(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin || request.headers.get("sec-fetch-site") !== "same-origin") return false;
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.origin !== origin || parsedOrigin.username || parsedOrigin.password) return false;

    // Manus Preview and published hosting terminate public HTTPS at a proxy. Use
    // the forwarded public origin when present; request.nextUrl.origin can be the
    // private 0.0.0.0:<port> listener and is not the browser-visible origin.
    const forwardedHost = firstForwarded(request.headers.get("x-forwarded-host"));
    const host = forwardedHost ?? request.headers.get("host")?.trim();
    const forwardedProtocol = firstForwarded(request.headers.get("x-forwarded-proto"));
    const protocol = forwardedProtocol ?? request.nextUrl.protocol.replace(/:$/, "");
    if (!host || (protocol !== "http" && protocol !== "https")) return false;

    const expectedOrigin = new URL(`${protocol}://${host}`).origin;
    return parsedOrigin.origin === expectedOrigin;
  } catch {
    return false;
  }
}
