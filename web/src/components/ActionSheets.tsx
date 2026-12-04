"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bookmark,
  Check,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  EveningShutdownLog,
  Locale,
  MorningCheckinLog,
  NormalizedSleepSession,
  RootCauseTag,
  UserProfile,
} from "@/lib/types";
import { PeacefulnessSlider } from "./ui/EnergyWave";
import {
  MorningPrefill,
  buildIsoFromShanghaiHHmm,
  computeRemainingSleepHours,
  formatShanghaiHHmm,
  getShanghaiPartsFromIso,
  t,
} from "./types-ui";

interface SheetShellProps {
  open: boolean;
  label: string;
  onClose: () => void;
  children: React.ReactNode;
}

function SheetShell({ open, label, onClose, children }: SheetShellProps) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 18 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{ boxShadow: "var(--card-shadow)" }}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-5 sm:rounded-[28px] sm:pb-6"
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* 1. Me-Time Ring Sheet */
interface MeTimeSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  budgetMin: number;
  secondsLeft: number;
  timerRunning: boolean;
  meTimeCompleted: boolean;
  audioOn: boolean;
  breakpointBookmark: string;
  onChangeBookmark: (val: string) => void;
  onToggleRun: () => void;
  onExtend5m: () => void;
  onReset: () => void;
  onToggleAudio: () => void;
}

export function MeTimeSheet({
  open,
  onClose,
  locale,
  budgetMin,
  secondsLeft,
  timerRunning,
  meTimeCompleted,
  audioOn,
  breakpointBookmark,
  onChangeBookmark,
  onToggleRun,
  onExtend5m,
  onReset,
  onToggleAudio,
}: MeTimeSheetProps) {
  const prefersReducedMotion = useReducedMotion();
  const totalSec = Math.max(60, budgetMin * 60);
  const progress = Math.max(0, Math.min(1, (totalSec - secondsLeft) / totalSec));
  const size = 192;
  const strokeWidth = 8;
  const center = size / 2;
  const radius = center - strokeWidth - 8;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <SheetShell
      open={open}
      label={t(locale, "专属时光倒计时", "Guilt-Free Me-Time Timer")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--accent-amber)]">
          {t(locale, `属于自己的 ${budgetMin} 分钟`, `${budgetMin}m just for you`)}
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

      <div className="mt-3 text-center">
        <h2 className="font-sanctuary text-lg font-semibold text-[var(--text-primary)]">
          {t(
            locale,
            "不用内疚，先给今天留一点自由时间",
            "Take unhurried downtime without any guilt",
          )}
        </h2>

        <div className="relative mx-auto my-5 flex h-[192px] w-[192px] items-center justify-center">
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
            <defs>
              <linearGradient id="v4MeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--accent-amber)" />
                <stop offset="100%" stopColor="var(--accent-sage)" />
              </linearGradient>
            </defs>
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
              stroke="url(#v4MeGrad)"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[11px] text-[var(--text-secondary)]">
              {meTimeCompleted
                ? t(locale, "专属时光已满足", "Me-Time complete")
                : timerRunning
                  ? t(locale, "正在放松", "Unwinding")
                  : t(locale, "准备就绪", "Ready")}
            </span>
            <span className="mt-1 text-4xl font-medium tracking-tight tabular-nums text-[var(--accent-amber)]">
              {mm}:{ss}
            </span>
            {audioOn && (
              <div className="mt-2 flex h-3 items-end gap-0.5">
                {[0.4, 0.85, 0.6, 0.95].map((h, i) => (
                  <motion.span
                    key={i}
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { scaleY: [h, 1, h * 0.6, h] }
                    }
                    transition={{ duration: 1.1 + i * 0.15, repeat: Infinity }}
                    style={{ originY: 1 }}
                    className="h-2.5 w-0.5 rounded-full bg-[var(--accent-sage)]"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <label className="flex items-center gap-2 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
        <Bookmark className="h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />
        <input
          type="text"
          value={breakpointBookmark}
          onChange={(e) => onChangeBookmark(e.target.value)}
          placeholder={t(
            locale,
            "记个断点书签（如：看到 12:40，明天午休继续）",
            "Save a bookmark (e.g., paused at 12:40, resume at lunch)",
          )}
          className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
      </label>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleRun}
          className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)]"
        >
          {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>
            {timerRunning
              ? t(locale, "暂停计时", "Pause")
              : t(locale, "开始 / 继续", "Start / Resume")}
          </span>
        </button>
        <button
          type="button"
          onClick={onExtend5m}
          className="flex min-h-[46px] items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3.5 text-xs text-[var(--text-primary)]"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
          <span>5m</span>
        </button>
        <button
          type="button"
          aria-label={t(locale, "重置", "Reset")}
          onClick={onReset}
          className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onToggleAudio}
          className={`flex min-h-[46px] items-center gap-1.5 rounded-full px-3.5 text-xs ${
            audioOn
              ? "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]"
              : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
          }`}
        >
          {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          <span>{t(locale, "只听不看", "Audio fade")}</span>
        </button>
      </div>
    </SheetShell>
  );
}

/* 2. 10-Second Morning Check-in Sheet */
interface MorningSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  profile: UserProfile;
  prefill: MorningPrefill;
  todayCheckin: MorningCheckinLog | null;
  latestSession: NormalizedSleepSession | null;
  onSaved: (checkin: MorningCheckinLog) => void;
}

export function MorningSheet({
  open,
  onClose,
  locale,
  profile,
  prefill,
  todayCheckin,
  latestSession,
  onSaved,
}: MorningSheetProps) {
  const [bedHHmm, setBedHHmm] = useState(() =>
    formatShanghaiHHmm(todayCheckin?.actualBedtime ?? prefill.actualBedtime),
  );
  const [wakeHHmm, setWakeHHmm] = useState(() =>
    formatShanghaiHHmm(todayCheckin?.wakeTime ?? prefill.wakeTime),
  );
  const [peaceScore, setPeaceScore] = useState<number>(todayCheckin?.sqsScore ?? 7);
  const [morningEnergy, setMorningEnergy] = useState<1 | 2 | 3 | 4 | 5>(
    todayCheckin?.morningEnergy ?? 3,
  );
  const [causeTag, setCauseTag] = useState<RootCauseTag | undefined>(
    todayCheckin?.causeTag,
  );
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const energyChips: Array<{ value: 1 | 2 | 3 | 4 | 5; label: string }> = [
    { value: 1, label: t(locale, "很沉", "Heavy") },
    { value: 2, label: t(locale, "偏累", "Tired") },
    { value: 3, label: t(locale, "还行", "Okay") },
    { value: 4, label: t(locale, "清醒", "Clear") },
    { value: 5, label: t(locale, "充沛", "Fresh") },
  ];

  const causeChips: Array<{ id: RootCauseTag; label: string }> = [
    { id: "rbp", label: t(locale, "想留点自己时间", "Needed me-time") },
    { id: "ddl", label: t(locale, "DDL 收尾", "Wrapping a DDL") },
    { id: "phone", label: t(locale, "睡前刷手机", "Phone scrolling") },
  ];

  const handleSave = async () => {
    setSaving(true);
    setErrMsg(null);
    try {
      const actualBedtime = buildIsoFromShanghaiHHmm(prefill.sleepDate, bedHHmm, true);
      const wakeTime = buildIsoFromShanghaiHHmm(prefill.sleepDate, wakeHHmm, false);
      const unchangedFromHealth =
        Boolean(latestSession) &&
        bedHHmm === formatShanghaiHHmm(prefill.actualBedtime) &&
        wakeHHmm === formatShanghaiHHmm(prefill.wakeTime);

      const res = await fetch("/api/morning/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sleepDate: prefill.sleepDate,
          intendedBedtime: profile.targetBedtime,
          actualBedtime,
          wakeTime,
          sleepOnsetLatencyMin: 15,
          totalSleepMin: unchangedFromHealth ? latestSession?.totalSleepMin : undefined,
          sqsScore: peaceScore,
          morningEnergy,
          causeTag,
          wearableTier: unchangedFromHealth ? latestSession?.tier : prefill.wearableTier,
          linkedSleepSessionId: latestSession?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t(locale, "保存失败", "Save failed"));
      onSaved(data.checkin);
      onClose();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t(locale, "保存失败", "Save failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      open={open}
      label={t(locale, "10 秒晨间校准", "10s Morning Check-In")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--accent-sage)]">
          {t(locale, "10 秒晨间校准", "10s Morning Check-In")}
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
        {t(locale, "早安，记一下昨晚与此刻的感觉", "Good morning—log last night in 10 seconds")}
      </h2>
      {latestSession && (
        <p className="mt-1 text-xs text-[var(--accent-sage)]">
          {t(
            locale,
            `已从 iPhone 健康带入昨晚 ${(latestSession.totalSleepMin / 60).toFixed(1)} 小时睡眠`,
            `Prefilled ${(latestSession.totalSleepMin / 60).toFixed(1)}h from Apple Health`,
          )}
        </p>
      )}

      <div className="mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
            <span className="block text-[11px] text-[var(--text-secondary)]">
              {t(locale, "昨晚闭眼", "Lights out")}
            </span>
            <input
              type="time"
              value={bedHHmm}
              onChange={(e) => setBedHHmm(e.target.value)}
              className="mt-1 w-full bg-transparent text-base font-medium tabular-nums text-[var(--text-primary)] focus:outline-none"
            />
          </label>
          <label className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
            <span className="block text-[11px] text-[var(--text-secondary)]">
              {t(locale, "今早醒来", "Woke up")}
            </span>
            <input
              type="time"
              value={wakeHHmm}
              onChange={(e) => setWakeHHmm(e.target.value)}
              className="mt-1 w-full bg-transparent text-base font-medium tabular-nums text-[var(--text-primary)] focus:outline-none"
            />
          </label>
        </div>

        <PeacefulnessSlider value={peaceScore} locale={locale} onChange={setPeaceScore} />

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[var(--text-primary)]">
            {t(locale, "此刻精神如何？", "How is your energy right now?")}
          </span>
          <div className="grid grid-cols-5 gap-1.5">
            {energyChips.map((chip) => (
              <button
                key={chip.value}
                type="button"
                onClick={() => setMorningEnergy(chip.value)}
                className={`min-h-[42px] rounded-full text-xs transition-colors ${
                  morningEnergy === chip.value
                    ? "bg-[var(--accent-sage-soft)] font-medium text-[var(--accent-sage)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs text-[var(--text-secondary)]">
            {t(locale, "可选：昨晚如果晚睡，主要是因为？", "Optional: what kept you up?")}
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {causeChips.map((c) => {
              const active = causeTag === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCauseTag(active ? undefined : c.id)}
                  className={`min-h-[38px] rounded-full px-2 text-[11px] ${
                    active
                      ? "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {errMsg && (
          <p className="rounded-xl bg-[var(--accent-dusk-soft)] px-3 py-2 text-xs text-[var(--accent-dusk)]">
            {errMsg}
          </p>
        )}

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-amber)] text-sm font-semibold text-[var(--accent-amber-ink)] disabled:opacity-60"
        >
          <Check className="h-4 w-4" />
          <span>
            {saving
              ? t(locale, "保存中...", "Saving...")
              : t(locale, "完成校准", "Save Check-In")}
          </span>
        </button>
      </div>
    </SheetShell>
  );
}

/* 3. Late-Night Breathing Orb & Brain Dump Sheet */
interface RecoverySheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  profile: UserProfile;
  serverNowIso: string;
  onSaved: (log: EveningShutdownLog, msg: string) => void;
}

export function RecoverySheet({
  open,
  onClose,
  locale,
  profile,
  serverNowIso,
  onSaved,
}: RecoverySheetProps) {
  const prefersReducedMotion = useReducedMotion();
  const [breathIdx, setBreathIdx] = useState(0);
  const [brainDump, setBrainDump] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || prefersReducedMotion) return;
    let tick = 0;
    const id = window.setInterval(() => {
      tick = (tick + 1) % 12;
      if (tick < 4) setBreathIdx(0);
      else if (tick < 6) setBreathIdx(1);
      else setBreathIdx(2);
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, prefersReducedMotion]);

  const breathPhases = [
    { label: t(locale, "吸气 4 秒", "Inhale 4s"), scale: 1.12 },
    { label: t(locale, "轻停 2 秒", "Hold 2s"), scale: 1.12 },
    { label: t(locale, "慢呼 6 秒", "Exhale 6s"), scale: 0.92 },
  ];

  const nowParts = getShanghaiPartsFromIso(serverNowIso);
  const remainingHours = computeRemainingSleepHours(
    nowParts.hour,
    nowParts.minute,
    profile.wakeTimeTarget,
  );
  const breath = breathPhases[breathIdx];

  const handleCommit = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/evening/shutdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meTimeBudgetMin: 5,
          meTimeCompleted: false,
          cardSealed: brainDump.trim().length > 0,
          concreteNextSteps: brainDump.trim()
            ? [
                {
                  taskTitle: t(locale, "深夜念头清空", "Late-night brain dump"),
                  nextStep: brainDump.trim(),
                  tomorrowSlot: t(locale, "明早醒后再看", "Check tomorrow morning"),
                },
              ]
            : [],
          causeTag: "phone",
          lateNightRecoveryUsed: true,
          breakpointBookmark: brainDump.trim() || undefined,
          bedtimeProxyAt: new Date().toISOString(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.shutdown) {
        onSaved(
          data.shutdown,
          t(
            locale,
            `已护住剩下的 ${remainingHours} 小时睡眠，晚安`,
            `Protected your remaining ${remainingHours}h of sleep. Good night`,
          ),
        );
        setBrainDump("");
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      open={open}
      label={t(locale, "深夜护航呼吸", "Late-Night Calm")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--accent-lavender)]">
          {t(locale, `深夜护航 · 现在 ${nowParts.hhmm}`, `Late-Night Calm · ${nowParts.hhmm}`)}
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

      <div className="mt-4 flex flex-col items-center text-center">
        <div className="relative flex h-36 w-36 items-center justify-center">
          <motion.div
            animate={
              prefersReducedMotion
                ? undefined
                : { scale: [0.92, 1.15, 1.15, 0.92], opacity: [0.3, 0.62, 0.58, 0.3] }
            }
            transition={{ duration: 12, times: [0, 0.33, 0.5, 1], repeat: Infinity }}
            style={{ backgroundImage: "var(--backdrop-glow)" }}
            className="absolute inset-0 rounded-full blur-xl"
          />
          <motion.div
            animate={prefersReducedMotion ? undefined : { scale: breath.scale }}
            transition={{ duration: 1.8, ease: "easeInOut" }}
            className="relative flex h-24 w-24 flex-col items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
          >
            <Moon className="h-5 w-5 text-[var(--accent-amber)]" />
            <span className="mt-1 text-[11px] font-medium text-[var(--text-primary)]">
              {prefersReducedMotion ? t(locale, "吸 4 · 呼 6", "4s in · 6s out") : breath.label}
            </span>
          </motion.div>
        </div>

        <h2 className="font-sanctuary mt-3 text-lg font-semibold text-[var(--text-primary)]">
          {t(
            locale,
            `不管几点停下来，剩下的 ${remainingHours} 小时都值得护好`,
            `No matter the hour, protecting ${remainingHours}h of rest still helps`,
          )}
        </h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {t(locale, "不责怪自己，今天到此为止。", "No guilt—let today rest here.")}
        </p>
      </div>

      <textarea
        rows={2}
        value={brainDump}
        onChange={(e) => setBrainDump(e.target.value)}
        placeholder={t(
          locale,
          "脑子里还在转的事，先倒在这里（可选，不用整理格式）",
          "Empty any racing thought here (optional, no formatting needed)",
        )}
        className="mt-4 w-full rounded-2xl bg-[var(--bg-subtle)] p-3.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
      />

      <button
        type="button"
        disabled={saving}
        onClick={handleCommit}
        className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-sage)] text-sm font-semibold text-[var(--accent-amber-ink)] disabled:opacity-60"
      >
        <Shield className="h-4 w-4" />
        <span>
          {saving
            ? t(locale, "正在收尾...", "Wrapping up...")
            : t(locale, "放下手机，现在去睡", "Put Phone Down & Sleep")}
        </span>
      </button>
    </SheetShell>
  );
}
