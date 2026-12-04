import { NextRequest, NextResponse } from "next/server";
import { normalizeAppleShortcutPayload } from "@/lib/health-merger";
import { getSleepRepository } from "@/lib/store";
import type { AppleShortcutIngestPayload } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext, sanitizeVisitorId } from "@/lib/visitor";

function extractIncomingToken(request: NextRequest): string | null {
  const headerToken = request.headers.get("x-sleep-token")?.trim();
  if (headerToken) return headerToken;

  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, "").trim();
  }

  const queryToken = request.nextUrl.searchParams.get("token")?.trim();
  return queryToken || null;
}

export async function GET(request: NextRequest) {
  const rawUid = request.nextUrl.searchParams.get("uid");
  if (rawUid !== null && !sanitizeVisitorId(rawUid)) {
    return NextResponse.json({ error: "无效的 uid 参数" }, { status: 400 });
  }
  const incomingToken = extractIncomingToken(request);
  const visitor = resolveVisitorContext(request, {
    webhookDefaultUser: incomingToken !== null,
  });
  const repo = getSleepRepository(visitor.userId);
  const profile = await repo.getProfile();

  if (incomingToken !== null && incomingToken !== profile.shortcutToken) {
    return NextResponse.json({ error: "无效的快捷指令 Token" }, { status: 401 });
  }

  const sessions = await repo.listSleepSessions();
  return attachVisitorCookie(
    NextResponse.json({
      sessions,
      latestSession: sessions[0] ?? null,
      count: sessions.length,
    }),
    visitor,
  );
}

export async function POST(request: NextRequest) {
  try {
    const rawUid = request.nextUrl.searchParams.get("uid");
    if (rawUid !== null && !sanitizeVisitorId(rawUid)) {
      return NextResponse.json({ error: "无效的 uid 参数" }, { status: 400 });
    }
    const visitor = resolveVisitorContext(request, { webhookDefaultUser: true });
    const repo = getSleepRepository(visitor.userId);
    const profile = await repo.getProfile();
    const incomingToken = extractIncomingToken(request);

    if (!incomingToken || incomingToken !== profile.shortcutToken) {
      return NextResponse.json(
        { error: "未授权：请在请求头 x-sleep-token 或 ?token= 中提供正确的快捷指令令牌" },
        { status: 401 },
      );
    }

    const body = (await request.json()) as AppleShortcutIngestPayload;
    const session = normalizeAppleShortcutPayload(body);
    const saved = await repo.upsertSleepSession(session);

    return NextResponse.json({
      ok: true,
      session: saved,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Apple 健康数据解析失败" },
      { status: 400 },
    );
  }
}
