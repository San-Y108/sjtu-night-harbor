import { NextRequest, NextResponse } from "next/server";
import { buildTomorrowTimeBlocks, getTomorrowDateStr } from "@/lib/day-planner";
import { resolveRequestLocale } from "@/lib/i18n";
import { computeInsightsAnalytics } from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import type { TimeBlockRecommendation } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

function sanitizeBlocksForDate(
  raw: TimeBlockRecommendation[],
  date: string,
): TimeBlockRecommendation[] {
  return raw
    .filter(
      (b) =>
        b &&
        typeof b.id === "string" &&
        typeof b.title === "string" &&
        typeof b.startHHmm === "string" &&
        typeof b.endHHmm === "string",
    )
    .map((b) => ({
      ...b,
      date,
      accepted: Boolean(b.accepted),
    }));
}

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const now = new Date();
  const rawSnapshot = await repo.getSnapshot();
  const locale = resolveRequestLocale(request, rawSnapshot.profile);
  const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
  const date = getTomorrowDateStr(now);
  const blocks = buildTomorrowTimeBlocks(snapshot, now, locale);
  const insights = computeInsightsAnalytics(snapshot, now, locale);

  return attachVisitorCookie(
    NextResponse.json({
      date,
      blocks,
      insights,
    }),
    visitor,
  );
}

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json().catch(() => ({}))) as {
      action?: "accept_all" | "toggle_block" | "regenerate";
      blockId?: string;
      blocks?: TimeBlockRecommendation[];
    };

    const action = body.action;
    if (action !== "accept_all" && action !== "toggle_block" && action !== "regenerate") {
      return NextResponse.json(
        { error: "请提供有效的 action: accept_all | toggle_block | regenerate" },
        { status: 400 },
      );
    }

    const repo = getSleepRepository(visitor.userId);
    const now = new Date();
    const date = getTomorrowDateStr(now);
    const initialRaw = await repo.getSnapshot();
    const locale = resolveRequestLocale(request, initialRaw.profile);

    if (action === "regenerate") {
      const updatedRaw = await repo.clearPlannerBlocks(date);
      const snapshot = localizeSnapshotForLocale(updatedRaw, locale, now);
      const blocks = buildTomorrowTimeBlocks(snapshot, now, locale);
      const insights = computeInsightsAnalytics(snapshot, now, locale);
      return attachVisitorCookie(
        NextResponse.json({
          ok: true,
          date,
          blocks,
          deadlines: snapshot.deadlines,
          insights,
        }),
        visitor,
      );
    }

    const initialSnapshot = localizeSnapshotForLocale(initialRaw, locale, now);
    const currentBlocks =
      Array.isArray(body.blocks) && body.blocks.length > 0
        ? sanitizeBlocksForDate(body.blocks, date)
        : buildTomorrowTimeBlocks(initialSnapshot, now, locale);

    let nextBlocks: TimeBlockRecommendation[];
    if (action === "accept_all") {
      nextBlocks = currentBlocks.map((b) => ({ ...b, date, accepted: true }));
    } else {
      const targetId = typeof body.blockId === "string" ? body.blockId.trim() : "";
      if (!targetId) {
        return NextResponse.json({ error: "缺少要切换的 blockId" }, { status: 400 });
      }
      if (!currentBlocks.some((b) => b.id === targetId)) {
        return NextResponse.json({ error: "未找到对应时间块" }, { status: 404 });
      }
      nextBlocks = currentBlocks.map((b) =>
        b.id === targetId ? { ...b, date, accepted: !b.accepted } : { ...b, date },
      );
    }

    const nowIso = now.toISOString();
    const deadlinePatches = nextBlocks
      .filter((b): b is TimeBlockRecommendation & { deadlineId: string } =>
        Boolean(b.deadlineId && b.accepted),
      )
      .map((b) => ({
        id: b.deadlineId,
        status: "parked" as const,
        parkedSlot: `${b.date} ${b.startHHmm}-${b.endHHmm}`,
        sealedAt: nowIso,
      }));

    const savedRaw = await repo.savePlannerBlocks(date, nextBlocks, deadlinePatches);
    const savedSnapshot = localizeSnapshotForLocale(savedRaw, locale, now);
    const blocks = buildTomorrowTimeBlocks(savedSnapshot, now, locale);
    const insights = computeInsightsAnalytics(savedSnapshot, now, locale);

    return attachVisitorCookie(
      NextResponse.json({
        ok: true,
        date,
        blocks,
        deadlines: savedSnapshot.deadlines,
        insights,
      }),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "更新明日精力排期失败" },
      { status: 400 },
    );
  }
}
