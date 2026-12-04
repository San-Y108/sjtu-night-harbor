"use client";

import { useSyncExternalStore } from "react";
import {
  Anchor,
  ArrowUpRight,
  CalendarClock,
  Clock,
  Coffee,
  Compass,
  HeartPulse,
  MessageCircleHeart,
  MoonStar,
  RefreshCw,
  Shield,
  Sparkles,
  Sun,
  Users,
  VolumeX,
} from "lucide-react";
import type {
  CaffeineLogEntry,
  DeadlineItem,
  DemoPersonaKey,
  InsightsAnalytics,
  Locale,
  MorningCheckinLog,
  TimeBlockRecommendation,
  TomorrowClassAdvice,
  UserProfile,
} from "@/lib/types";
import { EnergyCurveHero } from "./EnergyCurveHero";
import { PersonaSwitcher } from "./PersonaSwitcher";
import {
  computeSleepWindowHours,
  formatDueRelative,
  getStoredCanvasTokenSnapshot,
  isOpenActionableDeadline,
  subscribeCanvasToken,
  t,
} from "./types-ui";

interface TodayViewProps {
  profile: UserProfile;
  deadlines: DeadlineItem[];
  insights: InsightsAnalytics;
  caffeineLogs: CaffeineLogEntry[];
  plannerBlocks: TimeBlockRecommendation[];
  tomorrowClassAdvice: TomorrowClassAdvice | null;
  todayCheckin: MorningCheckinLog | null;
  ambientPeersCount: number;
  serverNowIso: string;
  serverNowMs: number;
  locale: Locale;
  meTimeActive: boolean;
  secondsLeft: number;
  timerRunning: boolean;
  demoPersonaSwitching?: boolean;
  onDemoPersonaSwitch?: (preset: DemoPersonaKey) => void;
  onProfilePatch?: (patch: {
    finalsMode?: boolean;
    finalsAnchorHours?: 4.5 | 6.0;
    dormQuietMode?: boolean;
    toggleMorningDaylightToday?: boolean;
  }) => Promise<void>;
  onOpenDormPactSheet?: () => void;
  onOpenCoachSheet?: () => void;
  onOpenChronotypeQuiz?: () => void;
  onRefreshCanvas?: () => Promise<void>;
  refreshingCanvas?: boolean;
  onOpenNapSheet?: () => void;
  onOpenMeTime: () => void;
  onOpenDdlSheet: () => void;
  onOpenMorningSheet: () => void;
  onOpenRecoverySheet: () => void;
  onOpenCaffeineSheet: () => void;
  onOpenPlannerSheet: () => void;
}

export function TodayView({
  profile,
  deadlines,
  insights,
  caffeineLogs,
  plannerBlocks,
  tomorrowClassAdvice,
  todayCheckin,
  ambientPeersCount,
  serverNowIso,
  serverNowMs,
  locale,
  meTimeActive,
  secondsLeft,
  timerRunning,
  demoPersonaSwitching,
  onDemoPersonaSwitch,
  onProfilePatch,
  onOpenDormPactSheet,
  onOpenCoachSheet,
  onOpenChronotypeQuiz,
  onRefreshCanvas,
  refreshingCanvas = false,
  onOpenNapSheet,
  onOpenMeTime,
  onOpenDdlSheet,
  onOpenMorningSheet,
  onOpenRecoverySheet,
  onOpenCaffeineSheet,
  onOpenPlannerSheet,
}: TodayViewProps) {
  const storedCanvasToken = useSyncExternalStore(
    subscribeCanvasToken,
    getStoredCanvasTokenSnapshot,
    () => "",
  );
  const canRefreshCanvas = Boolean(storedCanvasToken.trim()) || Boolean(profile.canvasIcsUrl);

  const actionableDdls = deadlines.filter(isOpenActionableDeadline);
  const nearestDdl = actionableDdls[0] ?? null;

  const effectiveBed = tomorrowClassAdvice?.recommendedBedtime ?? profile.targetBedtime;
  const effectiveWake = tomorrowClassAdvice?.recommendedWakeTime ?? profile.wakeTimeTarget;
  const sleepHoursText = computeSleepWindowHours(effectiveBed, effectiveWake);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const ambientText =
    ambientPeersCount >= 2
      ? t(
          locale,
          `此刻交大还有 ${ambientPeersCount} 位同学也在准备泊岸`,
          `${ambientPeersCount} SJTU students are also winding down right now`,
        )
      : t(
          locale,
          "此刻的夜晚很安静，允许自己先停下来",
          "The night is quiet—give yourself permission to pause",
        );

  const napPlan = insights.napPlan;
  const napBadgeText =
    napPlan.recommendedType === "skip"
      ? t(locale, "今日状态不错 · 可免小睡", "No nap needed today")
      : t(
          locale,
          `午休窗口 ${napPlan.windowStart}–${napPlan.windowEnd} · 建议 ${napPlan.durationMin} 分钟小睡`,
          `Nap ${napPlan.windowStart}–${napPlan.windowEnd} · ${napPlan.durationMin}m`,
        );

  const matchedDdlBlocks = plannerBlocks.filter(
    (b) => b.kind === "deep_work" || b.kind === "light_task" || Boolean(b.deadlineId),
  );
  const acceptedDdlCount = matchedDdlBlocks.filter((b) => b.accepted).length;
  const plannerSubtext =
    matchedDdlBlocks.length > 0
      ? t(
          locale,
          `已匹配 ${matchedDdlBlocks.length} 个作业黄金时段${acceptedDdlCount > 0 ? ` · 已采纳 ${acceptedDdlCount} 项` : ""}`,
          `Matched ${matchedDdlBlocks.length} DDL focus block(s)${acceptedDdlCount > 0 ? ` · ${acceptedDdlCount} applied` : ""}`,
        )
      : t(
          locale,
          `明日 ${plannerBlocks.length} 段课程与泊岸节奏已就绪`,
          `${plannerBlocks.length} circadian block(s) ready for tomorrow`,
        );

  const radar = insights.symptomRadar;
  const jetlag = insights.socialJetlag;
  const finals = insights.finalsAnchor;
  const zeitgeber = insights.zeitgeber;
  const isGentleRest = radar.level === "gentle_rest";
  const finalsEnabled = Boolean(profile.finalsMode ?? finals?.enabled);
  const anchorHours = profile.finalsAnchorHours ?? finals?.anchorHours ?? 6.0;

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0">
      {/* Left 7 Cols: Demo Persona Switcher + Hero Curve + Radar + Nap/Caffeine + 3-Tile Strip */}
      <div className="space-y-4 lg:col-span-7">
        {profile.isDemoMode && onDemoPersonaSwitch && (
          <div
            style={{ boxShadow: "var(--card-shadow)" }}
            className="flex flex-wrap items-center justify-between gap-2 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs"
          >
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
              <span>{t(locale, "交大示例角色", "SJTU Demo Persona")}</span>
            </span>
            <PersonaSwitcher
              currentPersona={profile.demoPersona}
              locale={locale}
              busy={demoPersonaSwitching}
              onSelect={onDemoPersonaSwitch}
            />
          </div>
        )}

        <EnergyCurveHero
          insights={insights}
          tomorrowClassAdvice={tomorrowClassAdvice}
          targetBedtime={profile.targetBedtime}
          serverNowIso={serverNowIso}
          locale={locale}
          hasCaffeineLogs={caffeineLogs.length > 0 || insights.caffeineImpact.todayTotalMg > 0}
          hasChronotypeCalibrated={Boolean(profile.chronotypeQuizAnswers?.length === 5)}
          onOpenChronotypeQuiz={onOpenChronotypeQuiz}
        />

        {/* Gentle Symptom Radar Banner (when recovery/watch flagged) */}
        {radar.level !== "steady" && (
          <div
            style={{ boxShadow: "var(--card-shadow)" }}
            className={`rounded-[22px] border p-4 text-xs ${
              isGentleRest
                ? "border-[var(--accent-dusk)]/35 bg-[var(--accent-dusk-soft)]"
                : "border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)]"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div
                  className={`flex items-center gap-1.5 font-semibold ${
                    isGentleRest ? "text-[var(--accent-dusk)]" : "text-[var(--accent-amber)]"
                  }`}
                >
                  <HeartPulse className="h-4 w-4 shrink-0" />
                  <span>{locale === "en" ? radar.titleEn : radar.titleZh}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(locale === "en" ? radar.triggersEn : radar.triggersZh).map((trig) => (
                    <span
                      key={trig}
                      className="rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                    >
                      {trig}
                    </span>
                  ))}
                </div>
                <p className="leading-relaxed text-[var(--text-primary)]">
                  {locale === "en" ? radar.recommendationEn : radar.recommendationZh}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  document
                    .getElementById("smart-nap-strip")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}
                className="inline-flex min-h-[32px] shrink-0 items-center rounded-full bg-[var(--bg-surface)] px-3 text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)] hover:opacity-90"
              >
                {t(locale, "看看午睡减负", "View Nap Tip")}
              </button>
            </div>
          </div>
        )}

        {/* Weekend Drift Guard Gentle Nudge */}
        {jetlag.status === "high_drift" && (
          <div
            style={{ boxShadow: "var(--card-shadow)" }}
            className="flex items-start gap-2.5 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs"
          >
            <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-lavender)]" />
            <div className="min-w-0 flex-1">
              <span className="font-medium text-[var(--accent-lavender)]">
                {t(locale, "周末作息漂移守护 · ", "Weekend Drift Guard · ")}
              </span>
              <span className="text-[var(--text-secondary)]">
                {locale === "en" ? jetlag.sundayTipEn : jetlag.sundayTipZh}
              </span>
            </div>
          </div>
        )}

        {/* Campus Resilience Quick Strip: Finals Mode + Morning Daylight + Dorm Pact */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={finalsEnabled}
            onClick={() => onProfilePatch?.({ finalsMode: !finalsEnabled })}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[11px] font-medium transition-colors ${
              finalsEnabled
                ? "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] ring-1 ring-[var(--accent-amber)]/35"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>{t(locale, "期末周模式", "Finals Mode")}</span>
          </button>

          <button
            type="button"
            aria-pressed={zeitgeber?.morningDaylightDoneToday ?? false}
            onClick={() => onProfilePatch?.({ toggleMorningDaylightToday: true })}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[11px] font-medium transition-colors ${
              zeitgeber?.morningDaylightDoneToday
                ? "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] ring-1 ring-[var(--accent-sage)]/35"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Sun className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            <span>{t(locale, "见 10 分钟自然光", "10m Outdoor Daylight")}</span>
            {(zeitgeber?.morningDaylightStreak ?? 0) > 0 && (
              <span className="rounded-full bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] tabular-nums">
                {t(
                  locale,
                  `${zeitgeber.morningDaylightStreak}天`,
                  `${zeitgeber.morningDaylightStreak}d`,
                )}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenDormPactSheet?.()}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[11px] font-medium transition-colors ${
              profile.dormQuietMode
                ? "bg-[var(--accent-lavender-soft)] text-[var(--accent-lavender)] ring-1 ring-[var(--accent-lavender)]/35"
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {profile.dormQuietMode ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Users className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
            )}
            <span>{t(locale, "寝室公约", "Dorm Pact")}</span>
            {profile.dormQuietMode && (
              <span className="text-[10px] opacity-85">
                · {t(locale, "静音中", "Quiet")}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenCoachSheet?.()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
          >
            <MessageCircleHeart className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            <span>{t(locale, "问问睡眠助手", "Ask Sleep Coach")}</span>
          </button>
        </div>

        {/* Finals Survival Mode Anchor Sleep Banner */}
        {finalsEnabled && finals && (
          <div
            style={{ boxShadow: "var(--card-shadow)" }}
            className="space-y-2.5 rounded-[22px] border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)] p-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-amber)]">
                <Shield className="h-4 w-4 shrink-0" />
                <span>
                  {t(
                    locale,
                    `期末底线保护 · 最晚 ${finals.latestLightsOutHHmm} 闭眼`,
                    `Finals Anchor · Lights out by ${finals.latestLightsOutHHmm}`,
                  )}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {([4.5, 6.0] as const).map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    aria-pressed={anchorHours === hrs}
                    onClick={() => onProfilePatch?.({ finalsAnchorHours: hrs })}
                    className={`min-h-[28px] rounded-full px-2.5 text-[11px] font-medium tabular-nums transition-colors ${
                      anchorHours === hrs
                        ? "bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {hrs}h
                  </button>
                ))}
              </div>
            </div>
            <p className="leading-relaxed text-[var(--text-primary)]">
              {locale === "en" ? finals.noteEn : finals.noteZh}
            </p>
          </div>
        )}

        {/* Smart Nap & Quick Caffeine Strip */}
        <div
          id="smart-nap-strip"
          style={{ boxShadow: "var(--card-shadow)" }}
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 font-medium text-[var(--accent-sage)]">
              <span>{napBadgeText}</span>
              {insights.todayNapLogged && (
                <span className="rounded-full bg-[var(--accent-sage-soft)] px-2 py-0.5 text-[10px] font-medium tabular-nums text-[var(--accent-sage)]">
                  {t(
                    locale,
                    `今日已补觉 ${insights.todayNapLogged.durationMin}m`,
                    `Logged ${insights.todayNapLogged.durationMin}m nap today`,
                  )}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
              {locale === "en" ? napPlan.reasonEn : napPlan.reasonZh}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenNapSheet && (
              <button
                type="button"
                onClick={onOpenNapSheet}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent-sage-soft)] px-3 text-[11px] font-medium text-[var(--accent-sage)] transition-opacity hover:opacity-85"
              >
                <MoonStar className="h-3.5 w-3.5" />
                <span>{t(locale, "开始小睡", "Start Nap")}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCaffeineSheet}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent-amber-soft)] px-3.5 text-[11px] font-medium text-[var(--accent-amber)] transition-opacity hover:opacity-85"
            >
              <Coffee className="h-3.5 w-3.5" />
              <span>
                {caffeineLogs.length > 0
                  ? t(
                      locale,
                      `咖啡因 ${insights.caffeineImpact.todayTotalMg}mg`,
                      `Caffeine ${insights.caffeineImpact.todayTotalMg}mg`,
                    )
                  : t(locale, "记一杯咖啡/奶茶", "+ Log Caffeine")}
              </span>
            </button>
          </div>
        </div>

        {/* 3-Tile Matte Status Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div
            style={{ boxShadow: "var(--card-shadow)" }}
            className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5"
          >
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t(locale, "当前睡眠债", "Sleep Debt")}
            </div>
            <div className="mt-1 text-lg font-medium tabular-nums text-[var(--accent-amber)]">
              {insights.sleepDebtHours}h
            </div>
            <div className="mt-1 line-clamp-1 text-[10px] text-[var(--text-muted)]">
              {insights.sleepDebtHours <= 1
                ? t(locale, "恢复充沛", "Well rested")
                : t(locale, "今晚补回一觉", "Catch up tonight")}
            </div>
          </div>

          <div
            style={{ boxShadow: "var(--card-shadow)" }}
            className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5"
          >
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t(locale, "今晚建议泊岸", "Target Bedtime")}
            </div>
            <div className="mt-1 text-lg font-medium tabular-nums text-[var(--text-primary)]">
              {effectiveBed}
            </div>
            <div className="mt-1 text-[10px] tabular-nums text-[var(--accent-sage)]">
              {t(locale, `可护住 ${sleepHoursText}h`, `Protects ${sleepHoursText}h`)}
            </div>
          </div>

          <div
            style={{ boxShadow: "var(--card-shadow)" }}
            className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                {t(locale, "待停靠 DDL", "Open DDLs")}
              </span>
              {canRefreshCanvas && onRefreshCanvas && (
                <button
                  type="button"
                  disabled={refreshingCanvas}
                  onClick={() => onRefreshCanvas()}
                  aria-label={t(locale, "刷新 Canvas 作业", "Refresh Canvas")}
                  className="inline-flex items-center gap-0.5 rounded-full bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--accent-lavender)] hover:opacity-85 disabled:opacity-50"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${refreshingCanvas ? "animate-spin" : ""}`} />
                  <span>{t(locale, "刷新", "Sync")}</span>
                </button>
              )}
            </div>
            <div className="mt-1 text-lg font-medium tabular-nums text-[var(--accent-lavender)]">
              {t(locale, `${actionableDdls.length} 项`, `${actionableDdls.length}`)}
            </div>
            <div className="mt-1 truncate text-[10px] text-[var(--text-muted)]">
              {nearestDdl
                ? nearestDdl.title
                : t(locale, "今晚暂无压线任务", "All clear tonight")}
            </div>
          </div>
        </div>

        {/* Quiet Sleep Banking Nudge (only when upcoming crunch detected) */}
        {insights.sleepBanking?.active && (
          <div className="flex items-center justify-between gap-2 rounded-[18px] border border-[var(--accent-amber)]/30 bg-[var(--accent-amber-soft)] px-3.5 py-2 text-[11px] text-[var(--accent-amber)]">
            <span className="truncate font-medium">
              {locale === "en"
                ? insights.sleepBanking.headlineEn
                : insights.sleepBanking.headlineZh}
            </span>
            <span className="shrink-0 rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold tabular-nums">
              +{insights.sleepBanking.recommendedExtraMin}m
            </span>
          </div>
        )}

        {/* Tomorrow Energy-Matched Day Planner Launcher */}
        <button
          type="button"
          onClick={onOpenPlannerSheet}
          style={{ boxShadow: "var(--card-shadow)" }}
          className="group flex w-full items-center justify-between gap-3 overflow-hidden rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
              <CalendarClock className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <span>{t(locale, "明日精力排期", "Tomorrow's Energy Plan")}</span>
                {profile.canvasSyncMode === "canvas_api" && (
                  <span className="rounded-full bg-[var(--accent-lavender-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-lavender)]">
                    {t(locale, "Canvas 已联动", "Canvas Synced")}
                  </span>
                )}
                {acceptedDdlCount > 0 && (
                  <span className="rounded-full bg-[var(--accent-sage-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-sage)]">
                    {t(locale, "已采纳", "Applied")}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                {plannerSubtext}
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-amber)]" />
        </button>
      </div>

      {/* Right 5 Cols: 4 Crisp Read-First Action Cards */}
      <div className="space-y-3 lg:col-span-5">
        <button
          type="button"
          onClick={onOpenMeTime}
          style={{ boxShadow: "var(--card-shadow)" }}
          className="group flex w-full items-center justify-between gap-3 overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
              <Clock className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <span>
                  {t(
                    locale,
                    `${profile.meTimeMinutes || 15} 分钟专属时光`,
                    `${profile.meTimeMinutes || 15}m Guilt-Free Me-Time`,
                  )}
                </span>
                {(meTimeActive || timerRunning) && (
                  <span className="rounded-full bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--accent-amber)]">
                    {mm}:{ss}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  locale,
                  "白天太满了，先无负罪感地放松再睡，配柔和声景与断点书签",
                  "Take guilt-free downtime before bed with soft ambient audio & bookmarks",
                )}
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-amber)]" />
        </button>

        <button
          type="button"
          onClick={onOpenDdlSheet}
          style={{ boxShadow: "var(--card-shadow)" }}
          className="group flex w-full items-center justify-between gap-3 overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-lavender-soft)] text-[var(--accent-lavender)]">
              <Anchor className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <span>{t(locale, "停靠今晚 DDL", "Park Tonight's DDL")}</span>
                {profile.canvasSyncMode === "canvas_api" && (
                  <span className="rounded-full bg-[var(--accent-lavender-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-lavender)]">
                    {t(locale, "Canvas 已联动", "Canvas Synced")}
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                {nearestDdl
                  ? `${nearestDdl.courseCode ? `[${nearestDdl.courseCode}] ` : ""}${nearestDdl.title} · ${formatDueRelative(nearestDdl.dueAt, serverNowMs, locale).label}`
                  : t(
                      locale,
                      "写下明早接手的第一步，让脑子先下班",
                      "Jot down tomorrow's first step so your mind can clock out",
                    )}
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-lavender)]" />
        </button>

        <button
          type="button"
          onClick={onOpenMorningSheet}
          style={{ boxShadow: "var(--card-shadow)" }}
          className="group flex w-full items-center justify-between gap-3 overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]">
              <Sun className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {t(locale, "10 秒晨间校准", "10s Morning Check-In")}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {todayCheckin
                  ? t(
                      locale,
                      `今日已校准（睡了 ${(todayCheckin.totalSleepMin / 60).toFixed(1)}h）· 点此微调`,
                      `Logged today (${(todayCheckin.totalSleepMin / 60).toFixed(1)}h) · Tap to adjust`,
                    )
                  : t(
                      locale,
                      "醒来滑一下昨晚踏实度，生成今日精力与午睡配速",
                      "Rate how restful sleep felt and get gentle daytime pacing",
                    )}
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-sage)]" />
        </button>

        <button
          type="button"
          onClick={onOpenRecoverySheet}
          style={{ boxShadow: "var(--card-shadow)" }}
          className="group flex w-full items-center justify-between gap-3 overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-left transition-colors hover:bg-[var(--bg-surface-elevated)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--accent-amber)]">
              <MoonStar className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {t(locale, "放下手机 · 深夜护航", "Put Phone Down · Late-Night Calm")}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {ambientText}
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--text-primary)]" />
        </button>
      </div>
    </div>
  );
}
