"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Anchor,
  ArrowLeft,
  Check,
  Clock,
  Headphones,
  Moon,
  Shuffle,
  Sparkles,
  SunDim,
  Volume2,
  Wind,
} from "lucide-react";
import {
  BEDTIME_STEP_META_MAP,
  normalizeBedtimeFlowSteps,
} from "@/lib/bedtime-flow";
import type { BedtimeStepKey, Locale, TomorrowClassAdvice } from "@/lib/types";
import { t } from "./types-ui";
import { useSafeReducedMotion } from "./useSafeReducedMotion";

interface BedtimeZenViewProps {
  locale: Locale;
  targetBedtime: string;
  tomorrowClassAdvice: TomorrowClassAdvice | null;
  ambientPeersCount: number;
  dormQuietMode?: boolean;
  bedtimeFlowSteps?: BedtimeStepKey[];
  onOpenDdlSheet: () => void;
  onOpenMeTime: () => void;
  onOpenRecoverySheet: (mode?: "breath" | "shuffle") => void;
  onOpenDockedCard?: () => void;
  onSwitchToStudio: () => void;
}

export function BedtimeZenView({
  locale,
  targetBedtime,
  tomorrowClassAdvice,
  ambientPeersCount,
  dormQuietMode = false,
  bedtimeFlowSteps,
  onOpenDdlSheet,
  onOpenMeTime,
  onOpenRecoverySheet,
  onOpenDockedCard,
  onSwitchToStudio,
}: BedtimeZenViewProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const sleepAnchor = tomorrowClassAdvice?.recommendedBedtime ?? targetBedtime;
  const steps = normalizeBedtimeFlowSteps(bedtimeFlowSteps);

  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [flowCompleted, setFlowCompleted] = useState(false);
  const [dimLightsAck, setDimLightsAck] = useState(false);

  const safeIdx = Math.min(activeStepIdx, steps.length - 1);
  const currentKey = steps[safeIdx];
  const currentMeta = BEDTIME_STEP_META_MAP[currentKey];

  const getStepActionMeta = (key: BedtimeStepKey) => {
    switch (key) {
      case "park_ddl":
        return {
          label: t(locale, "停靠一件事 · 15s 语音", "Park 1 Task · 15s Voice"),
          icon: Anchor,
          onRun: onOpenDdlSheet,
        };
      case "me_time":
        return {
          label: t(locale, "15m 专属时光", "15m Me-Time"),
          icon: Clock,
          onRun: onOpenMeTime,
        };
      case "sound_mixer":
        return {
          label: t(locale, "打开助眠白噪音", "Open Sound Mixer"),
          icon: Volume2,
          onRun: onOpenMeTime,
        };
      case "sigh_breath":
        return {
          label: t(locale, "60s 生理叹息呼吸", "60s Physiological Sigh"),
          icon: Wind,
          onRun: () => onOpenRecoverySheet("breath"),
        };
      case "mind_shuffle":
        return {
          label: t(locale, "思绪漫游卡片", "Mind Shuffle Cards"),
          icon: Shuffle,
          onRun: () => onOpenRecoverySheet("shuffle"),
        };
      case "dim_lights":
        return {
          label: dimLightsAck
            ? t(locale, "已调暗微光 · 准备关灯", "Screen Dimmed · Lights Out")
            : t(locale, "把屏幕调暗 · 准备关灯", "Dim Screen · Prepare Lights Out"),
          icon: SunDim,
          onRun: () => setDimLightsAck(true),
        };
    }
  };

  const stepAction = getStepActionMeta(currentKey);
  const StepIcon = stepAction.icon;

  const handleAdvanceStep = () => {
    if (safeIdx < steps.length - 1) {
      setActiveStepIdx(safeIdx + 1);
    } else {
      setFlowCompleted(true);
    }
  };

  return (
    <div
      className={`mx-auto flex min-h-[72vh] w-full max-w-md flex-col items-center justify-center px-2 py-8 text-center transition-opacity duration-500 ${
        dimLightsAck ? "opacity-85" : "opacity-100"
      }`}
    >
      {/* Calm Moon-Horizon Breathing Halo */}
      <div className="relative mb-6 flex h-36 w-36 items-center justify-center">
        <motion.div
          animate={
            prefersReducedMotion
              ? undefined
              : { scale: [0.92, 1.12, 0.92], opacity: [0.35, 0.65, 0.35] }
          }
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          style={{ backgroundImage: "var(--backdrop-glow)" }}
          className="absolute inset-0 rounded-full blur-2xl"
        />
        <motion.div
          animate={prefersReducedMotion ? undefined : { scale: [1, 1.04, 1] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          style={{ boxShadow: "var(--card-shadow)" }}
          className="relative flex h-24 w-24 flex-col items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          <Moon className="h-6 w-6 text-[var(--accent-amber)]" />
          <span className="mt-1 text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
            {sleepAnchor}
          </span>
        </motion.div>
      </div>

      {/* Warm Bilingual Headline & Sleep Anchor */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-dusk-soft)] px-3 py-1 text-[11px] text-[var(--accent-dusk)]">
          <Sparkles className="h-3 w-3" />
          <span>
            {t(
              locale,
              `今晚泊岸锚点 · ${sleepAnchor}`,
              `Tonight's sleep anchor · ${sleepAnchor}`,
            )}
          </span>
        </span>
        {dormQuietMode && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-lavender-soft)] px-3 py-1 text-[11px] text-[var(--accent-lavender)]">
            <Headphones className="h-3 w-3" />
            <span>
              {t(locale, "寝室静音 · 建议耳机/静音", "Dorm Quiet · Use headphones")}
            </span>
          </span>
        )}
      </div>

      <h1 className="font-sanctuary mt-4 text-2xl font-semibold leading-snug text-[var(--text-primary)]">
        {flowCompleted
          ? t(locale, "今晚安心休息，晚安", "All settled—rest well tonight")
          : t(
              locale,
              "把屏幕变暗，今晚先停靠在这里",
              "Dim the screen and rest here for tonight",
            )}
      </h1>

      <p className="mt-2 max-w-xs text-xs leading-relaxed text-[var(--text-secondary)]">
        {ambientPeersCount >= 2
          ? t(
              locale,
              `交大此刻还有 ${ambientPeersCount} 位同学正在收尾准备入睡，跟着下面这一步慢慢下线就好。`,
              `${ambientPeersCount} SJTU students are also winding down right now. Take one step at a time.`,
            )
          : t(
              locale,
              "一次只做这一件轻松的小事，不用再看长长的图表和清单。",
              "One calm step at a time—no charts or task lists needed now.",
            )}
      </p>

      {/* Step Dots (1 · 2 · 3) */}
      <div
        role="tablist"
        aria-label={t(locale, "睡前步骤进度", "Bedtime step progress")}
        className="mt-6 flex items-center gap-2"
      >
        {steps.map((stepKey, idx) => {
          const active = !flowCompleted && idx === safeIdx;
          const done = flowCompleted || idx < safeIdx;
          return (
            <button
              key={stepKey}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`${idx + 1}. ${locale === "en" ? BEDTIME_STEP_META_MAP[stepKey].titleEn : BEDTIME_STEP_META_MAP[stepKey].titleZh}`}
              onClick={() => {
                setFlowCompleted(false);
                setActiveStepIdx(idx);
              }}
              className={`inline-flex h-7 min-w-[28px] items-center justify-center rounded-full px-2.5 text-[11px] font-medium tabular-nums transition-colors ${
                active
                  ? "bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]"
                  : done
                    ? "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Focused Single Step Card + <= 3 Primary Interactive Controls */}
      {!flowCompleted ? (
        <div
          style={{ boxShadow: "var(--card-shadow)" }}
          className="mt-4 w-full space-y-3 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-center"
        >
          <div className="text-[11px] font-medium text-[var(--accent-amber)]">
            {t(locale, `第 ${safeIdx + 1} / ${steps.length} 步`, `Step ${safeIdx + 1} of ${steps.length}`)}
          </div>
          <div className="font-sanctuary text-lg font-semibold text-[var(--text-primary)]">
            {locale === "en" ? currentMeta.titleEn : currentMeta.titleZh}
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {locale === "en" ? currentMeta.descEn : currentMeta.descZh}
          </p>

          {/* Primary Button 1: Execute current step action */}
          <button
            type="button"
            onClick={stepAction.onRun}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90"
          >
            <StepIcon className="h-4 w-4" />
            <span>{stepAction.label}</span>
          </button>

          {/* Primary Pill Button 2: Done · Next Step */}
          <button
            type="button"
            onClick={handleAdvanceStep}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--accent-sage-soft)] px-5 text-xs font-medium text-[var(--accent-sage)] transition-opacity hover:opacity-85"
          >
            <Check className="h-3.5 w-3.5" />
            <span>
              {safeIdx < steps.length - 1
                ? t(locale, "已完成，下一步", "Done · Next Step")
                : t(locale, "已完成 · 今晚安心休息", "Done · Rest Well Tonight")}
            </span>
          </button>
        </div>
      ) : (
        <div
          style={{ boxShadow: "var(--card-shadow)" }}
          className="mt-4 w-full space-y-3 rounded-[26px] border border-[var(--accent-sage)]/35 bg-[var(--accent-sage-soft)] p-5 text-center"
        >
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--accent-sage)]">
            <Check className="h-5 w-5" />
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-primary)]">
            {t(
              locale,
              "今晚的睡前 3 步已经温柔收尾，放下手机闭上眼睛就好。",
              "Your 3 bedtime steps are complete. Put the phone aside and rest.",
            )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {onOpenDockedCard && (
              <button
                type="button"
                onClick={onOpenDockedCard}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t(locale, "保存今晚泊岸卡", "Save Tonight's Card")}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFlowCompleted(false);
                setActiveStepIdx(0);
              }}
              className="inline-flex min-h-[38px] items-center justify-center rounded-full bg-[var(--bg-surface)] px-4 text-xs font-medium text-[var(--text-primary)]"
            >
              {t(locale, "再看一遍步骤", "Review steps")}
            </button>
          </div>
        </div>
      )}

      {/* Control 3: Subtle Exit Link + Discreet Closure Card Trigger */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onSwitchToStudio}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>
            {t(
              locale,
              "切回探索版",
              "Switch to Full Studio",
            )}
          </span>
        </button>

        {onOpenDockedCard && !flowCompleted && (
          <button
            type="button"
            onClick={onOpenDockedCard}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-amber)]"
          >
            <Sparkles className="h-3 w-3" />
            <span>{t(locale, "保存今晚泊岸卡", "Save Tonight's Card")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
