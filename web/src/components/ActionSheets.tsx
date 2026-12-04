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
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#090B12]/75 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 18 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-[#131624]/95 px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-5 shadow-[0_-16px_60px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.06] sm:rounded-[28px] sm:pb-6"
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
    <SheetShell open={open} label="专属时光倒计时" onClose={onClose}>
      <div className="flex items-center justify-between">
        <span className="text-xs text-[#E0A458]">属于自己的 {budgetMin} 分钟</span>
        <button
          type="button"
          aria-label="关闭"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05] text-[#ABA7A0]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 text-center">
        <h2 className="font-sanctuary text-lg font-semibold text-[#F2EDE4]">
          不用内疚，先给今天留一点自由时间
        </h2>

        <div className="relative mx-auto my-5 flex h-[192px] w-[192px] items-center justify-center">
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
            <defs>
              <linearGradient id="v4MeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E0A458" />
                <stop offset="100%" stopColor="#7CA98E" />
              </linearGradient>
            </defs>
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.07)"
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
            <span className="text-[11px] text-[#ABA7A0]">
              {meTimeCompleted ? "专属时光已满足" : timerRunning ? "正在放松" : "准备就绪"}
            </span>
            <span className="mt-1 text-4xl font-medium tracking-tight tabular-nums text-[#E0A458]">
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
                    className="h-2.5 w-0.5 rounded-full bg-[#7CA98E]"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <label className="flex items-center gap-2 rounded-2xl bg-[#090B12]/60 px-3.5 py-2.5 text-xs">
        <Bookmark className="h-3.5 w-3.5 shrink-0 text-[#E0A458]" />
        <input
          type="text"
          value={breakpointBookmark}
          onChange={(e) => onChangeBookmark(e.target.value)}
          placeholder="记个断点书签（如：看到 12:40，明天午休继续）"
          className="w-full bg-transparent text-xs text-[#F2EDE4] placeholder:text-[#74727A] focus:outline-none"
        />
      </label>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleRun}
          className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#E0A458] px-4 text-xs font-semibold text-[#090B12]"
        >
          {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{timerRunning ? "暂停计时" : "开始 / 继续"}</span>
        </button>
        <button
          type="button"
          onClick={onExtend5m}
          className="flex min-h-[46px] items-center gap-1 rounded-full bg-white/[0.06] px-3.5 text-xs text-[#F2EDE4]"
        >
          <Plus className="h-3.5 w-3.5 text-[#E0A458]" />
          <span>5m</span>
        </button>
        <button
          type="button"
          aria-label="重置"
          onClick={onReset}
          className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-white/[0.06] text-[#ABA7A0]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onToggleAudio}
          className={`flex min-h-[46px] items-center gap-1.5 rounded-full px-3.5 text-xs ${
            audioOn ? "bg-[#7CA98E]/20 text-[#7CA98E]" : "bg-white/[0.06] text-[#ABA7A0]"
          }`}
        >
          {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          <span>只听不看</span>
        </button>
      </div>
    </SheetShell>
  );
}

/* 2. 10-Second Morning Check-in Sheet */
interface MorningSheetProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  prefill: MorningPrefill;
  todayCheckin: MorningCheckinLog | null;
  latestSession: NormalizedSleepSession | null;
  onSaved: (checkin: MorningCheckinLog) => void;
}

const ENERGY_CHIPS: Array<{ value: 1 | 2 | 3 | 4 | 5; label: string }> = [
  { value: 1, label: "很沉" },
  { value: 2, label: "偏累" },
  { value: 3, label: "还行" },
  { value: 4, label: "清醒" },
  { value: 5, label: "充沛" },
];

const CAUSE_CHIPS: Array<{ id: RootCauseTag; label: string }> = [
  { id: "rbp", label: "想留点自己时间" },
  { id: "ddl", label: "DDL 收尾" },
  { id: "phone", label: "睡前刷手机" },
];

export function MorningSheet({
  open,
  onClose,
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
      if (!res.ok) throw new Error(data.error || "保存失败");
      onSaved(data.checkin);
      onClose();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell open={open} label="10 秒晨间校准" onClose={onClose}>
      <div className="flex items-center justify-between">
        <span className="text-xs text-[#7CA98E]">10 秒晨间校准</span>
        <button
          type="button"
          aria-label="关闭"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05] text-[#ABA7A0]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <h2 className="font-sanctuary mt-2 text-lg font-semibold text-[#F2EDE4]">
        早安，记一下昨晚与此刻的感觉
      </h2>
      {latestSession && (
        <p className="mt-1 text-xs text-[#7CA98E]">
          已从 iPhone 健康带入昨晚 {(latestSession.totalSleepMin / 60).toFixed(1)} 小时睡眠
        </p>
      )}

      <div className="mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="rounded-2xl bg-[#090B12]/60 px-3.5 py-2.5 text-xs">
            <span className="block text-[11px] text-[#ABA7A0]">昨晚闭眼</span>
            <input
              type="time"
              value={bedHHmm}
              onChange={(e) => setBedHHmm(e.target.value)}
              className="mt-1 w-full bg-transparent text-base font-medium tabular-nums text-[#F2EDE4] focus:outline-none"
            />
          </label>
          <label className="rounded-2xl bg-[#090B12]/60 px-3.5 py-2.5 text-xs">
            <span className="block text-[11px] text-[#ABA7A0]">今早醒来</span>
            <input
              type="time"
              value={wakeHHmm}
              onChange={(e) => setWakeHHmm(e.target.value)}
              className="mt-1 w-full bg-transparent text-base font-medium tabular-nums text-[#F2EDE4] focus:outline-none"
            />
          </label>
        </div>

        <PeacefulnessSlider value={peaceScore} onChange={setPeaceScore} />

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#F2EDE4]">此刻精神如何？</span>
          <div className="grid grid-cols-5 gap-1.5">
            {ENERGY_CHIPS.map((chip) => (
              <button
                key={chip.value}
                type="button"
                onClick={() => setMorningEnergy(chip.value)}
                className={`min-h-[42px] rounded-full text-xs transition-colors ${
                  morningEnergy === chip.value
                    ? "bg-[#7CA98E]/24 font-medium text-[#F2EDE4]"
                    : "bg-white/[0.04] text-[#ABA7A0]"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs text-[#ABA7A0]">可选：昨晚如果晚睡，主要是因为？</span>
          <div className="grid grid-cols-3 gap-1.5">
            {CAUSE_CHIPS.map((c) => {
              const active = causeTag === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCauseTag(active ? undefined : c.id)}
                  className={`min-h-[38px] rounded-full px-2 text-[11px] ${
                    active
                      ? "bg-[#E0A458]/20 text-[#E0A458]"
                      : "bg-white/[0.04] text-[#ABA7A0]"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {errMsg && (
          <p className="rounded-xl bg-[#D4836A]/15 px-3 py-2 text-xs text-[#D4836A]">
            {errMsg}
          </p>
        )}

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#E0A458] text-sm font-semibold text-[#090B12] disabled:opacity-60"
        >
          <Check className="h-4 w-4" />
          <span>{saving ? "保存中..." : "完成校准"}</span>
        </button>
      </div>
    </SheetShell>
  );
}

/* 3. Late-Night Breathing Orb & Brain Dump Sheet */
interface RecoverySheetProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  serverNowIso: string;
  onSaved: (log: EveningShutdownLog, msg: string) => void;
}

const BREATH_PHASES = [
  { label: "吸气 4 秒", scale: 1.12 },
  { label: "轻停 2 秒", scale: 1.12 },
  { label: "慢呼 6 秒", scale: 0.92 },
];

export function RecoverySheet({
  open,
  onClose,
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

  const nowParts = getShanghaiPartsFromIso(serverNowIso);
  const remainingHours = computeRemainingSleepHours(
    nowParts.hour,
    nowParts.minute,
    profile.wakeTimeTarget,
  );
  const breath = BREATH_PHASES[breathIdx];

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
                  taskTitle: "深夜念头清空",
                  nextStep: brainDump.trim(),
                  tomorrowSlot: "明早醒后再看",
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
        onSaved(data.shutdown, `已护住剩下的 ${remainingHours} 小时睡眠，晚安`);
        setBrainDump("");
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell open={open} label="深夜护航呼吸" onClose={onClose}>
      <div className="flex items-center justify-between">
        <span className="text-xs text-[#9A9ED6]">深夜护航 · 现在 {nowParts.hhmm}</span>
        <button
          type="button"
          aria-label="关闭"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05] text-[#ABA7A0]"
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
            className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(154,158,214,0.34)_0%,rgba(224,164,88,0.14)_52%,transparent_76%)] blur-xl"
          />
          <motion.div
            animate={prefersReducedMotion ? undefined : { scale: breath.scale }}
            transition={{ duration: 1.8, ease: "easeInOut" }}
            className="relative flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[#090B12]/70 ring-1 ring-white/[0.12]"
          >
            <Moon className="h-5 w-5 text-[#E0A458]" />
            <span className="mt-1 text-[11px] font-medium text-[#F2EDE4]">
              {prefersReducedMotion ? "吸 4 · 呼 6" : breath.label}
            </span>
          </motion.div>
        </div>

        <h2 className="font-sanctuary mt-3 text-lg font-semibold text-[#F2EDE4]">
          不管几点停下来，剩下的 {remainingHours} 小时都值得护好
        </h2>
        <p className="mt-1 text-xs text-[#ABA7A0]">
          不责怪自己，今天到此为止。
        </p>
      </div>

      <textarea
        rows={2}
        value={brainDump}
        onChange={(e) => setBrainDump(e.target.value)}
        placeholder="脑子里还在转的事，先倒在这里（可选，不用整理格式）"
        className="mt-4 w-full rounded-2xl bg-[#090B12]/60 p-3.5 text-xs text-[#F2EDE4] placeholder:text-[#74727A] focus:outline-none"
      />

      <button
        type="button"
        disabled={saving}
        onClick={handleCommit}
        className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#7CA98E] text-sm font-semibold text-[#090B12] disabled:opacity-60"
      >
        <Shield className="h-4 w-4" />
        <span>{saving ? "正在收尾..." : "放下手机，现在去睡"}</span>
      </button>
    </SheetShell>
  );
}
