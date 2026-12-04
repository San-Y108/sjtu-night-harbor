import { NextRequest, NextResponse } from "next/server";
import {
  computeTomorrowClassAdvice,
  normalizeDelaPayload,
  readLocalDelaDatabase,
} from "@/lib/dela-bridge";
import { resolveRequestLocale } from "@/lib/i18n";
import { getSleepRepository } from "@/lib/store";
import type { DelaPushPayload } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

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

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      mode?: "local" | "push";
      payload?: DelaPushPayload;
    };

    const mode = body.mode === "push" || body.payload ? "push" : "local";
    const visitor = resolveVisitorContext(request, {
      webhookDefaultUser: mode === "push",
    });
    const repo = getSleepRepository(visitor.userId);
    const profile = await repo.getProfile();

    let rawPayload: DelaPushPayload;

    if (mode === "push") {
      const incomingToken = extractIncomingToken(request);
      if (!incomingToken || incomingToken !== profile.shortcutToken) {
        return NextResponse.json(
          { error: "未授权：请在 x-sleep-token / Bearer / ?token= 中提供有效令牌" },
          { status: 401 },
        );
      }
      if (!body.payload || typeof body.payload !== "object") {
        return NextResponse.json({ error: "push 模式需要提供有效的 payload 对象" }, { status: 400 });
      }
      rawPayload = body.payload;
    } else {
      const localRaw = readLocalDelaDatabase();
      if (!localRaw) {
        return attachVisitorCookie(
          NextResponse.json(
            {
              error:
                "未在本机检测到 Dela 数据库 (dela.db)，请确认已在 Mac 上运行 Dela，或使用 ios-kit/sync-from-dela.sh 推送",
            },
            { status: 404 },
          ),
          visitor,
        );
      }
      rawPayload = localRaw;
    }

    const now = new Date();
    const syncedAt = now.toISOString();
    const normalized = normalizeDelaPayload(rawPayload, now);
    const updated = await repo.replaceDelaData({
      deadlines: normalized.deadlines,
      lessons: normalized.lessons,
      morning8amDays: normalized.morning8amDays,
      semester: normalized.semester,
      syncedAt,
    });

    const locale = resolveRequestLocale(request, updated.profile);
    const tomorrowClassAdvice = computeTomorrowClassAdvice(
      updated.lessons,
      updated.profile,
      now,
      locale,
    );

    const response = NextResponse.json({
      ok: true,
      mode,
      semester: normalized.semester,
      syncedAt,
      counts: normalized.counts,
      morning8amDays: updated.profile.morning8amDays,
      tomorrowClassAdvice,
      deadlines: updated.deadlines,
      lessons: updated.lessons,
      profile: updated.profile,
    });
    return mode === "local" ? attachVisitorCookie(response, visitor) : response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Dela 数据同步失败" },
      { status: 400 },
    );
  }
}
