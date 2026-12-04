"use client";

import { useState } from "react";
import { CalendarDays, GraduationCap, Moon, Sparkles } from "lucide-react";
import type {
  FourteenDayRiskCell,
  Locale,
  SleepBankingPlan,
} from "@/lib/types";
import { t } from "./types-ui";

interface SemesterHeatmapCardProps {
  heatmap: FourteenDayRiskCell[];
  sleepBanking: SleepBankingPlan;
  locale: Locale;
  onOpenPlannerSheet?: () => void;
}

export function SemesterHeatmapCard({
  heatmap,
  sleepBanking,
  locale,
  onOpenPlannerSheet,
}: SemesterHeatmapCardProps) {
  const defaultSelected =
    heatmap.find((c) => c.riskLevel === "crunch_ahead")?.date ??
    heatmap.find((c) => c.riskLevel === "busy")?.date ??
    heatmap[0]?.date ??
    null;

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const activeDate =
    selectedDate && heatmap.some((c) => c.date === selectedDate)
      ? selectedDate
      : defaultSelected;
  const activeCell = heatmap.find((c) => c.date === activeDate) ?? heatmap[0] ?? null;

  return (
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-2"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-dusk-soft)] text-[var(--accent-dusk)]">
            <CalendarDays className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {t(locale, "未来 14 天作息承压热力图", "14-Day DDL & Sleep Risk Radar")}
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {t(
                locale,
                "提前一周看清 DDL 堆叠与早八密集日，提早存好睡眠余量",
                "Spot upcoming DDL clusters & 8 AM days early so you can bank rest ahead",
              )}
            </p>
          </div>
        </div>

        {/* Compact Risk Legend */}
        <div className="flex items-center gap-2 text-[10px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[var(--bg-subtle)] ring-1 ring-[var(--border-hairline)]" />
            <span>{t(locale, "平稳", "Calm")}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[var(--accent-amber)]" />
            <span>{t(locale, "偏忙", "Busy")}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[var(--accent-dusk)]" />
            <span>{t(locale, "承压", "Crunch")}</span>
          </span>
        </div>
      </div>

      {/* Sleep Banking Banner */}
      {sleepBanking.active && (
        <div className="mt-3.5 flex flex-wrap items-start justify-between gap-2.5 rounded-2xl border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)] p-3.5 text-xs">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-semibold text-[var(--accent-amber)]">
              <span className="inline-flex items-center gap-1.5">
                <Moon className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {locale === "en" ? sleepBanking.headlineEn : sleepBanking.headlineZh}
                </span>
              </span>
              <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] tabular-nums">
                +{sleepBanking.recommendedExtraMin}m
              </span>
            </div>
            <p className="leading-relaxed text-[var(--text-primary)]">
              {locale === "en" ? sleepBanking.detailEn : sleepBanking.detailZh}
            </p>
          </div>
        </div>
      )}

      {/* 2 x 7 Interactive Tile Grid */}
      <div className="mt-4 grid min-w-0 grid-cols-7 gap-1">
        {heatmap.map((cell) => {
          const isSelected = cell.date === activeCell?.date;
          const toneCls =
            cell.riskLevel === "crunch_ahead"
              ? "bg-[var(--accent-dusk-soft)] text-[var(--accent-dusk)] ring-1 ring-[var(--accent-dusk)]/30"
              : cell.riskLevel === "busy"
                ? "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]";

          const tileLabel =
            locale === "en"
              ? cell.dayLabelEn === "Tomorrow"
                ? "Tmrw"
                : cell.dayLabelEn
              : cell.dayLabelZh;

          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => setSelectedDate(cell.date)}
              aria-pressed={isSelected}
              className={`flex min-h-[58px] min-w-0 flex-col items-center justify-between rounded-2xl px-0.5 py-2 text-center transition-all ${toneCls} ${
                isSelected ? "ring-2 ring-[var(--text-primary)]/45" : ""
              }`}
            >
              <span className="max-w-full truncate text-[10px] font-medium leading-tight">
                {tileLabel}
              </span>
              <span className="text-xs font-semibold tabular-nums">
                {cell.ddlCount > 0
                  ? t(locale, `${cell.ddlCount}件`, `${cell.ddlCount}`)
                  : "·"}
              </span>
              <span className="text-[9px] opacity-80">
                {cell.has8amClass ? t(locale, "早八", "8AM") : ""}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Day Detail Row */}
      {activeCell && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3 text-xs">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-medium text-[var(--text-primary)]">
              <span>
                {locale === "en" ? activeCell.dayLabelEn : activeCell.dayLabelZh} (
                {activeCell.date.slice(5)})
              </span>
              {activeCell.has8amClass && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--accent-amber)]">
                  <GraduationCap className="h-3 w-3" />
                  <span>{t(locale, "当日有早八", "8 AM class")}</span>
                </span>
              )}
              <span className="text-[11px] tabular-nums text-[var(--text-secondary)]">
                {activeCell.ddlCount > 0
                  ? t(locale, `${activeCell.ddlCount} 项待交`, `${activeCell.ddlCount} DDL(s)`)
                  : t(locale, "无压线作业", "No DDLs due")}
              </span>
            </div>

            {activeCell.taskTitles.length > 0 && (
              <p className="truncate text-[11px] text-[var(--text-secondary)]">
                {activeCell.taskTitles.join(" · ")}
              </p>
            )}
          </div>

          {onOpenPlannerSheet && (
            <button
              type="button"
              onClick={onOpenPlannerSheet}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)] hover:opacity-85"
            >
              <Sparkles className="h-3 w-3 text-[var(--accent-amber)]" />
              <span>{t(locale, "去明日排期", "Open Planner")}</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
