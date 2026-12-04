import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getTodayFirstClass } from "@/lib/dela-bridge";
import { buildTomorrowTimeBlocks } from "@/lib/day-planner";
import { VALID_LIFESTYLE_TAGS } from "@/lib/experiments";
import { resolveRequestLocale } from "@/lib/i18n";
import { recordVisitorHeartbeat } from "@/lib/presence";
import {
  computeBedtimeDelayGapMin,
  computeInsightsAnalytics,
  computePilotMetricsSummary,
  generatePacingAdvice,
  getShanghaiDateStr,
  getShanghaiHourMinute,
  getTodayCaffeineLogs,
} from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import type { DailyLifestyleTag, MorningCheckinLog, RootCauseTag, WearableTier } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

const VALID_CAUSES = new Set<RootCauseTag>(["rbp", "ddl", "phone"]);
const VALID_TIERS = new Set<WearableTier>([
  "tier_a_apple_watch",
  "tier_b_apple_health_sync",
  "manual_watch",
  "zero_wearable",
]);

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const rawSnapshot = await repo.getSnapshot();
  const locale = resolveRequestLocale(request, rawSnapshot.profile);
  const snapshot = localizeSnapshotForLocale(rawSnapshot, locale);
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

  const has8amClassToday = snapshot.profile.morning8amDays.includes(dayOfWeek);
  const todayFirstClass = getTodayFirstClass(snapshot.timetableLessons ?? [], now);

  // Build smart auto-prefill from Apple Health session or bedtime proxy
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
    has8amClassToday,
    todayFirstClass,
  };

  const ambientPeersCount = await recordVisitorHeartbeat(visitor.userId, now);
  const insights = computeInsightsAnalytics(snapshot, now, locale);
  const caffeineLogs = getTodayCaffeineLogs(snapshot, now);
  const plannerBlocks = buildTomorrowTimeBlocks(snapshot, now, locale);

  return attachVisitorCookie(
    NextResponse.json({
      checkins: snapshot.morningCheckins,
      todayCheckin,
      latestSession,
      latestShutdown,
      prefill,
      summary: computePilotMetricsSummary(snapshot),
      insights,
      caffeineLogs,
      plannerBlocks,
      ambientPeersCount,
    }),
    visitor,
  );
}

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json()) as {
      sleepDate?: string;
      intendedBedtime?: string;
      actualBedtime?: string;
      wakeTime?: string;
      sleepOnsetLatencyMin?: number;
      totalSleepMin?: number;
      sqsScore?: number;
      morningEnergy?: number;
      causeTag?: RootCauseTag;
      tags?: DailyLifestyleTag[];
      wearableTier?: WearableTier;
      linkedSleepSessionId?: string;
    };

    const repo = getSleepRepository(visitor.userId);
    const profile = await repo.getProfile();
    const now = new Date();
    const sleepDate = body.sleepDate || getShanghaiDateStr(now);
    const intendedBedtime =
      body.intendedBedtime && /^\d{2}:\d{2}$/.test(body.intendedBedtime)
        ? body.intendedBedtime
        : profile.targetBedtime;

    const wakeMs = body.wakeTime ? Date.parse(body.wakeTime) : now.getTime();
    const wakeTime = Number.isFinite(wakeMs) ? new Date(wakeMs).toISOString() : now.toISOString();

    const bedMs = body.actualBedtime
      ? Date.parse(body.actualBedtime)
      : Date.parse(wakeTime) - 7 * 3600 * 1000;
    const actualBedtime = Number.isFinite(bedMs)
      ? new Date(bedMs).toISOString()
      : new Date(Date.parse(wakeTime) - 7 * 3600 * 1000).toISOString();

    const solMin =
      typeof body.sleepOnsetLatencyMin === "number" && Number.isFinite(body.sleepOnsetLatencyMin)
        ? Math.max(0, Math.min(300, Math.round(body.sleepOnsetLatencyMin)))
        : 15;

    const derivedSleepMin = Math.max(
      30,
      Math.round((Date.parse(wakeTime) - Date.parse(actualBedtime)) / 60000) - solMin,
    );
    const totalSleepMin =
      typeof body.totalSleepMin === "number" && Number.isFinite(body.totalSleepMin)
        ? Math.max(30, Math.min(960, Math.round(body.totalSleepMin)))
        : derivedSleepMin;

    const sqsScore =
      typeof body.sqsScore === "number" && Number.isFinite(body.sqsScore)
        ? Math.max(0, Math.min(10, Math.round(body.sqsScore)))
        : 6;

    const rawEnergy =
      typeof body.morningEnergy === "number" && Number.isFinite(body.morningEnergy)
        ? Math.max(1, Math.min(5, Math.round(body.morningEnergy)))
        : 3;
    const morningEnergy = rawEnergy as 1 | 2 | 3 | 4 | 5;

    const sessions = await repo.listSleepSessions();
    const linkedSession = body.linkedSleepSessionId
      ? sessions.find((s) => s.id === body.linkedSleepSessionId)
      : sessions.find((s) => s.sleepDate === sleepDate);

    const wearableTier: WearableTier =
      body.wearableTier && VALID_TIERS.has(body.wearableTier)
        ? body.wearableTier
        : linkedSession?.tier ?? "zero_wearable";

    const bedtimeDelayGapMin = computeBedtimeDelayGapMin(intendedBedtime, actualBedtime);
    const { dayOfWeek } = getShanghaiHourMinute(wakeTime);
    const has8amClassToday = profile.morning8amDays.includes(dayOfWeek);
    const preSnap = await repo.getSnapshot();
    const locale = resolveRequestLocale(request, profile);
    const firstClassToday = getTodayFirstClass(preSnap.timetableLessons ?? [], new Date(wakeTime));

    const pacingAdvice = generatePacingAdvice({
      totalSleepMin,
      morningEnergy,
      hrvSdnnMs: linkedSession?.hrvSdnnMs ?? null,
      has8amClassToday,
      firstClassToday,
      locale,
    });

    const validTags = Array.isArray(body.tags)
      ? Array.from(
          new Set(
            body.tags.filter((t): t is DailyLifestyleTag =>
              VALID_LIFESTYLE_TAGS.has(t as DailyLifestyleTag),
            ),
          ),
        )
      : [];

    const log: MorningCheckinLog = {
      id: `chk_${randomUUID().slice(0, 8)}`,
      sleepDate,
      intendedBedtime,
      actualBedtime,
      wakeTime,
      sleepOnsetLatencyMin: solMin,
      totalSleepMin,
      sqsScore,
      morningEnergy,
      causeTag:
        body.causeTag && VALID_CAUSES.has(body.causeTag) ? body.causeTag : undefined,
      tags: validTags.length > 0 ? validTags : undefined,
      wearableTier,
      linkedSleepSessionId: linkedSession?.id,
      bedtimeDelayGapMin,
      pacingAdvice,
      createdAt: now.toISOString(),
    };

    const saved = await repo.upsertMorningCheckin(log);
    if (validTags.includes("morning_daylight")) {
      await repo.toggleMorningDaylightDate(sleepDate, true);
    }
    const rawSnapshot = await repo.getSnapshot();
    const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
    const insights = computeInsightsAnalytics(snapshot, now, locale);
    const caffeineLogs = getTodayCaffeineLogs(snapshot, now);
    const plannerBlocks = buildTomorrowTimeBlocks(snapshot, now, locale);

    return attachVisitorCookie(
      NextResponse.json(
        {
          checkin: saved,
          summary: computePilotMetricsSummary(snapshot),
          insights,
          caffeineLogs,
          plannerBlocks,
        },
        { status: 201 },
      ),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存晨间校准记录失败" },
      { status: 400 },
    );
  }
}
