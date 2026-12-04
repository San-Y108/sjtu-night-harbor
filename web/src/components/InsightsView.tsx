"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import type {
  InsightsAnalytics,
  Locale,
  PilotMetricsSummary,
  UserProfile,
} from "@/lib/types";
import { CauseBreakdownCard } from "./CauseBreakdownCard";
import { EarlyClassComparisonCard } from "./EarlyClassComparisonCard";
import { SleepDebtChart } from "./SleepDebtChart";
import { WearableStageCard } from "./WearableStageCard";
import { WhatIfSimulatorCard } from "./WhatIfSimulatorCard";
import { formatDelayMinutesHuman, t } from "./types-ui";

interface InsightsViewProps {
  profile: UserProfile;
  summary: PilotMetricsSummary;
  insights: InsightsAnalytics;
  locale: Locale;
  onDemoSwitch: (action: "load" | "clear") => Promise<void>;
}

export function InsightsView({
  profile,
  summary,
  insights,
  locale,
  onDemoSwitch,
}: InsightsViewProps) {
  const [switching, setSwitching] = useState(false);

  const avgHours =
    summary.avgSleepMin !== null ? `${(summary.avgSleepMin / 60).toFixed(1)}h` : "--";
  const regularity =
    summary.sriScore !== null
      ? `${summary.sriScore}%`
      : t(locale, "2天+生成", "2+ nights");
  const avgDelay = formatDelayMinutesHuman(summary.avgBedtimeDelayGapMin, locale);

  const handleToggleDemo = async (action: "load" | "clear") => {
    setSwitching(true);
    try {
      await onDemoSwitch(action);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 4-Metric Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div
          style={{ boxShadow: "var(--card-shadow)" }}
          className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
        >
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(locale, "7 日均睡", "7-Day Avg")}
          </div>
          <div className="mt-1 text-xl font-medium tabular-nums text-[var(--text-primary)]">
            {avgHours}
          </div>
        </div>
        <div
          style={{ boxShadow: "var(--card-shadow)" }}
          className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
        >
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(locale, "作息规律度", "Regularity")}
          </div>
          <div className="mt-1 text-xl font-medium tabular-nums text-[var(--accent-sage)]">
            {regularity}
          </div>
        </div>
        <div
          style={{ boxShadow: "var(--card-shadow)" }}
          className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
        >
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(locale, "平均晚睡差", "Avg Delay")}
          </div>
          <div className="mt-1 text-xl font-medium tabular-nums text-[var(--accent-lavender)]">
            {avgDelay}
          </div>
        </div>
        <div
          style={{ boxShadow: "var(--card-shadow)" }}
          className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
        >
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(locale, "当前睡眠债", "Sleep Debt")}
          </div>
          <div className="mt-1 text-xl font-medium tabular-nums text-[var(--accent-amber)]">
            {insights.sleepDebtHours}h
          </div>
        </div>
      </div>

      {/* 2-Column Bento Charts + What-If Simulator */}
      <div className="grid gap-5 lg:grid-cols-2">
        <WhatIfSimulatorCard profile={profile} locale={locale} />

        <SleepDebtChart
          dailySeries={insights.dailySeries}
          sleepDebtHours={insights.sleepDebtHours}
          debtRecoveryTip={insights.debtRecoveryTip}
          locale={locale}
        />

        <CauseBreakdownCard causeAttribution={insights.causeAttribution} locale={locale} />

        <EarlyClassComparisonCard comparison={insights.earlyClassComparison} locale={locale} />

        <WearableStageCard wearable={insights.wearableInsights} locale={locale} />
      </div>

      {/* 1-Tap Showcase Switcher Card */}
      <section
        style={{ boxShadow: "var(--card-shadow)" }}
        className="flex flex-wrap items-center justify-between gap-3 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex items-start gap-2.5 text-xs">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
          <div>
            <div className="font-medium text-[var(--text-primary)]">
              {profile.isDemoMode
                ? t(locale, "当前处于「7 天交大示例视角」", "Viewing 7-Day SJTU Demo Data")
                : t(locale, "当前处于「我的真实记录视角」", "Viewing Your Own Logs")}
            </div>
            <p className="mt-0.5 text-[var(--text-secondary)]">
              {profile.isDemoMode
                ? t(
                    locale,
                    "随时可以清空示例，只保留你自己的睡眠与作业记录。",
                    "Clear the sample data anytime to track only your own nights and deadlines.",
                  )
                : t(
                    locale,
                    "如果想先看看 7 天趋势图效果，也可随时载入交大示例数据体验。",
                    "Want to preview a full 7-day trend? Load the sample dataset anytime.",
                  )}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={switching}
          onClick={() => handleToggleDemo(profile.isDemoMode ? "clear" : "load")}
          className="min-h-[42px] rounded-full bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)] transition-colors hover:opacity-85 disabled:opacity-60"
        >
          {switching
            ? t(locale, "切换中...", "Switching...")
            : profile.isDemoMode
              ? t(locale, "清空示例，记录我自己", "Clear demo & track mine")
              : t(locale, "切换为 7 天交大示例", "Load 7-day sample")}
        </button>
      </section>
    </div>
  );
}
