"use client";

import { useState } from "react";
import { Check, FlaskConical, Play, Sparkles, XCircle } from "lucide-react";
import type {
  ExperimentEvaluation,
  Locale,
  SelfExperiment,
  TagDiscovery,
} from "@/lib/types";
import { t } from "./types-ui";

interface ExperimentLabCardProps {
  experiments: SelfExperiment[];
  evaluation: ExperimentEvaluation | null;
  tagDiscoveries: TagDiscovery[];
  locale: Locale;
  onExperimentAction: (payload: {
    action: "start_preset" | "log_today" | "stop";
    presetKey?: string;
    experimentId?: string;
    adhered?: boolean;
  }) => Promise<void>;
}

const EXPERIMENT_PRESETS = [
  {
    key: "no_caffeine_15",
    zh: "15:00 后不喝咖啡因",
    en: "No caffeine after 15:00",
  },
  {
    key: "charger_on_desk",
    zh: "手机放书桌充电",
    en: "Charge phone at desk",
  },
  {
    key: "me_time_15",
    zh: "睡前 15 分钟专属时光",
    en: "15m guilt-free wind-down",
  },
  {
    key: "morning_daylight_9",
    zh: "周末 09:00 前晒太阳",
    en: "Morning daylight before 09:00",
  },
];

function formatDeltaMin(val: number | null, locale: Locale): string {
  if (val === null) return "--";
  const abs = Math.abs(Math.round(val));
  const sign = val > 0 ? "+" : val < 0 ? "-" : "";
  return locale === "en" ? `${sign}${abs}m` : `${sign}${abs} 分`;
}

export function ExperimentLabCard({
  experiments,
  evaluation,
  tagDiscoveries,
  locale,
  onExperimentAction,
}: ExperimentLabCardProps) {
  const [busy, setBusy] = useState(false);

  const activeExperiment =
    evaluation?.experiment ?? experiments.find((e) => e.active) ?? null;

  const runAction = async (payload: Parameters<ExperimentLabCardProps["onExperimentAction"]>[0]) => {
    setBusy(true);
    try {
      await onExperimentAction(payload);
    } finally {
      setBusy(false);
    }
  };

  const adheredCount = evaluation?.adheredDays ?? 0;
  const nonAdheredCount = evaluation?.nonAdheredDays ?? 0;
  const totalLogged = activeExperiment?.logs.length ?? 0;
  const adheredPct =
    adheredCount + nonAdheredCount > 0
      ? Math.round((adheredCount / (adheredCount + nonAdheredCount)) * 100)
      : 50;

  return (
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]">
            <FlaskConical className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {t(locale, "7 天微习惯实验", "7-Day Sleep Habit Lab")}
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {t(
                locale,
                "每次只试一个温柔的小改变，对比坚持与否的睡眠差异",
                "Try one small habit for 7 days and compare adhered vs. skipped nights",
              )}
            </p>
          </div>
        </div>

        {activeExperiment && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runAction({ action: "stop", experimentId: activeExperiment.id })
            }
            className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-60"
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>{t(locale, "换一个实验", "Switch")}</span>
          </button>
        )}
      </div>

      {activeExperiment ? (
        <div className="mt-4 space-y-4">
          {/* Active Experiment Header + 1-Tap Check-In */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--bg-subtle)] p-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[var(--accent-sage-soft)] px-2.5 py-0.5 text-[10px] font-medium tabular-nums text-[var(--accent-sage)]">
                  {totalLogged} / {activeExperiment.targetDays} {t(locale, "天", "days")}
                </span>
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {locale === "en"
                    ? activeExperiment.titleEn
                    : activeExperiment.titleZh}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {locale === "en"
                  ? activeExperiment.hypothesisEn
                  : activeExperiment.hypothesisZh}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction({
                    action: "log_today",
                    experimentId: activeExperiment.id,
                    adhered: true,
                  })
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--accent-sage)] px-3.5 text-xs font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{t(locale, "今日已做到", "Done Today")}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction({
                    action: "log_today",
                    experimentId: activeExperiment.id,
                    adhered: false,
                  })
                }
                className="inline-flex min-h-[36px] items-center rounded-full bg-[var(--bg-surface)] px-3.5 text-xs text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)] hover:text-[var(--text-primary)] disabled:opacity-60"
              >
                {t(locale, "今天先算了", "Skipped Today")}
              </button>
            </div>
          </div>

          {/* Adhered vs Non-Adhered Split Comparison */}
          {evaluation && (
            <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--accent-sage)]">
                  {t(locale, `坚持的日子 (${adheredCount}天)`, `Adhered (${adheredCount}d)`)}
                </span>
                <span className="text-[var(--text-secondary)]">
                  {t(locale, `未坚持的日子 (${nonAdheredCount}天)`, `Skipped (${nonAdheredCount}d)`)}
                </span>
              </div>

              <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                <div
                  style={{ width: `${adheredPct}%` }}
                  className="h-full rounded-full bg-[var(--accent-sage)] transition-all"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {t(locale, "入睡提前", "Bedtime Shift")}
                  </div>
                  <div className="mt-0.5 font-medium tabular-nums text-[var(--text-primary)]">
                    {formatDeltaMin(evaluation.avgDelayDeltaMin, locale)}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {t(locale, "入睡等待", "Fall-Asleep")}
                  </div>
                  <div className="mt-0.5 font-medium tabular-nums text-[var(--text-primary)]">
                    {formatDeltaMin(evaluation.avgSolDeltaMin, locale)}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {t(locale, "次日踏实度", "Restfulness")}
                  </div>
                  <div className="mt-0.5 font-medium tabular-nums text-[var(--accent-amber)]">
                    {evaluation.avgSqsDelta !== null
                      ? `${evaluation.avgSqsDelta > 0 ? "+" : ""}${evaluation.avgSqsDelta}`
                      : "--"}
                  </div>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {locale === "en" ? evaluation.statusTextEn : evaluation.statusTextZh}
              </p>
            </div>
          )}
        </div>
      ) : (
        /* Preset Experiment Selector */
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {EXPERIMENT_PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              disabled={busy}
              onClick={() =>
                runAction({ action: "start_preset", presetKey: preset.key })
              }
              className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-subtle)] px-4 py-3 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)] disabled:opacity-60"
            >
              <span>{locale === "en" ? preset.en : preset.zh}</span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-sage-soft)] px-2.5 py-1 text-[10px] text-[var(--accent-sage)]">
                <Play className="h-2.5 w-2.5" />
                <span>{t(locale, "开始 7 天", "Start 7d")}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Tag Discoveries List */}
      {tagDiscoveries.length > 0 && (
        <div className="mt-4 border-t border-[var(--border-hairline)] pt-4">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            <span>{t(locale, "日常小标签观察", "Lifestyle Tag Observations")}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {tagDiscoveries.map((item) => (
              <div
                key={item.tag}
                className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center justify-between font-medium text-[var(--text-primary)]">
                  <span>{locale === "en" ? item.labelEn : item.labelZh}</span>
                  <span className="text-[10px] tabular-nums text-[var(--text-muted)]">
                    {t(locale, `记录 ${item.count} 次`, `${item.count}x`)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {locale === "en" ? item.insightEn : item.insightZh}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
