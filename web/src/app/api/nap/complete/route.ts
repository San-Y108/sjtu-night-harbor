import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { resolveRequestLocale } from "@/lib/i18n";
import {
  computeInsightsAnalytics,
  getShanghaiDateStr,
  getShanghaiHourMinute,
  getTodayCaffeineLogs,
  getTodayNapLogs,
  resolveShutdownSleepDate,
} from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import type { CaffeineLogEntry, NapDurationOption, NapLogEntry } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

function isValidNapDuration(val: unknown): val is NapDurationOption {
  return val === 20 || val === 26 || val === 90;
}

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const now = new Date();
  const rawSnapshot = await repo.getSnapshot();
  const locale = resolveRequestLocale(request, rawSnapshot.profile);
  const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
  const todayLogs = getTodayNapLogs(snapshot, now);
  const insights = computeInsightsAnalytics(snapshot, now, locale);
  const caffeineLogs = getTodayCaffeineLogs(snapshot, now);

  return attachVisitorCookie(
    NextResponse.json({
      todayLogs,
      todayNapLogged: insights.todayNapLogged ?? null,
      insights,
      caffeineLogs,
    }),
    visitor,
  );
}

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json()) as {
      durationMin?: unknown;
      coffeeNapUsed?: unknown;
      startedAt?: unknown;
    };

    if (!isValidNapDuration(body.durationMin)) {
      return NextResponse.json(
        { error: "durationMin 仅支持 20、26 或 90 分钟 / durationMin must be 20, 26, or 90." },
        { status: 400 },
      );
    }

    const now = new Date();
    let startedAtDate = new Date(now.getTime() - body.durationMin * 60 * 1000);
    if (body.startedAt !== undefined) {
      if (typeof body.startedAt !== "string" || !Number.isFinite(Date.parse(body.startedAt))) {
        return NextResponse.json(
          { error: "startedAt 必须为有效 ISO 时间格式 / Invalid startedAt ISO timestamp." },
          { status: 400 },
        );
      }
      startedAtDate = new Date(body.startedAt);
    }

    const coffeeNapUsed = body.coffeeNapUsed === true;
    const todayStr = getShanghaiDateStr(now);

    const entry: NapLogEntry = {
      id: `nap_${randomUUID().slice(0, 8)}`,
      date: todayStr,
      durationMin: body.durationMin,
      coffeeNapUsed,
      startedAt: startedAtDate.toISOString(),
      completedAt: now.toISOString(),
    };

    let caffeineEntry: CaffeineLogEntry | undefined;
    if (coffeeNapUsed) {
      const intakeDate =
        body.startedAt !== undefined
          ? startedAtDate
          : new Date(now.getTime() - 20 * 60 * 1000);
      const { hour, minute } = getShanghaiHourMinute(intakeDate);
      const timeHHmm = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
      caffeineEntry = {
        id: `caf_nap_${randomUUID().slice(0, 8)}`,
        date: todayStr,
        timeHHmm,
        mg: 100,
        presetKey: "americano",
        labelZh: "咖啡小睡前美式",
        labelEn: "Pre-Nap Coffee",
        createdAt: now.toISOString(),
      };
    }

    const nextSleepDate = resolveShutdownSleepDate(now).sleepDate;
    const repo = getSleepRepository(visitor.userId);
    const saved = await repo.addNapLog(entry, { caffeineEntry, nextSleepDate });

    const rawSnapshot = await repo.getSnapshot();
    const locale = resolveRequestLocale(request, rawSnapshot.profile);
    const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
    const todayLogs = getTodayNapLogs(snapshot, now);
    const insights = computeInsightsAnalytics(snapshot, now, locale);
    const caffeineLogs = getTodayCaffeineLogs(snapshot, now);

    return attachVisitorCookie(
      NextResponse.json(
        {
          ok: true,
          entry: saved,
          todayLogs,
          todayNapLogged: insights.todayNapLogged ?? null,
          caffeineLogs,
          insights,
        },
        { status: 200 },
      ),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "记录小睡失败" },
      { status: 400 },
    );
  }
}
