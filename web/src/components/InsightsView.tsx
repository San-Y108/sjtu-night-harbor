"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import type {
  InsightsAnalytics,
  PilotMetricsSummary,
  UserProfile,
} from "@/lib/types";
import { CauseBreakdownCard } from "./CauseBreakdownCard";
import { EarlyClassComparisonCard } from "./EarlyClassComparisonCard";
import { SleepDebtChart } from "./SleepDebtChart";
import { WearableStageCard } from "./WearableStageCard";
import { formatDelayMinutesHuman } from "./types-ui";

interface InsightsViewProps {
  profile: UserProfile;
  summary: PilotMetricsSummary;
  insights: InsightsAnalytics;
  onDemoSwitch: (action: "load" | "clear") => Promise<void>;
}

export function InsightsView({
  profile,
  summary,
  insights,
  onDemoSwitch,
}: InsightsViewProps) {
  const [switching, setSwitching] = useState(false);

  const avgHours =
    summary.avgSleepMin !== null ? `${(summary.avgSleepMin / 60).toFixed(1)}h` : "--";
  const regularity =
    summary.sriScore !== null ? `${summary.sriScore}%` : "2天+生成";
  const avgDelay = formatDelayMinutesHuman(summary.avgBedtimeDelayGapMin);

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
        <div className="rounded-[22px] bg-[#131624]/85 p-4 ring-1 ring-white/[0.05]">
          <div className="text-[11px] text-[#ABA7A0]">7 日均睡</div>
          <div className="mt-1 text-xl font-medium tabular-nums text-[#F2EDE4]">
            {avgHours}
          </div>
        </div>
        <div className="rounded-[22px] bg-[#131624]/85 p-4 ring-1 ring-white/[0.05]">
          <div className="text-[11px] text-[#ABA7A0]">作息规律度</div>
          <div className="mt-1 text-xl font-medium tabular-nums text-[#7CA98E]">
            {regularity}
          </div>
        </div>
        <div className="rounded-[22px] bg-[#131624]/85 p-4 ring-1 ring-white/[0.05]">
          <div className="text-[11px] text-[#ABA7A0]">平均晚睡差</div>
          <div className="mt-1 text-xl font-medium tabular-nums text-[#9A9ED6]">
            {avgDelay}
          </div>
        </div>
        <div className="rounded-[22px] bg-[#131624]/85 p-4 ring-1 ring-white/[0.05]">
          <div className="text-[11px] text-[#ABA7A0]">当前睡眠债</div>
          <div className="mt-1 text-xl font-medium tabular-nums text-[#E0A458]">
            {insights.sleepDebtHours}h
          </div>
        </div>
      </div>

      {/* 2-Column Bento Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <SleepDebtChart
          dailySeries={insights.dailySeries}
          sleepDebtHours={insights.sleepDebtHours}
          debtRecoveryTip={insights.debtRecoveryTip}
        />

        <CauseBreakdownCard causeAttribution={insights.causeAttribution} />

        <EarlyClassComparisonCard comparison={insights.earlyClassComparison} />

        <WearableStageCard wearable={insights.wearableInsights} />
      </div>

      {/* 1-Tap Showcase Switcher Card */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
        <div className="flex items-start gap-2.5 text-xs">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#E0A458]" />
          <div>
            <div className="font-medium text-[#F2EDE4]">
              {profile.isDemoMode
                ? "当前处于「7 天交大示例视角」"
                : "当前处于「我的真实记录视角」"}
            </div>
            <p className="mt-0.5 text-[#ABA7A0]">
              {profile.isDemoMode
                ? "随时可以清空示例，只保留你自己的睡眠与作业记录。"
                : "如果想先看看 7 天趋势图效果，也可随时载入交大示例数据体验。"}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={switching}
          onClick={() => handleToggleDemo(profile.isDemoMode ? "clear" : "load")}
          className="min-h-[42px] rounded-full bg-white/[0.08] px-4 text-xs font-medium text-[#F2EDE4] transition-colors hover:bg-white/[0.14] disabled:opacity-60"
        >
          {switching
            ? "切换中..."
            : profile.isDemoMode
              ? "清空示例，记录我自己"
              : "切换为 7 天交大示例"}
        </button>
      </section>
    </div>
  );
}
