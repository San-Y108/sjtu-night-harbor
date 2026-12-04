import { NextRequest, NextResponse } from "next/server";
import { buildDelaStatus, computeTomorrowClassAdvice, getTodayFirstClass } from "@/lib/dela-bridge";
import { buildTomorrowTimeBlocks } from "@/lib/day-planner";
import { normalizeDemoPersona } from "@/lib/demo-seed";
import { resolveRequestLocale } from "@/lib/i18n";
import { recordVisitorHeartbeat } from "@/lib/presence";
import {
  computeInsightsAnalytics,
  computePilotMetricsSummary,
  getShanghaiDateStr,
  getShanghaiHourMinute,
  getTodayCaffeineLogs,
} from "@/lib/sleep-metrics";
import { getSleepRepository } from "@/lib/store";
import type { DemoPersonaKey, WearableTier } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json().catch(() => ({}))) as {
      action?: "clear" | "load";
      preset?: DemoPersonaKey;
    };
    const action = body.action === "load" ? "load" : body.action === "clear" ? "clear" : null;
    if (!action) {
      return NextResponse.json(
        { error: "请提供有效的 action: 'clear' 或 'load'" },
        { status: 400 },
      );
    }

    const repo = getSleepRepository(visitor.userId);
    const curProfile = await repo.getProfile();
    const locale = resolveRequestLocale(request, curProfile);
    const preset = body.preset ? normalizeDemoPersona(body.preset) : undefined;
    const snapshot =
      action === "clear"
        ? await repo.clearDemoData()
        : await repo.loadDemoData(locale, preset);

    const now = new Date();
    const todaySleepDate = getShanghaiDateStr(now);
    const { dayOfWeek } = getShanghaiHourMinute(now);

    const todayCheckin =
      snapshot.morningCheckins.find((c) => c.sleepDate === todaySleepDate) ?? null;
    const latestSession =
      snapshot.sleepSessions.find((s) => s.sleepDate === todaySleepDate) ??
      snapshot.sleepSessions[0] ??
      null;
    const latestShutdown =
      snapshot.eveningShutdowns.find((s) => s.sleepDate === todaySleepDate) ??
      snapshot.eveningShutdowns[0] ??
      null;

    const delaStatus = buildDelaStatus(snapshot, now, locale);
    const tomorrowClassAdvice =
      snapshot.timetableLessons.length > 0
        ? computeTomorrowClassAdvice(snapshot.timetableLessons, snapshot.profile, now, locale)
        : delaStatus.tomorrowClassAdvice;
    const todayFirstClass = getTodayFirstClass(
      delaStatus.lessons.length > 0 ? delaStatus.lessons : snapshot.timetableLessons ?? [],
      now,
    );

    const defaultWakeIso = now.toISOString();
    const defaultBedIso =
      latestSession?.bedtimeStart ??
      latestShutdown?.bedtimeProxyAt ??
      new Date(now.getTime() - 7 * 3600 * 1000).toISOString();

    const prefill = {
      sleepDate: todaySleepDate,
      intendedBedtime: snapshot.profile.targetBedtime,
      actualBedtime: defaultBedIso,
      wakeTime: latestSession?.wakeTime ?? defaultWakeIso,
      totalSleepMin:
        latestSession?.totalSleepMin ??
        Math.max(
          60,
          Math.round((Date.parse(defaultWakeIso) - Date.parse(defaultBedIso)) / 60000) - 15,
        ),
      sleepOnsetLatencyMin: 15,
      wearableTier: (latestSession?.tier ?? "zero_wearable") as WearableTier,
      linkedSleepSessionId: latestSession?.id,
      hrvSdnnMs: latestSession?.hrvSdnnMs ?? null,
      restingHrBpm: latestSession?.restingHrBpm ?? null,
      has8amClassToday: snapshot.profile.morning8amDays.includes(dayOfWeek),
      todayFirstClass,
    };

    const summary = computePilotMetricsSummary(snapshot);
    const insights = computeInsightsAnalytics(snapshot, now, locale);
    const caffeineLogs = getTodayCaffeineLogs(snapshot, now);
    const plannerBlocks = buildTomorrowTimeBlocks(snapshot, now, locale);
    const ambientPeersCount = await recordVisitorHeartbeat(visitor.userId, now);

    return attachVisitorCookie(
      NextResponse.json({
        ok: true,
        action,
        profile: snapshot.profile,
        deadlines: snapshot.deadlines,
        todayCheckin,
        latestSession,
        latestShutdown,
        prefill,
        summary,
        insights,
        caffeineLogs,
        plannerBlocks,
        experiments: snapshot.experiments ?? [],
        tomorrowClassAdvice,
        delaStatus,
        ambientPeersCount,
      }),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "切换示例数据失败" },
      { status: 400 },
    );
  }
}
