"use client";

import { HeartPulse } from "lucide-react";
import type { Locale, WearableInsightsSummary } from "@/lib/types";
import { t } from "./types-ui";

interface WearableStageCardProps {
  wearable: WearableInsightsSummary;
  locale: Locale;
}

export function WearableStageCard({ wearable, locale }: WearableStageCardProps) {
  if (!wearable.hasWearableData) {
    return (
      <section
        style={{ boxShadow: "var(--card-shadow)" }}
        className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <HeartPulse className="h-4 w-4 text-[var(--accent-sage)]" />
          <span>{t(locale, "睡眠阶段与身体恢复", "Sleep Stages & Recovery")}</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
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
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <HeartPulse className="h-4 w-4 text-[var(--accent-sage)]" />
          <span>{t(locale, "睡眠阶段与身体恢复", "Sleep Stages & Recovery")}</span>
        </div>
        <span className="text-xs tabular-nums text-[var(--text-secondary)]">
          {wearable.latestDate} · {totalHours}h
        </span>
      </div>

      {hasStages && (
        <div className="mt-4 space-y-2">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            {Boolean(wearable.deepPct) && (
              <div
                style={{ width: `${wearable.deepPct}%` }}
                className="bg-[var(--accent-lavender)]"
                title={`${t(locale, "深睡", "Deep")} ${wearable.deepPct}%`}
              />
            )}
            {Boolean(wearable.corePct) && (
              <div
                style={{ width: `${wearable.corePct}%` }}
                className="bg-[var(--accent-sage)]"
                title={`${t(locale, "核心", "Core")} ${wearable.corePct}%`}
              />
            )}
            {Boolean(wearable.remPct) && (
              <div
                style={{ width: `${wearable.remPct}%` }}
                className="bg-[var(--accent-amber)]"
                title={`${t(locale, "快速眼动", "REM")} ${wearable.remPct}%`}
              />
            )}
            {Boolean(wearable.awakePct) && (
              <div
                style={{ width: `${wearable.awakePct}%` }}
                className="bg-[var(--text-muted)]/40"
                title={`${t(locale, "清醒", "Awake")} ${wearable.awakePct}%`}
              />
            )}
          </div>

          <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-secondary)]">
            {wearable.deepPct !== null && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-lavender)]" />
                {t(locale, "深睡", "Deep")} {wearable.deepPct}%
              </span>
            )}
            {wearable.corePct !== null && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-sage)]" />
                {t(locale, "核心", "Core")} {wearable.corePct}%
              </span>
            )}
            {wearable.remPct !== null && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-amber)]" />
                {t(locale, "快速眼动", "REM")} {wearable.remPct}%
              </span>
            )}
            {wearable.awakePct !== null && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="h-2 w-2 rounded-full bg-[var(--text-muted)]/50" />
                {t(locale, "清醒", "Awake")} {wearable.awakePct}%
              </span>
            )}
          </div>
        </div>
      )}

      {(wearable.hrvSdnnMs !== null || wearable.restingHrBpm !== null) && (
        <div className="mt-3.5 flex flex-wrap gap-2 text-xs">
          {wearable.hrvSdnnMs !== null && (
            <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 tabular-nums text-[var(--text-primary)]">
              {t(locale, "心率变异性 (HRV)", "HRV")} {wearable.hrvSdnnMs} ms
              {wearable.hrvTrendDeltaMs !== null && (
                <span className="ml-1.5 text-[var(--accent-sage)]">
                  ({wearable.hrvTrendDeltaMs >= 0 ? "+" : ""}
                  {wearable.hrvTrendDeltaMs})
                </span>
              )}
            </span>
          )}
          {wearable.restingHrBpm !== null && (
            <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 tabular-nums text-[var(--text-primary)]">
              {t(locale, "静息心率", "Resting HR")} {wearable.restingHrBpm} bpm
            </span>
          )}
        </div>
      )}

      <p className="mt-3.5 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        {wearable.interpretation}
      </p>
    </section>
  );
}
