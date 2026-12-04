"use client";

import { HeartPulse } from "lucide-react";
import type { WearableInsightsSummary } from "@/lib/types";

interface WearableStageCardProps {
  wearable: WearableInsightsSummary;
}

export function WearableStageCard({ wearable }: WearableStageCardProps) {
  if (!wearable.hasWearableData) {
    return (
      <section className="rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F2EDE4]">
          <HeartPulse className="h-4 w-4 text-[#7CA98E]" />
          <span>睡眠阶段与身体恢复</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#ABA7A0]">
          {wearable.interpretation}
        </p>
      </section>
    );
  }

  const hasStages =
    wearable.deepPct !== null ||
    wearable.corePct !== null ||
    wearable.remPct !== null;

  const totalHours = wearable.totalSleepMin
    ? (wearable.totalSleepMin / 60).toFixed(1)
    : "--";

  return (
    <section className="rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F2EDE4]">
          <HeartPulse className="h-4 w-4 text-[#7CA98E]" />
          <span>睡眠阶段与身体恢复</span>
        </div>
        <span className="text-xs tabular-nums text-[#ABA7A0]">
          {wearable.latestDate} · {totalHours}h
        </span>
      </div>

      {/* Stacked proportional sleep-stage bar */}
      {hasStages && (
        <div className="mt-4 space-y-2">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
            {Boolean(wearable.deepPct) && (
              <div
                style={{ width: `${wearable.deepPct}%` }}
                className="bg-[#9A9ED6]"
                title={`深睡 ${wearable.deepPct}%`}
              />
            )}
            {Boolean(wearable.corePct) && (
              <div
                style={{ width: `${wearable.corePct}%` }}
                className="bg-[#7CA98E]"
                title={`核心 ${wearable.corePct}%`}
              />
            )}
            {Boolean(wearable.remPct) && (
              <div
                style={{ width: `${wearable.remPct}%` }}
                className="bg-[#E0A458]"
                title={`快速眼动 ${wearable.remPct}%`}
              />
            )}
            {Boolean(wearable.awakePct) && (
              <div
                style={{ width: `${wearable.awakePct}%` }}
                className="bg-white/25"
                title={`清醒 ${wearable.awakePct}%`}
              />
            )}
          </div>

          <div className="flex flex-wrap gap-3 text-[11px] text-[#ABA7A0]">
            {wearable.deepPct !== null && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="h-2 w-2 rounded-full bg-[#9A9ED6]" />
                深睡 {wearable.deepPct}%
              </span>
            )}
            {wearable.corePct !== null && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="h-2 w-2 rounded-full bg-[#7CA98E]" />
                核心 {wearable.corePct}%
              </span>
            )}
            {wearable.remPct !== null && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="h-2 w-2 rounded-full bg-[#E0A458]" />
                快速眼动 {wearable.remPct}%
              </span>
            )}
            {wearable.awakePct !== null && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="h-2 w-2 rounded-full bg-white/30" />
                清醒 {wearable.awakePct}%
              </span>
            )}
          </div>
        </div>
      )}

      {/* HRV & Resting HR badges */}
      {(wearable.hrvSdnnMs !== null || wearable.restingHrBpm !== null) && (
        <div className="mt-3.5 flex flex-wrap gap-2 text-xs">
          {wearable.hrvSdnnMs !== null && (
            <span className="rounded-full bg-[#090B12]/55 px-3 py-1.5 tabular-nums text-[#F2EDE4]">
              心率变异性 (HRV) {wearable.hrvSdnnMs} ms
              {wearable.hrvTrendDeltaMs !== null && (
                <span className="ml-1.5 text-[#7CA98E]">
                  ({wearable.hrvTrendDeltaMs >= 0 ? "+" : ""}
                  {wearable.hrvTrendDeltaMs})
                </span>
              )}
            </span>
          )}
          {wearable.restingHrBpm !== null && (
            <span className="rounded-full bg-[#090B12]/55 px-3 py-1.5 tabular-nums text-[#F2EDE4]">
              静息心率 {wearable.restingHrBpm} bpm
            </span>
          )}
        </div>
      )}

      <p className="mt-3.5 rounded-2xl bg-[#090B12]/50 px-3.5 py-2.5 text-xs leading-relaxed text-[#ABA7A0]">
        {wearable.interpretation}
      </p>
    </section>
  );
}
