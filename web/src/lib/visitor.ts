import { randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

export const VISITOR_COOKIE_NAME = "nh_uid";
export const DEFAULT_USER_ID = "sjtu_default_user";

const VALID_VISITOR_RE = /^[a-zA-Z0-9_-]{4,64}$/;

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === "1";
}

export function sanitizeVisitorId(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return VALID_VISITOR_RE.test(trimmed) ? trimmed : null;
}

export interface VisitorResolution {
  userId: string;
  setCookieValue: string | null;
  isHttps: boolean;
}

/**
 * Resolve the isolated visitor/user ID for an incoming API request.
 * - On Vercel (VERCEL=1): isolates browser visitors via anonymous `nh_uid` cookie;
 *   token-authenticated webhooks default to `sjtu_default_user` unless `?uid=` is specified.
 * - On localhost: defaults to `sjtu_default_user` so Mac + iPhone LAN preview share one personal store.
 */
export function resolveVisitorContext(
  request: NextRequest,
  options?: { webhookDefaultUser?: boolean },
): VisitorResolution {
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  const queryUid = sanitizeVisitorId(request.nextUrl.searchParams.get("uid"));
  if (queryUid) {
    return { userId: queryUid, setCookieValue: null, isHttps };
  }

  if (!isVercelRuntime()) {
    return { userId: DEFAULT_USER_ID, setCookieValue: null, isHttps };
  }

  const cookieUid = sanitizeVisitorId(request.cookies.get(VISITOR_COOKIE_NAME)?.value);
  if (cookieUid) {
    return { userId: cookieUid, setCookieValue: null, isHttps };
  }

  if (options?.webhookDefaultUser) {
    return { userId: DEFAULT_USER_ID, setCookieValue: null, isHttps };
  }

  const freshUid = `nh_${randomBytes(12).toString("hex")}`;
  return { userId: freshUid, setCookieValue: freshUid, isHttps };
}

export function attachVisitorCookie<T extends NextResponse>(
  response: T,
  visitor: VisitorResolution,
): T {
  if (!visitor.setCookieValue) return response;
  response.cookies.set({
    name: VISITOR_COOKIE_NAME,
    value: visitor.setCookieValue,
    path: "/",
    maxAge: 31536000,
    sameSite: "lax",
    httpOnly: true,
    secure: visitor.isHttps,
  });
  return response;
}
