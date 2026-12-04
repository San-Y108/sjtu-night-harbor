import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { buildDelaStatus, computeTomorrowClassAdvice } from "@/lib/dela-bridge";
import { validateBedtimeFlowSteps } from "@/lib/bedtime-flow";
import { scoreChronotypeQuiz } from "@/lib/chronotype";
import { buildTomorrowTimeBlocks } from "@/lib/day-planner";
import {
  attachPreferenceCookies,
  isValidDensityMode,
  isValidLocale,
  isValidTheme,
  resolveRequestDensityMode,
  resolveRequestLocale,
  resolveRequestTheme,
} from "@/lib/i18n";
import { recordVisitorHeartbeat } from "@/lib/presence";
import {
  computeInsightsAnalytics,
  computePilotMetricsSummary,
  getShanghaiDateStr,
  getTodayCaffeineLogs,
} from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import type { FrictionHelperId, PilotPhase, UserProfile } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

const ALLOWED_HELPERS = new Set<FrictionHelperId>([
  "grayscale",
  "charger_across_room",
  "dnd_batching",
  "mindful_pause_shortcut",
  "audio_fadeout",
  "breakpoint_bookmark",
]);

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const rawSnapshot = await repo.getSnapshot();
  const locale = resolveRequestLocale(request, rawSnapshot.profile);
  const theme = resolveRequestTheme(request, rawSnapshot.profile);
  const densityMode = resolveRequestDensityMode(request, rawSnapshot.profile);
  const snapshot = localizeSnapshotForLocale(rawSnapshot, locale);
  const profile: UserProfile = { ...snapshot.profile, locale, theme, densityMode };

  const summary = computePilotMetricsSummary(snapshot);
  const delaStatus = buildDelaStatus(snapshot, new Date(), locale);
  const tomorrowClassAdvice =
    snapshot.timetableLessons.length > 0
      ? computeTomorrowClassAdvice(snapshot.timetableLessons, profile, new Date(), locale)
      : delaStatus.tomorrowClassAdvice;
  const ambientPeersCount = await recordVisitorHeartbeat(visitor.userId);
  const now = new Date();
  const insights = computeInsightsAnalytics(snapshot, now, locale);
  const caffeineLogs = getTodayCaffeineLogs(snapshot, now);
  const plannerBlocks = buildTomorrowTimeBlocks(snapshot, now, locale);

  return attachVisitorCookie(
    NextResponse.json({
      profile,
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
}

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json()) as Partial<UserProfile> & {
      regenerateToken?: boolean;
      toggleMorningDaylightToday?: boolean;
      syncTargetBedtime?: boolean;
    };
    const repo = getSleepRepository(visitor.userId);
    const patch: Partial<UserProfile> = {};

    if (typeof body.displayName === "string" && body.displayName.trim()) {
      patch.displayName = body.displayName.trim().slice(0, 40);
    }
    if (typeof body.targetBedtime === "string" && /^\d{2}:\d{2}$/.test(body.targetBedtime)) {
      patch.targetBedtime = body.targetBedtime;
    }
    if (typeof body.wakeTimeTarget === "string" && /^\d{2}:\d{2}$/.test(body.wakeTimeTarget)) {
      patch.wakeTimeTarget = body.wakeTimeTarget;
    }
    if (
      body.chronotype === "early" ||
      body.chronotype === "intermediate" ||
      body.chronotype === "evening"
    ) {
      patch.chronotype = body.chronotype;
      patch.chronotypeShiftMin =
        body.chronotype === "early" ? -45 : body.chronotype === "evening" ? 45 : 0;
    }
    if (Array.isArray(body.chronotypeQuizAnswers)) {
      const quiz = scoreChronotypeQuiz(body.chronotypeQuizAnswers);
      patch.chronotypeQuizAnswers = quiz.answers;
      patch.chronotypeScore = quiz.score;
      patch.chronotypeShiftMin = quiz.shiftMin;
      patch.chronotype = quiz.chronotype;
      if (body.syncTargetBedtime) {
        patch.targetBedtime = quiz.recommendedBedtime;
        patch.wakeTimeTarget = quiz.recommendedWakeTime;
      }
    }
    if (Array.isArray(body.morning8amDays)) {
      patch.morning8amDays = body.morning8amDays
        .map(Number)
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
    }
    if (Array.isArray(body.chosenHelpers)) {
      patch.chosenHelpers = body.chosenHelpers
        .filter((h): h is FrictionHelperId => ALLOWED_HELPERS.has(h as FrictionHelperId))
        .slice(0, 2);
    }
    if (typeof body.meTimeMinutes === "number" && Number.isFinite(body.meTimeMinutes)) {
      patch.meTimeMinutes = Math.max(5, Math.min(60, Math.round(body.meTimeMinutes)));
    }
    if (body.pilotPhase === "baseline" || body.pilotPhase === "intervention") {
      patch.pilotPhase = body.pilotPhase as PilotPhase;
    }
    if (typeof body.canvasIcsUrl === "string") {
      patch.canvasIcsUrl = body.canvasIcsUrl.trim() || undefined;
    }
    if (isValidLocale(body.locale)) {
      patch.locale = body.locale;
    }
    if (isValidTheme(body.theme)) {
      patch.theme = body.theme;
    }
    if (isValidDensityMode(body.densityMode)) {
      patch.densityMode = body.densityMode;
    }
    if (body.bedtimeFlowSteps !== undefined) {
      const checked = validateBedtimeFlowSteps(body.bedtimeFlowSteps);
      if (!checked.ok) {
        return NextResponse.json({ error: checked.error }, { status: 400 });
      }
      patch.bedtimeFlowSteps = checked.steps;
    }
    if (typeof body.finalsMode === "boolean") {
      patch.finalsMode = body.finalsMode;
    }
    if (body.finalsAnchorHours === 4.5 || body.finalsAnchorHours === 6) {
      patch.finalsAnchorHours = body.finalsAnchorHours;
    }
    if (typeof body.dormQuietMode === "boolean") {
      patch.dormQuietMode = body.dormQuietMode;
    }
    if (body.regenerateToken) {
      patch.shortcutToken = `sjtu_${randomBytes(12).toString("hex")}`;
    }

    const now = new Date();
    const profile = await repo.updateProfile(patch);
    if (body.toggleMorningDaylightToday === true) {
      await repo.toggleMorningDaylightDate(getShanghaiDateStr(now));
    }
    const snapshot = await repo.getSnapshot();
    const effectiveLocale = patch.locale ?? resolveRequestLocale(request, profile);
    const localizedSnapshot = localizeSnapshotForLocale(snapshot, effectiveLocale, now);
    const insights = computeInsightsAnalytics(localizedSnapshot, now, effectiveLocale);
    const caffeineLogs = getTodayCaffeineLogs(localizedSnapshot, now);
    const plannerBlocks = buildTomorrowTimeBlocks(localizedSnapshot, now, effectiveLocale);
    const delaStatus = buildDelaStatus(localizedSnapshot, now, effectiveLocale);
    const tomorrowClassAdvice =
      localizedSnapshot.timetableLessons.length > 0
        ? computeTomorrowClassAdvice(
            localizedSnapshot.timetableLessons,
            profile,
            now,
            effectiveLocale,
          )
        : delaStatus.tomorrowClassAdvice;

    const response = NextResponse.json({
      profile,
      deadlines: localizedSnapshot.deadlines,
      insights,
      caffeineLogs,
      plannerBlocks,
      experiments: localizedSnapshot.experiments ?? [],
      morningDaylightDoneToday: insights.zeitgeber.morningDaylightDoneToday,
      delaStatus,
      tomorrowClassAdvice,
    });
    attachVisitorCookie(response, visitor);
    return attachPreferenceCookies(response, {
      locale: patch.locale,
      theme: patch.theme,
      densityMode: patch.densityMode,
      isHttps: visitor.isHttps,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "无法更新个人设置" },
      { status: 400 },
    );
  }
}
