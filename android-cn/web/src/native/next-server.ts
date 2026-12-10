export class NextRequest extends Request {
  get nextUrl() { return new URL(this.url); }
}
export class NextResponse extends Response {
  static json(value: unknown, options: ResponseInit = {}) {
    return new NextResponse(JSON.stringify(value), { ...options, headers: { "Content-Type": "application/json; charset=utf-8", ...options.headers } });
  }
}
