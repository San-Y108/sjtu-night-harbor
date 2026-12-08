// Lightweight browser-side NextRequest / NextResponse shim for offline Android API execution.

export interface CookieEntry {
  name: string;
  value: string;
}

export interface ResponseCookieInput {
  name: string;
  value: string;
  path?: string;
  maxAge?: number;
  sameSite?: "lax" | "strict" | "none" | boolean;
  httpOnly?: boolean;
  secure?: boolean;
}

class RequestCookieStore {
  private readonly map = new Map<string, string>();

  constructor(cookieHeader: string | null) {
    if (!cookieHeader) return;
    const parts = cookieHeader.split(";");
    for (const part of parts) {
      const idx = part.indexOf("=");
      if (idx <= 0) continue;
      const name = part.slice(0, idx).trim();
      const rawVal = part.slice(idx + 1).trim();
      if (!name) continue;
      try {
        this.map.set(name, decodeURIComponent(rawVal));
      } catch {
        this.map.set(name, rawVal);
      }
    }
  }

  get(name: string): CookieEntry | undefined {
    const value = this.map.get(name);
    return value === undefined ? undefined : { name, value };
  }

  has(name: string): boolean {
    return this.map.has(name);
  }

  getAll(): CookieEntry[] {
    return Array.from(this.map.entries()).map(([name, value]) => ({ name, value }));
  }
}

class ResponseCookieStore {
  private readonly map = new Map<string, CookieEntry>();
  private readonly headers: Headers;

  constructor(headers: Headers) {
    this.headers = headers;
  }

  set(
    nameOrCookie: string | ResponseCookieInput,
    value?: string,
    options?: Omit<ResponseCookieInput, "name" | "value">,
  ): this {
    const cookie: ResponseCookieInput =
      typeof nameOrCookie === "string"
        ? { name: nameOrCookie, value: value ?? "", ...(options ?? {}) }
        : nameOrCookie;
    this.map.set(cookie.name, { name: cookie.name, value: cookie.value });
    const parts = [`${cookie.name}=${encodeURIComponent(cookie.value)}`];
    if (cookie.path) parts.push(`Path=${cookie.path}`);
    if (typeof cookie.maxAge === "number") parts.push(`Max-Age=${Math.floor(cookie.maxAge)}`);
    if (cookie.sameSite && cookie.sameSite !== true) {
      parts.push(`SameSite=${cookie.sameSite}`);
    }
    if (cookie.httpOnly) parts.push("HttpOnly");
    if (cookie.secure) parts.push("Secure");
    try {
      this.headers.append("set-cookie", parts.join("; "));
    } catch {
      // Ignore restricted header errors in sandboxed WebViews.
    }
    return this;
  }

  get(name: string): CookieEntry | undefined {
    return this.map.get(name);
  }

  delete(name: string): this {
    this.map.delete(name);
    return this;
  }

  getAll(): CookieEntry[] {
    return Array.from(this.map.values());
  }
}

function getFallbackOrigin(): string {
  if (typeof globalThis.location !== "undefined" && globalThis.location?.origin) {
    const origin = globalThis.location.origin;
    if (origin && origin !== "null") return origin;
  }
  return "https://appassets.androidplatform.net";
}

export interface BrowserNextRequestInit {
  method?: string;
  headers?: HeadersInit;
  body?: string | null;
}

export class NextRequest {
  readonly url: string;
  readonly nextUrl: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly cookies: RequestCookieStore;
  private readonly bodyText: string;

  constructor(input: string | URL, init: BrowserNextRequestInit = {}) {
    const parsed = input instanceof URL ? new URL(input.toString()) : new URL(input, getFallbackOrigin());
    this.nextUrl = parsed;
    this.url = parsed.toString();
    this.method = (init.method || "GET").toUpperCase();
    this.headers = new Headers(init.headers);
    this.cookies = new RequestCookieStore(this.headers.get("cookie"));
    this.bodyText = typeof init.body === "string" ? init.body : "";
  }

  async text(): Promise<string> {
    return this.bodyText;
  }

  async json(): Promise<unknown> {
    if (!this.bodyText) {
      throw new SyntaxError("Empty JSON request body");
    }
    return JSON.parse(this.bodyText);
  }
}

export class NextResponse extends Response {
  readonly cookies: ResponseCookieStore;

  constructor(body?: BodyInit | null, init?: ResponseInit) {
    super(body ?? null, init);
    this.cookies = new ResponseCookieStore(this.headers);
  }

  static json(data: unknown, init: ResponseInit = {}): NextResponse {
    const headers = new Headers(init.headers);
    if (!headers.has("content-type")) {
      headers.set("content-type", "application/json; charset=utf-8");
    }
    return new NextResponse(JSON.stringify(data), {
      ...init,
      status: init.status ?? 200,
      headers,
    });
  }

  static redirect(url: string | URL, init?: number | ResponseInit): NextResponse {
    const status = typeof init === "number" ? init : init?.status ?? 307;
    const headers = new Headers(typeof init === "number" ? undefined : init?.headers);
    headers.set("location", url instanceof URL ? url.toString() : String(url));
    return new NextResponse(null, {
      ...(typeof init === "number" ? {} : init),
      status,
      headers,
    });
  }
}
