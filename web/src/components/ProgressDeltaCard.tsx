"use client";

import { useState } from "react";
import { Sparkles, TrendingUp } from "lucide-react";
import type { Locale, ProgressDeltaSummary } from "@/lib/types";
import { t } from "./types-ui";

interface ProgressDeltaCardProps {
  progress7d: ProgressDeltaSummary;
  progress14d: ProgressDeltaSummary;
  locale: Locale;
}

function formatShiftValue(min: number | null, locale: Locale): string {
  if (min === null) return "--";
  if (min > 0) {
    return locale === "en" ? `${min}m earlier` : `早睡 ${min} 分`;
  }
  if (min < 0) {
    return locale === "en" ? `+${Math.abs(min)}m later` : `晚 ${Math.abs(min)} 分`;
  }
  return locale === "en" ? "Steady" : "保持稳定";
}

function formatSleepGain(hours: number | null, locale: Locale): string {
  if (hours === null) return "--";
  const sign = hours > 0 ? "+" : "";
  return locale === "en" ? `${sign}${hours}h/night` : `${sign}${hours} 小时/晚`;
}

export function ProgressDeltaCard({
  progress7d,
  progress14d,
  locale,
}: ProgressDeltaCardProps) {
  const [windowDays, setWindowDays] = useState<7 | 14>(7);
  const active = windowDays === 7 ? progress7d : progress14d;

  const shiftPositive = (active.delayImprovementMin ?? 0) >= 0;
  const gainPositive = (active.sleepHoursDeltaPerNight ?? 0) >= 0;

  return (
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]">
            <TrendingUp className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {t(locale, "近周进步曲线对照", "Baseline-vs-Now Progress")}
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {t(
                locale,
                `对比前半段与最近几晚的自身节奏变化（共 ${active.loggedNights} 晚）`,
                `Early half vs. recent nights across ${active.loggedNights} logged night(s)`,
              )}
            </p>
          </div>
        </div>

        {/* 7D / 14D Lens Toggle */}
        <div
          role="group"
          aria-label={t(locale, "对照时间窗", "Comparison window")}
          className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-[11px]"
        >
          {(
            [
              { days: 7 as const, zh: "近 7 天", en: "7D" },
              { days: 14 as const, zh: "近 14 天", en: "14D" },
            ] as const
          ).map((opt) => {
            const selected = windowDays === opt.days;
            return (
              <button
                key={opt.days}
                type="button"
                aria-pressed={selected}
                onClick={() => setWindowDays(opt.days)}
                className={`min-h-[28px] rounded-full px-3 font-medium transition-colors ${
                  selected
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {locale === "en" ? opt.en : opt.zh}
              </button>
            );
          })}
        </div>
      </div>

      {active.hasEnoughData ? (
        <div className="mt-4 space-y-3">
          <div className="rounded-2xl bg-[var(--bg-subtle)] px-4 py-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />
              <span>{locale === "en" ? active.headlineEn : active.headlineZh}</span>
            </div>
            <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
              {locale === "en" ? active.subtextEn : active.subtextZh}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3">
              <div className="text-[11px] text-[var(--text-secondary)]">
                {t(locale, "入睡变化", "Bedtime Shift")}
              </div>
              <div
                className={`mt-1 text-base font-semibold tabular-nums ${
                  shiftPositive ? "text-[var(--accent-sage)]" : "text-[var(--accent-dusk)]"
                }`}
              >
                {formatShiftValue(active.delayImprovementMin, locale)}
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3">
              <div className="text-[11px] text-[var(--text-secondary)]">
                {t(locale, "夜间多睡", "Sleep Gain")}
              </div>
              <div
                className={`mt-1 text-base font-semibold tabular-nums ${
                  gainPositive ? "text-[var(--accent-amber)]" : "text-[var(--accent-dusk)]"
                }`}
              >
                {formatSleepGain(active.sleepHoursDeltaPerNight, locale)}
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3">
              <div className="text-[11px] text-[var(--text-secondary)]">
                {t(locale, "节律更稳", "Steadier Rhythm")}
              </div>
              <div className="mt-1 text-base font-semibold tabular-nums text-[var(--accent-sage)]">
                {active.consistencyGainPct !== null
                  ? `+${active.consistencyGainPct}%`
                  : "--"}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-2xl bg-[var(--bg-subtle)] p-4 text-xs">
          <div className="font-medium text-[var(--text-primary)]">
            {locale === "en" ? active.headlineEn : active.headlineZh}
          </div>
          <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
            {locale === "en" ? active.subtextEn : active.subtextZh}
          </p>
        </div>
      )}
    </section>
  );
}
