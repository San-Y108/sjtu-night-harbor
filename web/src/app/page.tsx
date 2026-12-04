import { cookies } from "next/headers";
import { NightHarborApp } from "@/components/NightHarborApp";
import { buildDelaStatus, getTodayFirstClass } from "@/lib/dela-bridge";
import { getAmbientPeersCount } from "@/lib/presence";
import {
  computeInsightsAnalytics,
  computePilotMetricsSummary,
  getShanghaiDateStr,
  getShanghaiHourMinute,
} from "@/lib/sleep-metrics";
import { createInitialSnapshot, getSleepRepository } from "@/lib/store";
import type { WearableTier } from "@/lib/types";
import {
  DEFAULT_USER_ID,
  VISITOR_COOKIE_NAME,
  isVercelRuntime,
  sanitizeVisitorId,
} from "@/lib/visitor";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const cookieUid = sanitizeVisitorId(cookieStore.get(VISITOR_COOKIE_NAME)?.value);
  const snapshot =
    isVercelRuntime() && !cookieUid
      ? createInitialSnapshot(DEFAULT_USER_ID)
      : await getSleepRepository(cookieUid || DEFAULT_USER_ID).getSnapshot();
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

  const delaStatus = buildDelaStatus(snapshot, now);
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
  const insights = computeInsightsAnalytics(snapshot, now);
  const ambientPeersCount = await getAmbientPeersCount(now);

  return (
    <NightHarborApp
      initialProfile={snapshot.profile}
      initialDeadlines={snapshot.deadlines}
      initialLatestSession={latestSession}
      initialLatestShutdown={latestShutdown}
      initialTodayCheckin={todayCheckin}
      initialPrefill={prefill}
      initialSummary={summary}
      initialInsights={insights}
      initialDelaStatus={delaStatus}
      serverNowIso={now.toISOString()}
      isCloudDeploy={isVercelRuntime()}
      ambientPeersCount={ambientPeersCount}
    />
  );
}
