"use client";

import type { EarlyClassComparisonSummary, Locale } from "@/lib/types";
import { formatDelayMinutesHuman, t } from "./types-ui";

interface EarlyClassComparisonCardProps {
  comparison: EarlyClassComparisonSummary;
  locale: Locale;
}

export function EarlyClassComparisonCard({
  comparison,
  locale,
}: EarlyClassComparisonCardProps) {
  return (
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
    >
      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
        {t(locale, "早八前夜 vs 非早八前夜对比", "Before 8 AM Classes vs Open Mornings")}
      </h2>

      <div className="mt-3.5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--accent-amber)]">
            <span>{t(locale, "早八前夜", "Before 8 AM")}</span>
            <span className="tabular-nums">
              {t(locale, `${comparison.earlyNightsCount} 晚`, `${comparison.earlyNightsCount}n`)}
            </span>
          </div>
          <div className="mt-2 text-xl font-medium tabular-nums text-[var(--text-primary)]">
            {comparison.earlyAvgSleepHours !== null
              ? `${comparison.earlyAvgSleepHours}h`
              : "--"}
          </div>
          <div className="mt-1 text-[11px] tabular-nums text-[var(--text-secondary)]">
            {formatDelayMinutesHuman(comparison.earlyAvgDelayMin, locale)}
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--accent-sage)]">
            <span>{t(locale, "非早八前夜", "No 8 AM")}</span>
            <span className="tabular-nums">
              {t(locale, `${comparison.normalNightsCount} 晚`, `${comparison.normalNightsCount}n`)}
            </span>
          </div>
          <div className="mt-2 text-xl font-medium tabular-nums text-[var(--text-primary)]">
            {comparison.normalAvgSleepHours !== null
              ? `${comparison.normalAvgSleepHours}h`
              : "--"}
          </div>
          <div className="mt-1 text-[11px] tabular-nums text-[var(--text-secondary)]">
            {formatDelayMinutesHuman(comparison.normalAvgDelayMin, locale)}
          </div>
        </div>
      </div>

      <p className="mt-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        {comparison.summaryTip}
      </p>
    </section>
  );
}
