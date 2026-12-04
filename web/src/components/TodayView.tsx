"use client";

import {
  Anchor,
  ArrowUpRight,
  CalendarClock,
  Clock,
  Coffee,
  MoonStar,
  Sun,
} from "lucide-react";
import type {
  CaffeineLogEntry,
  DeadlineItem,
  InsightsAnalytics,
  Locale,
  MorningCheckinLog,
  TimeBlockRecommendation,
  TomorrowClassAdvice,
  UserProfile,
} from "@/lib/types";
import { EnergyCurveHero } from "./EnergyCurveHero";
import {
  computeSleepWindowHours,
  formatDueRelative,
  isOpenActionableDeadline,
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
  onOpenMeTime,
  onOpenDdlSheet,
  onOpenMorningSheet,
  onOpenRecoverySheet,
  onOpenCaffeineSheet,
  onOpenPlannerSheet,
}: TodayViewProps) {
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

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0">
      {/* Left 7 Cols: Rise x Oura Hero Energy Curve + Smart Nap/Caffeine Strip + 3-Tile Strip */}
      <div className="space-y-4 lg:col-span-7">
        <EnergyCurveHero
          insights={insights}
          tomorrowClassAdvice={tomorrowClassAdvice}
          targetBedtime={profile.targetBedtime}
          serverNowIso={serverNowIso}
          locale={locale}
          hasCaffeineLogs={caffeineLogs.length > 0 || insights.caffeineImpact.todayTotalMg > 0}
        />

        {/* Smart Nap & Quick Caffeine Strip */}
        <div
          style={{ boxShadow: "var(--card-shadow)" }}
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs"
        >
          <div className="min-w-0 flex-1">
            <div className="font-medium text-[var(--accent-sage)]">{napBadgeText}</div>
            <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
              {locale === "en" ? napPlan.reasonEn : napPlan.reasonZh}
            </p>
          </div>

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
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t(locale, "待停靠 DDL", "Open DDLs")}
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
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {t(locale, "停靠今晚 DDL", "Park Tonight's DDL")}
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
