"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Coffee, Moon, Pause, Play, RotateCcw, Sparkles, X } from "lucide-react";
import type {
  CaffeineLogEntry,
  InsightsAnalytics,
  Locale,
  NapDurationOption,
  NapLogEntry,
  NapPlanSummary,
} from "@/lib/types";
import { SheetShell, playSoftChime } from "./ActionSheets";
import { getShanghaiPartsFromIso, t } from "./types-ui";
import { useSafeReducedMotion } from "./useSafeReducedMotion";

interface NapTimerSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  serverNowIso: string;
  napPlan: NapPlanSummary;
  todayNapLogged?: NapLogEntry | null;
  dormQuietMode: boolean;
  onNapCompleted: (payload: {
    entry: NapLogEntry;
    insights?: InsightsAnalytics;
    caffeineLogs?: CaffeineLogEntry[];
  }) => void;
}

const NAP_OPTIONS: Array<{
  min: NapDurationOption;
  zh: string;
  en: string;
  descZh: string;
  descEn: string;
}> = [
  {
    min: 20,
    zh: "20 分钟 咖啡小睡",
    en: "20m Coffee Nap",
    descZh: "轻睡眠 + 可选小美式提神共振",
    descEn: "Light rest + optional coffee-nap synergy",
  },
  {
    min: 26,
    zh: "26 分钟 高效小睡",
    en: "26m NASA Power Nap",
    descZh: "醒后清爽不发懵，最稳恢复档",
    descEn: "Alertness boost without groggy inertia",
  },
  {
    min: 90,
    zh: "90 分钟 完整周期",
    en: "90m Full Cycle",
    descZh: "适合缺觉较多或考试前深补",
    descEn: "Full cycle recovery before heavy study",
  },
];

function getDefaultDuration(napPlan: NapPlanSummary): NapDurationOption {
  if (napPlan.recommendedType === "full_90") return 90;
  if (napPlan.recommendedType === "power_20") return 20;
  return 26;
}

export function NapTimerSheet({
  open,
  onClose,
  locale,
  serverNowIso,
  napPlan,
  todayNapLogged,
  dormQuietMode,
  onNapCompleted,
}: NapTimerSheetProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const [durationMin, setDurationMin] = useState<NapDurationOption>(() =>
    getDefaultDuration(napPlan),
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(() => getDefaultDuration(napPlan) * 60);
  const [running, setRunning] = useState(false);
  const [completedBell, setCompletedBell] = useState(false);
  const [coffeeNapUsed, setCoffeeNapUsed] = useState(false);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [clockNowIso, setClockNowIso] = useState(serverNowIso);
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockNowIso(new Date().toISOString());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!open || !running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setCompletedBell(true);
          if (!dormQuietMode) {
            playSoftChime();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, running, dormQuietMode]);

  const nowParts = getShanghaiPartsFromIso(clockNowIso);
  const allowCoffeeNap = nowParts.hour * 60 + nowParts.minute < 15 * 60 + 30;
  const effectiveCoffeeNap = durationMin === 20 && allowCoffeeNap && coffeeNapUsed;

  const handleSelectDuration = (nextMin: NapDurationOption) => {
    setDurationMin(nextMin);
    setSecondsLeft(nextMin * 60);
    setRunning(false);
    setCompletedBell(false);
    if (nextMin !== 20) {
      setCoffeeNapUsed(false);
    }
  };

  const handleToggleRun = () => {
    if (!running) {
      if (!startedAt) {
        setStartedAt(new Date().toISOString());
      }
      setCompletedBell(false);
      setRunning(true);
    } else {
      setRunning(false);
    }
  };

  const handleReset = () => {
    setRunning(false);
    setCompletedBell(false);
    setSecondsLeft(durationMin * 60);
    setStartedAt(null);
  };

  const handleLogComplete = async () => {
    setSaving(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/nap/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durationMin,
          coffeeNapUsed: effectiveCoffeeNap,
          startedAt: startedAt ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t(locale, "记录小睡失败", "Failed to log nap"));
      }
      onNapCompleted({
        entry: data.entry,
        insights: data.insights,
        caffeineLogs: data.caffeineLogs,
      });
      onClose();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t(locale, "记录小睡失败", "Failed to log nap"));
    } finally {
      setSaving(false);
    }
  };

  const totalSec = durationMin * 60;
  const progress = Math.max(0, Math.min(1, (totalSec - secondsLeft) / totalSec));
  const size = 168;
  const strokeWidth = 8;
  const center = size / 2;
  const radius = center - strokeWidth - 6;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <SheetShell
      open={open}
      label={t(locale, "智能小睡计时器", "Smart Power Nap Timer")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-sage)]">
          <Moon className="h-3.5 w-3.5" />
          <span>{t(locale, "午后恢复计时", "Smart Power Nap")}</span>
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

      {todayNapLogged && (
        <div className="mt-2.5 flex items-center gap-1.5 rounded-2xl bg-[var(--accent-sage-soft)] px-3 py-2 text-xs text-[var(--accent-sage)]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>
            {t(
              locale,
              `今天已记过一次 ${todayNapLogged.durationMin} 分钟小睡，可按需要再补一段`,
              `Already logged a ${todayNapLogged.durationMin}m nap today`,
            )}
          </span>
        </div>
      )}

      {/* Mode Pills: 20m / 26m / 90m */}
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {NAP_OPTIONS.map((opt) => {
          const active = durationMin === opt.min;
          return (
            <button
              key={opt.min}
              type="button"
              aria-pressed={active}
              onClick={() => handleSelectDuration(opt.min)}
              className={`rounded-2xl px-2.5 py-2 text-left text-[11px] transition-colors ${
                active
                  ? "bg-[var(--accent-sage-soft)] font-medium text-[var(--accent-sage)] ring-1 ring-[var(--accent-sage)]/35"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              <div className="font-semibold">{locale === "en" ? opt.en : opt.zh}</div>
              <div className="mt-0.5 text-[10px] opacity-80">
                {locale === "en" ? opt.descEn : opt.descZh}
              </div>
            </button>
          );
        })}
      </div>

      {/* Pre-15:30 Coffee Nap Synergy Guard (when 20m is chosen) */}
      {durationMin === 20 && (
        <div className="mt-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-xs">
          {allowCoffeeNap ? (
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={coffeeNapUsed}
                onChange={(e) => setCoffeeNapUsed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-amber)]"
              />
              <div>
                <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                  <Coffee className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                  <span>
                    {t(
                      locale,
                      "饮一杯小美式后立刻躺下 (Coffee Nap)",
                      "Drink small coffee right before (Coffee Nap)",
                    )}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  {t(
                    locale,
                    "咖啡因约 20 分钟后起效，正好和 20 分钟轻睡共振提神",
                    "Caffeine takes ~20m to kick in—waking right alongside your power nap",
                  )}
                </p>
              </div>
            </label>
          ) : (
            <div className="flex items-start gap-2 text-[var(--text-secondary)]">
              <Coffee className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-dusk)]" />
              <span>
                {t(
                  locale,
                  "已过 15:30，跳过咖啡小睡改用纯轻睡，不耽误今晚入眠",
                  "Past 15:30—skipping coffee nap so tonight's sleep stays smooth",
                )}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Circular Countdown Ring */}
      <div className="relative mx-auto my-4 flex h-[168px] w-[168px] items-center justify-center">
        {completedBell && dormQuietMode && !prefersReducedMotion && (
          <motion.div
            animate={{ scale: [0.96, 1.12, 0.96], opacity: [0.3, 0.75, 0.3] }}
            transition={{ duration: 2.2, repeat: Infinity }}
            style={{ backgroundImage: "var(--backdrop-glow)" }}
            className="absolute inset-0 rounded-full blur-md"
          />
        )}
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="var(--accent-sage)"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] text-[var(--text-secondary)]">
            {completedBell
              ? dormQuietMode
                ? t(locale, "寝室静音：视觉柔光提醒", "Dorm Quiet: Visual cue")
                : t(locale, "小睡时间到", "Time to wake")
              : running
                ? t(locale, "轻睡休息中", "Resting")
                : t(locale, "准备开始", "Ready")}
          </span>
          <span className="mt-1 text-3xl font-medium tabular-nums text-[var(--text-primary)]">
            {mm}:{ss}
          </span>
        </div>
      </div>

      {/* Start / Pause / Reset */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleRun}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)]"
        >
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>
            {running
              ? t(locale, "暂停", "Pause")
              : t(locale, "开始 / 继续", "Start / Resume")}
          </span>
        </button>
        <button
          type="button"
          aria-label={t(locale, "重置", "Reset")}
          onClick={handleReset}
          className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {errMsg && (
        <p className="mt-3 rounded-xl bg-[var(--accent-dusk-soft)] px-3 py-2 text-xs text-[var(--accent-dusk)]">
          {errMsg}
        </p>
      )}

      {/* 1-Tap Log Completed Nap */}
      <button
        type="button"
        disabled={saving}
        onClick={handleLogComplete}
        className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-sage)] text-sm font-semibold text-[var(--accent-amber-ink)] disabled:opacity-60"
      >
        <Check className="h-4 w-4" />
        <span>
          {saving
            ? t(locale, "正在记入恢复...", "Logging recovery...")
            : t(locale, "已完成小睡，记入今日恢复", "Log Completed Nap")}
        </span>
      </button>
    </SheetShell>
  );
}
