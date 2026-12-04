"use client";

import type { EarlyClassComparisonSummary } from "@/lib/types";
import { formatDelayMinutesHuman } from "./types-ui";

interface EarlyClassComparisonCardProps {
  comparison: EarlyClassComparisonSummary;
}

export function EarlyClassComparisonCard({
  comparison,
}: EarlyClassComparisonCardProps) {
  return (
    <section className="rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
      <h2 className="text-sm font-semibold text-[#F2EDE4]">
        早八前夜 vs 非早八前夜对比
      </h2>

      <div className="mt-3.5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#090B12]/50 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[#E0A458]">
            <span>早八前夜</span>
            <span className="tabular-nums">{comparison.earlyNightsCount} 晚</span>
          </div>
          <div className="mt-2 text-xl font-medium tabular-nums text-[#F2EDE4]">
            {comparison.earlyAvgSleepHours !== null
              ? `${comparison.earlyAvgSleepHours}h`
              : "--"}
          </div>
          <div className="mt-1 text-[11px] tabular-nums text-[#ABA7A0]">
            {formatDelayMinutesHuman(comparison.earlyAvgDelayMin)}
          </div>
        </div>

        <div className="rounded-2xl bg-[#090B12]/50 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[#7CA98E]">
            <span>非早八前夜</span>
            <span className="tabular-nums">{comparison.normalNightsCount} 晚</span>
          </div>
          <div className="mt-2 text-xl font-medium tabular-nums text-[#F2EDE4]">
            {comparison.normalAvgSleepHours !== null
              ? `${comparison.normalAvgSleepHours}h`
              : "--"}
          </div>
          <div className="mt-1 text-[11px] tabular-nums text-[#ABA7A0]">
            {formatDelayMinutesHuman(comparison.normalAvgDelayMin)}
          </div>
        </div>
      </div>

      <p className="mt-3.5 text-xs leading-relaxed text-[#ABA7A0]">
        {comparison.summaryTip}
      </p>
    </section>
  );
}
