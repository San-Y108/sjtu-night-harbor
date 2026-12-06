import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NightHarborApp } from "@/components/NightHarborApp";
import { buildDelaStatus, getTodayFirstClass } from "@/lib/dela-bridge";
import { buildTomorrowTimeBlocks } from "@/lib/day-planner";
import {
  DENSITY_COOKIE_NAME,
  LOCALE_COOKIE_NAME,
  THEME_COOKIE_NAME,
  isValidDensityMode,
  isValidLocale,
  isValidTheme,
  normalizeDensityMode,
  normalizeLocale,
  normalizeTheme,
} from "@/lib/i18n";
import { getAmbientPeersCount } from "@/lib/presence";
import {
  computeInsightsAnalytics,
  computePilotMetricsSummary,
  getShanghaiDateStr,
  getShanghaiHourMinute,
  getTodayCaffeineLogs,
} from "@/lib/sleep-metrics";
import {
  createInitialSnapshot,
  getSleepRepository,
  localizeSnapshotForLocale,
} from "@/lib/store";
import type { DensityMode, Locale, ThemeMode, UserProfile, WearableTier } from "@/lib/types";
import {
  DEFAULT_USER_ID,
  VISITOR_COOKIE_NAME,
  isVercelRuntime,
  sanitizeVisitorId,
} from "@/lib/visitor";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ density?: string }>;
}) {
  const headerList = await headers();
  const host = (headerList.get("x-forwarded-host") || headerList.get("host") || "").toLowerCase();
  if (host.startsWith("sjtu-sleep-app.") || host.startsWith("wanan-sjtu.")) {
    redirect("/sleep");
  }
  const cookieStore = await cookies();
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const cookieUid = sanitizeVisitorId(cookieStore.get(VISITOR_COOKIE_NAME)?.value);
  const cookieLocaleRaw = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const cookieThemeRaw = cookieStore.get(THEME_COOKIE_NAME)?.value;
  const cookieDensityRaw = cookieStore.get(DENSITY_COOKIE_NAME)?.value;
  const queryDensityRaw = resolvedSearch?.density;
  const now = new Date();

  const rawSnapshot =
    isVercelRuntime() && !cookieUid
      ? createInitialSnapshot(
          DEFAULT_USER_ID,
          now,
          isValidLocale(cookieLocaleRaw) ? cookieLocaleRaw : "zh",
          isValidTheme(cookieThemeRaw) ? cookieThemeRaw : "dark",
        )
      : await getSleepRepository(cookieUid || DEFAULT_USER_ID).getSnapshot();

  const locale: Locale = isValidLocale(cookieLocaleRaw)
    ? cookieLocaleRaw
    : normalizeLocale(rawSnapshot.profile.locale);
  const theme: ThemeMode = isValidTheme(cookieThemeRaw)
    ? cookieThemeRaw
    : normalizeTheme(rawSnapshot.profile.theme);
  const densityMode: DensityMode = isValidDensityMode(queryDensityRaw)
    ? queryDensityRaw
    : isValidDensityMode(cookieDensityRaw)
      ? cookieDensityRaw
      : normalizeDensityMode(rawSnapshot.profile.densityMode);

  const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
  const syncedProfile: UserProfile = {
    ...snapshot.profile,
    locale,
    theme,
    densityMode,
  };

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
    intendedBedtime: syncedProfile.targetBedtime,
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
    has8amClassToday: syncedProfile.morning8amDays.includes(dayOfWeek),
    todayFirstClass,
  };

  const summary = computePilotMetricsSummary(snapshot);
  const insights = computeInsightsAnalytics(snapshot, now, locale);
  const todayCaffeineLogs = getTodayCaffeineLogs(snapshot, now);
  const tomorrowBlocks = buildTomorrowTimeBlocks(snapshot, now, locale);
  const ambientPeersCount = await getAmbientPeersCount(now);

  return (
    <div data-theme={theme} className="min-h-screen">
      <NightHarborApp
        initialProfile={syncedProfile}
        initialDeadlines={snapshot.deadlines}
        initialLatestSession={latestSession}
        initialLatestShutdown={latestShutdown}
        initialTodayCheckin={todayCheckin}
        initialPrefill={prefill}
        initialSummary={summary}
        initialInsights={insights}
        initialCaffeineLogs={todayCaffeineLogs}
        initialPlannerBlocks={tomorrowBlocks}
        initialExperiments={snapshot.experiments ?? []}
        initialDelaStatus={delaStatus}
        serverNowIso={now.toISOString()}
        isCloudDeploy={isVercelRuntime()}
        ambientPeersCount={ambientPeersCount}
        initialLocale={locale}
        initialTheme={theme}
        initialDensityMode={densityMode}
      />
    </div>
  );
}
