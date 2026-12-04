"use client";

import { motion } from "framer-motion";
import { Anchor, ArrowLeft, Clock, Headphones, Moon, Sparkles } from "lucide-react";
import type { Locale, TomorrowClassAdvice } from "@/lib/types";
import { t } from "./types-ui";
import { useSafeReducedMotion } from "./useSafeReducedMotion";

interface BedtimeZenViewProps {
  locale: Locale;
  targetBedtime: string;
  tomorrowClassAdvice: TomorrowClassAdvice | null;
  ambientPeersCount: number;
  dormQuietMode?: boolean;
  onOpenDdlSheet: () => void;
  onOpenMeTime: () => void;
  onOpenRecoverySheet: () => void;
  onSwitchToStudio: () => void;
}

export function BedtimeZenView({
  locale,
  targetBedtime,
  tomorrowClassAdvice,
  ambientPeersCount,
  dormQuietMode = false,
  onOpenDdlSheet,
  onOpenMeTime,
  onOpenRecoverySheet,
  onSwitchToStudio,
}: BedtimeZenViewProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const sleepAnchor = tomorrowClassAdvice?.recommendedBedtime ?? targetBedtime;

  return (
    <div className="mx-auto flex min-h-[72vh] w-full max-w-md flex-col items-center justify-center px-2 py-8 text-center">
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
          animate={
            prefersReducedMotion
              ? undefined
              : { scale: [1, 1.04, 1] }
          }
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
        {t(
          locale,
          "把屏幕变暗，今晚先停靠在这里",
          "Dim the screen and rest here for tonight",
        )}
      </h1>

      <p className="mt-2 max-w-xs text-xs leading-relaxed text-[var(--text-secondary)]">
        {ambientPeersCount >= 2
          ? t(
              locale,
              `交大此刻还有 ${ambientPeersCount} 位同学正在收尾准备入睡，挑一件小事轻柔下线就好。`,
              `${ambientPeersCount} SJTU students are also winding down right now. Pick one gentle step to sign off.`,
            )
          : t(
              locale,
              "不用再看长长的图表和待办清单，选一件轻松的小事然后放心去睡。",
              "No charts or task lists needed now—choose one calm step and let the day rest.",
            )}
      </p>

      {/* Exactly 3 Calm Pill Triggers */}
      <div className="mt-7 w-full space-y-2.5">
        <button
          type="button"
          onClick={onOpenDdlSheet}
          style={{ boxShadow: "var(--card-shadow)" }}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
        >
          <Anchor className="h-4 w-4 text-[var(--accent-lavender)]" />
          <span>{t(locale, "停靠一件事 · 15s 语音", "Park 1 Task · 15s Voice")}</span>
        </button>

        <button
          type="button"
          onClick={onOpenMeTime}
          style={{ boxShadow: "var(--card-shadow)" }}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
        >
          <Clock className="h-4 w-4 text-[var(--accent-amber)]" />
          <span>{t(locale, "15m 专属时光 + 助眠声景", "15m Me-Time + Sound Mixer")}</span>
        </button>

        <button
          type="button"
          onClick={onOpenRecoverySheet}
          style={{ boxShadow: "var(--card-shadow)" }}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-sage)] px-5 text-sm font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90"
        >
          <Moon className="h-4 w-4" />
          <span>{t(locale, "思绪漫游 · 2-1-6 呼吸", "Mind Shuffle · 2-1-6 Sigh")}</span>
        </button>
      </div>

      {/* Subtle Exit Pill to Full Studio */}
      <button
        type="button"
        onClick={onSwitchToStudio}
        className="mt-7 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>
          {t(
            locale,
            "切回探索版（查看 24h 曲线与周报）",
            "Switch to Full Studio (Curve & Insights)",
          )}
        </span>
      </button>
    </div>
  );
}
