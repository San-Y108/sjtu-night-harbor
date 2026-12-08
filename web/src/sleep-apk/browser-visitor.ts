import { randomBytes } from "./browser-crypto";
import type { NextRequest, NextResponse } from "./browser-next-server";

export const VISITOR_COOKIE_NAME = "nh_uid";
export const DEFAULT_USER_ID = "android-local";

const DEVICE_UID_STORAGE_KEY = "wanan_device_uid_v1";
const VALID_VISITOR_RE = /^[a-zA-Z0-9_-]{4,64}$/;

let cachedDeviceUid: string | null = null;

export function isVercelRuntime(): boolean {
  return false;
}

export function sanitizeVisitorId(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return VALID_VISITOR_RE.test(trimmed) ? trimmed : null;
}

export function getOrCreateDeviceVisitorId(): string {
  if (cachedDeviceUid) {
    return cachedDeviceUid;
  }

  if (typeof window !== "undefined") {
    try {
      const stored = sanitizeVisitorId(window.localStorage.getItem(DEVICE_UID_STORAGE_KEY));
      if (stored) {
        cachedDeviceUid = stored;
        return stored;
      }
    } catch {
      // Ignore storage access errors in restricted WebViews.
    }
  }

  const generated = `apk_${randomBytes(8).toString("hex")}`;
  cachedDeviceUid = generated;

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DEVICE_UID_STORAGE_KEY, generated);
    } catch {
      // Ignore storage write errors.
    }
  }

  return generated;
}

export interface VisitorResolution {
  userId: string;
  setCookieValue: string | null;
  isHttps: boolean;
}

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

  const deviceUid = getOrCreateDeviceVisitorId();
  if (options?.webhookDefaultUser) {
    return { userId: deviceUid || DEFAULT_USER_ID, setCookieValue: null, isHttps };
  }

  return { userId: deviceUid || DEFAULT_USER_ID, setCookieValue: null, isHttps };
}

export function attachVisitorCookie<T extends NextResponse>(
  response: T,
  visitor: VisitorResolution,
): T {
  void visitor;
  return response;
}
