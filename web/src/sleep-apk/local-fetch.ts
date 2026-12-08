import { NextRequest } from "next/server";
import * as androidApkRoute from "@/app/api/sleep-app/android-apk/route";
import * as ddlImportRoute from "@/app/api/sleep-app/ddl/import/route";
import * as ddlRoute from "@/app/api/sleep-app/ddl/route";
import * as planRoute from "@/app/api/sleep-app/plan/route";
import * as alarmIcsRoute from "@/app/api/sleep-app/push/alarm.ics/route";
import * as pushTestRoute from "@/app/api/sleep-app/push/test/route";
import * as researchExportRoute from "@/app/api/sleep-app/research-export/route";
import * as settingsRoute from "@/app/api/sleep-app/settings/route";
import * as stateRoute from "@/app/api/sleep-app/state/route";
import * as wearablesIngestRoute from "@/app/api/sleep-app/wearables/ingest/route";
import * as winddownRoute from "@/app/api/sleep-app/winddown/route";
import type { WananNativeHttpResult } from "@/lib/sleep-app/haptics";

type RouteHandler = (request: NextRequest) => Promise<Response> | Response;

interface RouteEntry {
  GET?: RouteHandler;
  POST?: RouteHandler;
}

const LOCAL_ROUTES: Record<string, RouteEntry> = {
  "/api/sleep-app/state": { GET: stateRoute.GET },
  "/api/sleep-app/plan": { POST: planRoute.POST },
  "/api/sleep-app/winddown": { POST: winddownRoute.POST },
  "/api/sleep-app/ddl": { POST: ddlRoute.POST },
  "/api/sleep-app/ddl/import": { POST: ddlImportRoute.POST },
  "/api/sleep-app/wearables/ingest": { POST: wearablesIngestRoute.POST },
  "/api/sleep-app/push/test": { POST: pushTestRoute.POST },
  "/api/sleep-app/push/alarm.ics": { GET: alarmIcsRoute.GET },
  "/api/sleep-app/settings": { POST: settingsRoute.POST },
  "/api/sleep-app/research-export": { GET: researchExportRoute.GET },
  "/api/sleep-app/android-apk": { GET: androidApkRoute.GET },
};

const NATIVE_REQUEST_TIMEOUT_MS = 20_000;
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

interface PendingNativeRequest {
  resolve: (response: Response) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
  cleanupAbort?: () => void;
}

const pendingNativeRequests = new Map<string, PendingNativeRequest>();
let nativeReqSeq = 0;
let routeQueue: Promise<void> = Promise.resolve();
let installed = false;

function ensureAbortSignalTimeoutPolyfill(): void {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout !== "function") {
    try {
      Object.defineProperty(AbortSignal, "timeout", {
        configurable: true,
        writable: true,
        value(ms: number): AbortSignal {
          const controller = new AbortController();
          globalThis.setTimeout(() => {
            controller.abort(new Error("Request timed out"));
          }, Math.max(0, ms));
          return controller.signal;
        },
      });
    } catch {
      // Ignore non-configurable AbortSignal environments.
    }
  }
}

function enqueueLocalRoute<T>(task: () => Promise<T>): Promise<T> {
  const run = routeQueue.then(task, task);
  routeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function getBaseOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null") {
    return window.location.origin;
  }
  return "https://appassets.androidplatform.net";
}

function jsonErrorResponse(status: number, error: string): Response {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

async function serializeBody(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  method: string,
): Promise<string> {
  if (method === "GET" || method === "HEAD") {
    return "";
  }
  const rawBody = init?.body;
  if (rawBody !== undefined && rawBody !== null) {
    if (typeof rawBody === "string") return rawBody;
    if (rawBody instanceof URLSearchParams) return rawBody.toString();
    if (typeof Blob !== "undefined" && rawBody instanceof Blob) return rawBody.text();
    if (rawBody instanceof ArrayBuffer) {
      return new TextDecoder("utf-8").decode(new Uint8Array(rawBody));
    }
    if (ArrayBuffer.isView(rawBody)) {
      return new TextDecoder("utf-8").decode(
        new Uint8Array(rawBody.buffer, rawBody.byteOffset, rawBody.byteLength),
      );
    }
    return String(rawBody);
  }
  if (typeof Request !== "undefined" && input instanceof Request) {
    try {
      return await input.clone().text();
    } catch {
      return "";
    }
  }
  return "";
}

function mergeHeaders(input: RequestInfo | URL, init: RequestInit | undefined): Headers {
  const headers = new Headers();
  if (typeof Request !== "undefined" && input instanceof Request) {
    input.headers.forEach((value, key) => {
      headers.set(key, value);
    });
  }
  if (init?.headers) {
    new Headers(init.headers).forEach((value, key) => {
      headers.set(key, value);
    });
  }
  return headers;
}

function headersToPlainObject(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function settleNativeResult(reqId: string, payload: string | WananNativeHttpResult): void {
  const entry = pendingNativeRequests.get(reqId);
  if (!entry) return;
  pendingNativeRequests.delete(reqId);
  globalThis.clearTimeout(entry.timer);
  entry.cleanupAbort?.();

  let parsed: WananNativeHttpResult;
  if (typeof payload === "string") {
    try {
      parsed = JSON.parse(payload) as WananNativeHttpResult;
    } catch {
      entry.reject(new Error("Invalid JSON payload from native network bridge"));
      return;
    }
  } else if (payload && typeof payload === "object") {
    parsed = payload;
  } else {
    entry.reject(new Error("Empty payload from native network bridge"));
    return;
  }

  const rawStatus = typeof parsed.status === "number" && Number.isFinite(parsed.status)
    ? Math.floor(parsed.status)
    : undefined;

  if (parsed.error && (!rawStatus || rawStatus <= 0)) {
    entry.reject(new Error(String(parsed.error)));
    return;
  }

  const status = rawStatus ?? (parsed.ok === false ? 502 : 200);
  if (status < 200 || status > 599) {
    entry.reject(new Error(parsed.error ? String(parsed.error) : `Native HTTP error (${status})`));
    return;
  }

  const responseHeaders = new Headers();
  if (parsed.headers && typeof parsed.headers === "object") {
    for (const [key, value] of Object.entries(parsed.headers)) {
      if (typeof value === "string") {
        try {
          responseHeaders.set(key, value);
        } catch {
          // Ignore disallowed header names.
        }
      }
    }
  }

  const bodyText =
    typeof parsed.body === "string"
      ? parsed.body
      : typeof parsed.text === "string"
        ? parsed.text
        : "";

  const responseBody = NULL_BODY_STATUSES.has(status) ? null : bodyText;
  entry.resolve(
    new Response(responseBody, {
      status,
      statusText: typeof parsed.statusText === "string" ? parsed.statusText : "",
      headers: responseHeaders,
    }),
  );
}

function sendViaNativeBridge(
  url: string,
  method: string,
  headers: Headers,
  body: string,
  signal?: AbortSignal | null,
): Promise<Response> {
  const nativeRequest = window.WananNative?.request;
  if (typeof nativeRequest !== "function") {
    return Promise.reject(new Error("Native network bridge is unavailable"));
  }

  if (signal?.aborted) {
    return Promise.reject(new Error("Request aborted"));
  }

  const reqId = `req_${Date.now()}_${++nativeReqSeq}`;

  return new Promise<Response>((resolve, reject) => {
    const timer = globalThis.setTimeout(() => {
      const pending = pendingNativeRequests.get(reqId);
      if (!pending) return;
      pendingNativeRequests.delete(reqId);
      pending.cleanupAbort?.();
      reject(new Error("外网请求超时（20 秒），请检查网络后重试"));
    }, NATIVE_REQUEST_TIMEOUT_MS);

    let cleanupAbort: (() => void) | undefined;
    if (signal) {
      const onAbort = () => {
        const pending = pendingNativeRequests.get(reqId);
        if (!pending) return;
        pendingNativeRequests.delete(reqId);
        globalThis.clearTimeout(pending.timer);
        reject(new Error("Request aborted"));
      };
      signal.addEventListener("abort", onAbort, { once: true });
      cleanupAbort = () => signal.removeEventListener("abort", onAbort);
    }

    pendingNativeRequests.set(reqId, {
      resolve,
      reject,
      timer,
      cleanupAbort,
    });

    try {
      nativeRequest.call(
        window.WananNative,
        reqId,
        url,
        method,
        JSON.stringify(headersToPlainObject(headers)),
        body,
      );
    } catch (err) {
      const pending = pendingNativeRequests.get(reqId);
      if (pending) {
        pendingNativeRequests.delete(reqId);
        globalThis.clearTimeout(pending.timer);
        pending.cleanupAbort?.();
      }
      reject(err instanceof Error ? err : new Error("Native request dispatch failed"));
    }
  });
}

async function dispatchLocalRoute(
  resolvedUrl: URL,
  method: string,
  headers: Headers,
  body: string,
): Promise<Response> {
  const normalizedPath = normalizePathname(resolvedUrl.pathname);
  const entry = LOCAL_ROUTES[normalizedPath];
  if (!entry) {
    return jsonErrorResponse(404, `未找到本地接口：${normalizedPath}`);
  }

  const handler = method === "GET" ? entry.GET : method === "POST" ? entry.POST : undefined;
  if (!handler) {
    return jsonErrorResponse(405, `不支持的请求方法：${method}`);
  }

  const init: { method: string; headers: Headers; body?: string } = {
    method,
    headers,
  };
  if (method !== "GET" && method !== "HEAD" && body) {
    init.body = body;
  }

  const nextReq = new NextRequest(resolvedUrl.toString(), init);
  try {
    return await handler(nextReq);
  } catch (err) {
    const message = err instanceof Error && err.message ? err.message : "本地离线引擎处理失败";
    return jsonErrorResponse(500, message);
  }
}

export function installLocalFetch(): void {
  if (typeof window === "undefined") return;
  ensureAbortSignalTimeoutPolyfill();

  window.WananResult = (reqId: string, payload: string | WananNativeHttpResult) => {
    settleNativeResult(reqId, payload);
  };

  if (installed) return;
  installed = true;

  const origFetch = window.fetch.bind(window);

  const wrappedFetch: typeof window.fetch = async (input, init) => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const baseOrigin = getBaseOrigin();

    let resolvedUrl: URL;
    try {
      resolvedUrl = new URL(rawUrl, baseOrigin);
    } catch {
      return origFetch(input, init);
    }

    const method = (
      init?.method ||
      (typeof Request !== "undefined" && input instanceof Request ? input.method : "GET")
    ).toUpperCase();

    const isSameOrigin = resolvedUrl.origin === baseOrigin;
    const normalizedPath = normalizePathname(resolvedUrl.pathname);

    // 1. Same-origin /api/sleep-app/* routes execute serially against real Wave 7 handlers.
    if (isSameOrigin && normalizedPath.startsWith("/api/sleep-app/")) {
      const headers = mergeHeaders(input, init);
      const body = await serializeBody(input, init, method);
      return enqueueLocalRoute(() => dispatchLocalRoute(resolvedUrl, method, headers, body));
    }

    // 2. External HTTPS calls (Canvas oc.sjtu.edu.cn, ntfy.sh, Bark) go through Android native bridge.
    if (
      !isSameOrigin &&
      resolvedUrl.protocol === "https:" &&
      typeof window.WananNative?.request === "function"
    ) {
      const headers = mergeHeaders(input, init);
      const body = await serializeBody(input, init, method);
      const signal =
        init?.signal ?? (typeof Request !== "undefined" && input instanceof Request ? input.signal : null);
      return sendViaNativeBridge(resolvedUrl.toString(), method, headers, body, signal);
    }

    return origFetch(input, init);
  };

  window.fetch = wrappedFetch;
  if (typeof globalThis !== "undefined" && globalThis.fetch !== wrappedFetch) {
    globalThis.fetch = wrappedFetch;
  }
}
