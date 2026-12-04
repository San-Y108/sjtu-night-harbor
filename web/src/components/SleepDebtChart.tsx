"use client";

import { useState } from "react";
import type { DailyInsightPoint, Locale } from "@/lib/types";
import { t } from "./types-ui";

interface SleepDebtChartProps {
  dailySeries: DailyInsightPoint[];
  sleepDebtHours: number;
  debtRecoveryTip: string;
  locale: Locale;
}

export function SleepDebtChart({
  dailySeries,
  sleepDebtHours,
  debtRecoveryTip,
  locale,
}: SleepDebtChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number>(
    Math.max(0, dailySeries.length - 1),
  );

  const hasAnyLogs =
    dailySeries.length > 0 && dailySeries.some((d) => d.sleepHours > 0);
  const targetHours = dailySeries[0]?.targetHours ?? 7.5;

  if (!hasAnyLogs) {
    const emptyTargetY = 62;
    const placeholders = [0, 1, 2, 3, 4, 5, 6];
    return (
      <section
        style={{ boxShadow: "var(--card-shadow)" }}
        className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t(locale, "近 7 日睡眠时长与目标线", "7-Day Sleep vs Target")}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {debtRecoveryTip}
            </p>
          </div>
          <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs text-[var(--text-secondary)]">
            {t(locale, "等待首次记录", "Awaiting 1st log")}
          </span>
        </div>

        <div className="mt-4">
          <svg
            viewBox="0 0 360 116"
            className="h-auto w-full overflow-visible"
            role="img"
            aria-label={t(locale, "近 7 天睡眠目标基线", "7-day sleep target baseline")}
          >
            <line
              x1="54"
              y1={emptyTargetY}
              x2="348"
              y2={emptyTargetY}
              stroke="var(--accent-sage)"
              strokeOpacity="0.6"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />
            <text
              x="4"
              y={emptyTargetY + 3}
              textAnchor="start"
              fill="var(--accent-sage)"
              fontSize="9.5"
              className="tabular-nums"
            >
              {t(locale, "目标", "Target")} {targetHours}h
            </text>

            {placeholders.map((idx) => {
              const slotW = 294 / 7;
              const barW = 22;
              const cx = 54 + slotW * idx + slotW / 2;
              return (
                <rect
                  key={idx}
                  x={cx - barW / 2}
                  y={emptyTargetY + 14}
                  width={barW}
                  height={22}
                  rx={8}
                  fill="var(--bg-subtle)"
                  stroke="var(--border-hairline)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              );
            })}
          </svg>
        </div>

        <p className="mt-2 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          {t(
            locale,
            "还没有个人记录——明早花 10 秒点一次晨间校准，趋势图就会自动长出来。",
            "No personal logs yet—one 10s Morning Check-In tomorrow brings this chart to life.",
          )}
        </p>
      </section>
    );
  }

  const safeIdx = Math.min(selectedIdx, dailySeries.length - 1);
  const selected = dailySeries[safeIdx];
  const maxHours = Math.max(
    9.5,
    ...dailySeries.map((d) => Math.max(d.sleepHours, d.targetHours) + 0.5),
  );
  const targetY = 120 - (targetHours / maxHours) * 96;

  return (
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {t(locale, "近 7 日睡眠时长与目标线", "7-Day Sleep vs Target")}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{debtRecoveryTip}</p>
        </div>
        <span className="rounded-full bg-[var(--accent-amber-soft)] px-3 py-1 text-xs tabular-nums text-[var(--accent-amber)]">
          {t(locale, "累计睡眠债", "Sleep debt")} {sleepDebtHours}h
        </span>
      </div>

      <div className="mt-4">
        <svg
          viewBox="0 0 360 152"
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label={t(locale, "近 7 天睡眠时长柱状图", "7-day sleep duration bar chart")}
        >
          <line
            x1="54"
            y1={targetY}
            x2="348"
            y2={targetY}
            stroke="var(--accent-sage)"
            strokeOpacity="0.55"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x="4"
            y={targetY + 3}
            textAnchor="start"
            fill="var(--accent-sage)"
            fontSize="9.5"
            className="tabular-nums"
          >
            {t(locale, "目标", "Target")} {targetHours}h
          </text>

          {dailySeries.map((day, idx) => {
            const count = dailySeries.length;
            const slotW = 294 / Math.max(count, 1);
            const barW = Math.min(26, slotW * 0.54);
            const cx = 54 + slotW * idx + slotW / 2;
            const barH = Math.max(8, (day.sleepHours / maxHours) * 96);
            const y = 120 - barH;
            const isSelected = idx === safeIdx;
            const metTarget = day.sleepHours >= day.targetHours - 0.3;

            return (
              <g
                key={day.date}
                onClick={() => setSelectedIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={cx - barW / 2}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={8}
                  fill={metTarget ? "var(--accent-sage)" : "var(--accent-amber)"}
                  fillOpacity={isSelected ? 1 : 0.58}
                />
                {isSelected && (
                  <text
                    x={cx}
                    y={y - 6}
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize="10"
                    className="tabular-nums"
                  >
                    {day.sleepHours}h
                  </text>
                )}
                <text
                  x={cx}
                  y={136}
                  textAnchor="middle"
                  fill={isSelected ? "var(--text-primary)" : "var(--text-muted)"}
                  fontSize="10"
                >
                  {day.weekdayLabel}
                </text>
                {day.has8amNextDay && (
                  <text
                    x={cx}
                    y={149}
                    textAnchor="middle"
                    fill="var(--accent-lavender)"
                    fontSize="8.5"
                  >
                    {t(locale, "早八", "8 AM")}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {selected && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
          <span className="font-medium text-[var(--text-primary)]">
            {selected.date}
            {locale === "en" ? " (" : "（"}
            {selected.weekdayLabel}
            {selected.has8amNextDay ? t(locale, " · 次日早八", " · 8 AM next day") : ""}
            {locale === "en" ? ")" : "）"}
          </span>
          <span className="tabular-nums text-[var(--text-secondary)]">
            {t(locale, "睡了", "Slept")} {selected.sleepHours}h ·{" "}
            {t(locale, "踏实度", "Restfulness")} {selected.sqsScore}/10 ·{" "}
            {selected.delayGapMin > 0
              ? t(locale, `比目标晚 ${selected.delayGapMin}m`, `+${selected.delayGapMin}m late`)
              : t(locale, `提前 ${Math.abs(selected.delayGapMin)}m`, `${Math.abs(selected.delayGapMin)}m early`)}
          </span>
        </div>
      )}
    </section>
  );
}
