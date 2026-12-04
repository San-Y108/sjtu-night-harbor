"use client";

import { useState } from "react";
import { Check, Clock, Sparkles, X } from "lucide-react";
import { CHRONOTYPE_QUIZ_ITEMS } from "@/lib/chronotype";
import type { InsightsAnalytics, Locale, UserProfile } from "@/lib/types";
import { SheetShell } from "./ActionSheets";
import { t } from "./types-ui";

interface ChronotypeQuizSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  profile: UserProfile;
  insights: InsightsAnalytics;
  onSubmitQuiz: (payload: {
    chronotypeQuizAnswers: number[];
    syncTargetBedtime: boolean;
  }) => Promise<void>;
}

const DEFAULT_QUIZ_ANSWERS = CHRONOTYPE_QUIZ_ITEMS.map(
  (item) => item.options[Math.floor(item.options.length / 2)].score,
);

export function ChronotypeQuizSheet({
  open,
  onClose,
  locale,
  profile,
  insights,
  onSubmitQuiz,
}: ChronotypeQuizSheetProps) {
  const [answers, setAnswers] = useState<number[]>(() =>
    profile.chronotypeQuizAnswers && profile.chronotypeQuizAnswers.length === 5
      ? [...profile.chronotypeQuizAnswers]
      : [...DEFAULT_QUIZ_ANSWERS],
  );
  const [syncTargetBedtime, setSyncTargetBedtime] = useState(true);
  const [saving, setSaving] = useState(false);
  const [calibrated, setCalibrated] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setErrMsg(null);
    try {
      await onSubmitQuiz({
        chronotypeQuizAnswers: answers,
        syncTargetBedtime,
      });
      setCalibrated(true);
    } catch (err) {
      setErrMsg(
        err instanceof Error ? err.message : t(locale, "校准失败，请稍后重试", "Calibration failed"),
      );
    } finally {
      setSaving(false);
    }
  };

  const lifestyle = insights.circadianLifestyleWindows;
  const shiftMin = lifestyle?.shiftMin ?? profile.chronotypeShiftMin ?? 0;
  const shiftLabel =
    shiftMin === 0
      ? t(locale, "标准中间节律", "Standard baseline")
      : shiftMin > 0
        ? t(locale, `自然节律偏晚 +${shiftMin} 分钟`, `Later rhythm +${shiftMin}m`)
        : t(locale, `自然节律偏早 ${shiftMin} 分钟`, `Earlier rhythm ${shiftMin}m`);

  return (
    <SheetShell
      open={open}
      label={t(locale, "5 题测出你的真实生物钟", "45-Second Body Clock Check")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-amber)]">
          <Clock className="h-3.5 w-3.5" />
          <span>{t(locale, "45 秒生物钟校准", "Body Clock Check")}</span>
        </span>
        <button
          type="button"
          aria-label={t(locale, "关闭", "Close")}
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <h2 className="font-sanctuary mt-2 text-lg font-semibold text-[var(--text-primary)]">
        {t(locale, "5 题测出你的真实生物钟", "45-Second Body Clock Check")}
      </h2>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">
        {t(
          locale,
          "据此动态微调你的 24 小时精力曲线、褪黑素窗口以及运动与晚餐建议。",
          "Tailors your 24h energy curve, melatonin window, workout & dinner timings.",
        )}
      </p>

      {/* Calibrated Live Result Card */}
      {calibrated && lifestyle && (
        <div className="mt-3 space-y-2 rounded-2xl border border-[var(--accent-sage)]/35 bg-[var(--accent-sage-soft)] p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-sage)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {locale === "en" ? lifestyle.chronotypeLabelEn : lifestyle.chronotypeLabelZh}
              </span>
            </span>
            <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] tabular-nums text-[var(--text-primary)]">
              {shiftLabel}
            </span>
          </div>
          <p className="text-[var(--text-primary)]">
            {t(
              locale,
              `已为你刷新褪黑素窗口：${insights.energyWindows.melatoninWindow} · 建议入睡 ${profile.targetBedtime}`,
              `Updated melatonin window: ${insights.energyWindows.melatoninWindow} · Target bedtime ${profile.targetBedtime}`,
            )}
          </p>
        </div>
      )}

      {/* 5 Questions */}
      <div className="mt-4 space-y-3.5">
        {CHRONOTYPE_QUIZ_ITEMS.map((item, qIdx) => (
          <div key={item.id} className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 text-xs">
            <p className="font-medium text-[var(--text-primary)]">
              {locale === "en" ? item.questionEn : item.questionZh}
            </p>
            <div className="mt-2.5 space-y-1.5">
              {item.options.map((opt) => {
                const selected = answers[qIdx] === opt.score;
                return (
                  <button
                    key={opt.score}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setAnswers((prev) => prev.map((v, i) => (i === qIdx ? opt.score : v)))
                    }
                    className={`flex min-h-[34px] w-full items-center justify-between rounded-xl px-3 py-1.5 text-left text-[11px] transition-colors ${
                      selected
                        ? "bg-[var(--accent-amber-soft)] font-medium text-[var(--accent-amber)] ring-1 ring-[var(--accent-amber)]/35"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span>{locale === "en" ? opt.labelEn : opt.labelZh}</span>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Sync Target Bedtime Option */}
      <label className="mt-3.5 flex cursor-pointer items-center gap-2.5 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
        <input
          type="checkbox"
          checked={syncTargetBedtime}
          onChange={(e) => setSyncTargetBedtime(e.target.checked)}
          className="h-4 w-4 shrink-0 accent-[var(--accent-amber)]"
        />
        <span>
          {t(locale, "同步微调我的目标入睡时间", "Also sync my target bedtime")}
        </span>
      </label>

      {errMsg && (
        <p className="mt-3 rounded-xl bg-[var(--accent-dusk-soft)] px-3 py-2 text-xs text-[var(--accent-dusk)]">
          {errMsg}
        </p>
      )}

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-amber)] px-4 text-sm font-semibold text-[var(--accent-amber-ink)] disabled:opacity-60"
        >
          <Check className="h-4 w-4" />
          <span>
            {saving
              ? t(locale, "校准中...", "Calibrating...")
              : calibrated
                ? t(locale, "重新保存校准", "Re-save Calibration")
                : t(locale, "保存并校准节律", "Save & Calibrate Rhythm")}
          </span>
        </button>

        {calibrated && (
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-full bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)]"
          >
            {t(locale, "完成", "Done")}
          </button>
        )}
      </div>
    </SheetShell>
  );
}
