"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BellOff,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Shuffle,
  SkipForward,
  Trash2,
  Volume2,
  Wind,
  X,
} from "lucide-react";
import type {
  CaffeineImpactSummary,
  CaffeineLogEntry,
  CaffeinePresetKey,
  DailyLifestyleTag,
  EveningShutdownLog,
  Locale,
  MorningCheckinLog,
  NormalizedSleepSession,
  RootCauseTag,
  SleepCycleOption,
  TomorrowClassAdvice,
  UserProfile,
} from "@/lib/types";
import { SoundMixer } from "./SoundMixer";
import { useSafeReducedMotion } from "./useSafeReducedMotion";
import { VoiceOffloadButton } from "./VoiceOffloadButton";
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

export function SheetShell({ open, label, onClose, children }: SheetShellProps) {
  const prefersReducedMotion = useSafeReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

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
  dormQuietMode?: boolean;
  breakpointBookmark: string;
  onChangeBookmark: (val: string) => void;
  onToggleRun: () => void;
  onExtend5m: () => void;
  onReset: () => void;
}

export function MeTimeSheet({
  open,
  onClose,
  locale,
  budgetMin,
  secondsLeft,
  timerRunning,
  meTimeCompleted,
  dormQuietMode = false,
  breakpointBookmark,
  onChangeBookmark,
  onToggleRun,
  onExtend5m,
  onReset,
}: MeTimeSheetProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const [audioPlaying, setAudioPlaying] = useState(false);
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
            {audioPlaying && (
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
      </div>

      <div className="mt-4">
        <SoundMixer
          locale={locale}
          defaultPresetId="bedtime-drift"
          compact
          dormQuietMode={dormQuietMode}
          onPlayingChange={setAudioPlaying}
        />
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
  const [selectedTags, setSelectedTags] = useState<DailyLifestyleTag[]>(
    todayCheckin?.tags ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const energyChips: Array<{ value: 1 | 2 | 3 | 4 | 5; label: string }> = [
    { value: 1, label: t(locale, "很沉", "Heavy") },
    { value: 2, label: t(locale, "偏累", "Tired") },
    { value: 3, label: t(locale, "还行", "Okay") },
    { value: 4, label: t(locale, "清醒", "Clear-headed") },
    { value: 5, label: t(locale, "充沛", "Fresh") },
  ];

  const causeChips: Array<{ id: RootCauseTag; label: string }> = [
    { id: "rbp", label: t(locale, "想留点自己时间", "Needed me-time") },
    { id: "ddl", label: t(locale, "DDL 收尾", "Wrapping a DDL") },
    { id: "phone", label: t(locale, "睡前刷手机", "Phone scrolling") },
  ];

  const lifestyleTagChips: Array<{ id: DailyLifestyleTag; label: string }> = [
    { id: "morning_daylight", label: t(locale, "☀️ 晨间自然光", "☀️ Morning Daylight") },
    { id: "caffeine_late", label: t(locale, "晚间咖啡因", "Late caffeine") },
    { id: "heavy_dinner", label: t(locale, "夜宵偏重", "Heavy dinner") },
    { id: "evening_workout", label: t(locale, "傍晚运动", "Evening workout") },
    { id: "dorm_noise", label: t(locale, "宿舍吵闹", "Dorm noise") },
    { id: "high_stress", label: t(locale, "压力较大", "High stress") },
    { id: "screen_in_bed", label: t(locale, "床上刷屏", "Screen in bed") },
    { id: "afternoon_nap", label: t(locale, "午后小睡", "Afternoon nap") },
  ];

  const toggleLifestyleTag = (tag: DailyLifestyleTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  };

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
          tags: selectedTags,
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

        <div className="space-y-2">
          <span className="block text-xs text-[var(--text-secondary)]">
            {t(locale, "可选：昨晚或昨天的生活小标签", "Optional: yesterday's lifestyle tags")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {lifestyleTagChips.map((chip) => {
              const active = selectedTags.includes(chip.id);
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => toggleLifestyleTag(chip.id)}
                  aria-pressed={active}
                  className={`min-h-[34px] rounded-full px-3 text-[11px] transition-colors ${
                    active
                      ? "bg-[var(--accent-lavender-soft)] font-medium text-[var(--accent-lavender)] ring-1 ring-[var(--accent-lavender)]/30"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {chip.label}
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

/* 3. Late-Night Breathing Orb + Cognitive Shuffle + 90-Min Cycle Sheet */
interface RecoverySheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  profile: UserProfile;
  serverNowIso: string;
  cycleOptions: SleepCycleOption[];
  tomorrowClassAdvice: TomorrowClassAdvice | null;
  dormQuietMode?: boolean;
  initialCalmingMode?: "breath" | "shuffle";
  onSaved: (log: EveningShutdownLog, msg: string) => void;
}

const NEUTRAL_IMAGERY_DECK: Array<{ zh: string; en: string }> = [
  { zh: "木质楼梯", en: "Wooden staircase" },
  { zh: "刚剥开的橘子", en: "Peeling a tangerine" },
  { zh: "空荡的乒乓球台", en: "Empty ping-pong table" },
  { zh: "温热的白瓷杯", en: "Warm ceramic mug" },
  { zh: "傍晚微晃的梧桐叶", en: "Evening plane-tree leaves" },
  { zh: "风吹过的晾衣绳", en: "Breeze along a clothesline" },
  { zh: "图书馆木桌的纹理", en: "Grain on a library desk" },
  { zh: "雨后微微反光的石板路", en: "Damp stone path after rain" },
  { zh: "透明蓝色中性笔帽", en: "Translucent blue pen cap" },
  { zh: "半杯放温的白开水", en: "Half-glass of lukewarm water" },
  { zh: "宿舍楼下的自行车棚", en: "Bike shed under the dorm" },
  { zh: "叠好的一摞白毛巾", en: "Neatly folded white towels" },
  { zh: "窗台边的小多肉植物", en: "Tiny succulent on the sill" },
  { zh: "刚翻开的一页空白笔记本", en: "Fresh blank notebook page" },
  { zh: "操场白色的跑道线", en: "White track lanes on a field" },
  { zh: "安静缓慢的自动扶梯", en: "Quiet empty escalator" },
  { zh: "落日余晖里的玻璃窗", en: "Glass window at dusk" },
  { zh: "一串安静躺着的旧钥匙", en: "Set of old brass keys" },
  { zh: "书桌角落的小暖光台灯", en: "Small warm desk lamp" },
  { zh: "秋千在微风里轻轻晃", en: "Swing swaying in slow air" },
  { zh: "帆布包粗糙的棉质肩带", en: "Woven canvas bag strap" },
  { zh: "玻璃弹珠里的彩色旋涡", en: "Swirl inside a glass marble" },
  { zh: "湖面上散开的一圈浅波纹", en: "Soft ripple across still water" },
  { zh: "安静无人的楼梯转角", en: "Quiet landing on the stairs" },
  { zh: "纸飞机慢慢滑过走廊", en: "Paper glider drifting softly" },
  { zh: "刚泡好的浅褐色乌龙茶", en: "Warm amber oolong tea" },
  { zh: "树影斑驳地落在地面上", en: "Dappled tree shadow on pavement" },
  { zh: "旧书店高高的木书架", en: "Tall wooden bookshop shelf" },
  { zh: "月光下安静的操场篮筐", en: "Silent hoop in moonlight" },
  { zh: "云朵边缘淡淡的银白光", en: "Soft silver edge of a cloud" },
  { zh: "棉花糖一样轻的枕头角", en: "Soft corner of a cotton pillow" },
  { zh: "远处路灯下的一小片光晕", en: "Distant streetlight halo" },
];

function hhmmToMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return ((h || 0) * 60 + (m || 0) + 1440) % 1440;
}

export function playSoftChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(528, now);
    osc.frequency.exponentialRampToValueAtTime(396, now + 0.55);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.6);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.62);
    window.setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, 700);
  } catch {
    // ignore if browser blocks autoplay
  }
}

export function RecoverySheet({
  open,
  onClose,
  locale,
  profile,
  serverNowIso,
  cycleOptions,
  tomorrowClassAdvice,
  dormQuietMode = false,
  initialCalmingMode = "breath",
  onSaved,
}: RecoverySheetProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const [calmingMode, setCalmingMode] = useState<"breath" | "shuffle">(
    initialCalmingMode,
  );
  const [breathPattern, setBreathPattern] = useState<"sigh_216" | "slow_426">("sigh_216");
  const [breathIdx, setBreathIdx] = useState(0);

  const [shuffleIdx, setShuffleIdx] = useState(0);
  const [shufflePlaying, setShufflePlaying] = useState(true);
  const [chimeEnabled, setChimeEnabled] = useState(false);
  const [mixerExpanded, setMixerExpanded] = useState(false);

  const [brainDump, setBrainDump] = useState("");
  const [saving, setSaving] = useState(false);

  const chimeEnabledRef = useRef(chimeEnabled);
  useEffect(() => {
    chimeEnabledRef.current = chimeEnabled;
  }, [chimeEnabled]);

  // Breathing cadence timer (2+1+6 = 9s physiological sigh, or 4+2+6 = 12s slow breath)
  useEffect(() => {
    if (!open || prefersReducedMotion || calmingMode !== "breath") return;
    let tick = 0;
    const id = window.setInterval(() => {
      if (breathPattern === "sigh_216") {
        tick = (tick + 1) % 9;
        if (tick < 2) setBreathIdx(0);
        else if (tick < 3) setBreathIdx(1);
        else setBreathIdx(2);
      } else {
        tick = (tick + 1) % 12;
        if (tick < 4) setBreathIdx(0);
        else if (tick < 6) setBreathIdx(1);
        else setBreathIdx(2);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, prefersReducedMotion, calmingMode, breathPattern]);

  // Cognitive Shuffle 6-second neutral card timer
  useEffect(() => {
    if (!open || calmingMode !== "shuffle" || !shufflePlaying) return;
    const id = window.setInterval(() => {
      setShuffleIdx((prev) => (prev + 1) % NEUTRAL_IMAGERY_DECK.length);
      if (chimeEnabledRef.current) {
        playSoftChime();
      }
    }, 6000);
    return () => window.clearInterval(id);
  }, [open, calmingMode, shufflePlaying]);

  const handleNextShuffleCard = useCallback(() => {
    setShuffleIdx((prev) => (prev + 1) % NEUTRAL_IMAGERY_DECK.length);
    if (chimeEnabled) {
      playSoftChime();
    }
  }, [chimeEnabled]);

  const breathPhases =
    breathPattern === "sigh_216"
      ? [
          { label: t(locale, "深吸气 2 秒", "Inhale 2s"), scale: 1.08 },
          { label: t(locale, "再补吸 1 秒", "Top-up 1s"), scale: 1.18 },
          { label: t(locale, "长呼气 6 秒", "Long exhale 6s"), scale: 0.9 },
        ]
      : [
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
  const breath = breathPhases[breathIdx] ?? breathPhases[0];
  const currentCard = NEUTRAL_IMAGERY_DECK[shuffleIdx % NEUTRAL_IMAGERY_DECK.length];

  // Pick the cycle option that finishes safely before tomorrow's first class (e.g. 25m buffer)
  const firstClassMin = tomorrowClassAdvice?.firstClass
    ? hhmmToMin(tomorrowClassAdvice.firstClass.startTime)
    : null;
  const recommendedCycleCount = (() => {
    if (!cycleOptions || cycleOptions.length === 0) return null;
    if (firstClassMin !== null) {
      const safeChoices = cycleOptions.filter(
        (c) => hhmmToMin(c.wakeHHmm) <= firstClassMin - 25,
      );
      if (safeChoices.length > 0) {
        return safeChoices[safeChoices.length - 1].cycles;
      }
      return cycleOptions[0].cycles;
    }
    return cycleOptions.find((c) => c.cycles === 5)?.cycles ?? cycleOptions[0].cycles;
  })();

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

      {/* Mode Selector: Breathing Rhythm vs Mind Shuffle */}
      <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-full bg-[var(--bg-subtle)] p-1">
        <button
          type="button"
          onClick={() => setCalmingMode("breath")}
          className={`flex min-h-[34px] items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-colors ${
            calmingMode === "breath"
              ? "bg-[var(--bg-surface)] text-[var(--text-primary)]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <Wind className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
          <span>{t(locale, "呼吸降速", "Breathing")}</span>
        </button>
        <button
          type="button"
          onClick={() => setCalmingMode("shuffle")}
          className={`flex min-h-[34px] items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-colors ${
            calmingMode === "shuffle"
              ? "bg-[var(--bg-surface)] text-[var(--text-primary)]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <Shuffle className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
          <span>{t(locale, "思维随机洗牌", "Mind Shuffle")}</span>
        </button>
      </div>

      {calmingMode === "breath" ? (
        <div className="mt-3 flex flex-col items-center text-center">
          <div className="mb-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setBreathPattern("sigh_216");
                setBreathIdx(0);
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] transition-colors ${
                breathPattern === "sigh_216"
                  ? "bg-[var(--accent-sage-soft)] font-medium text-[var(--accent-sage)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {t(locale, "双吸慢呼 2-1-6", "Double-Inhale 2-1-6")}
            </button>
            <button
              type="button"
              onClick={() => {
                setBreathPattern("slow_426");
                setBreathIdx(0);
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] transition-colors ${
                breathPattern === "slow_426"
                  ? "bg-[var(--accent-sage-soft)] font-medium text-[var(--accent-sage)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {t(locale, "慢节奏 4-2-6", "Slow 4-2-6")}
            </button>
          </div>

          <div className="relative flex h-32 w-32 items-center justify-center">
            <motion.div
              animate={
                prefersReducedMotion
                  ? undefined
                  : breathPattern === "sigh_216"
                    ? { scale: [0.9, 1.08, 1.18, 0.9], opacity: [0.3, 0.5, 0.68, 0.3] }
                    : { scale: [0.92, 1.15, 1.15, 0.92], opacity: [0.3, 0.62, 0.58, 0.3] }
              }
              transition={
                breathPattern === "sigh_216"
                  ? { duration: 9, times: [0, 0.22, 0.33, 1], repeat: Infinity }
                  : { duration: 12, times: [0, 0.33, 0.5, 1], repeat: Infinity }
              }
              style={{ backgroundImage: "var(--backdrop-glow)" }}
              className="absolute inset-0 rounded-full blur-xl"
            />
            <motion.div
              animate={prefersReducedMotion ? undefined : { scale: breath.scale }}
              transition={{ duration: 1.4, ease: "easeInOut" }}
              className="relative flex h-24 w-24 flex-col items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2"
            >
              <Moon className="h-5 w-5 text-[var(--accent-amber)]" />
              <span className="mt-1 text-[11px] font-medium text-[var(--text-primary)]">
                {prefersReducedMotion
                  ? breathPattern === "sigh_216"
                    ? t(locale, "吸2+1 · 呼6", "2+1 in · 6 out")
                    : t(locale, "吸4 · 呼6", "4s in · 6s out")
                  : breath.label}
              </span>
            </motion.div>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-center">
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(
              locale,
              "每 6 秒轻想一个毫不费力的小画面，帮脑子从任务清单松开",
              "Picture one effortless image every 6s to gently drift off task loops",
            )}
          </div>
          <div className="my-4 flex min-h-[68px] items-center justify-center rounded-2xl bg-[var(--bg-surface)] px-4 py-3">
            <AnimatePresence mode="wait">
              <motion.p
                key={shuffleIdx}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.35 }}
                className="font-sanctuary text-xl font-medium text-[var(--text-primary)]"
              >
                {locale === "en" ? currentCard.en : currentCard.zh}
              </motion.p>
            </AnimatePresence>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setShufflePlaying((p) => !p)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)]"
            >
              {shufflePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{shufflePlaying ? t(locale, "暂停", "Pause") : t(locale, "继续", "Resume")}</span>
            </button>
            <button
              type="button"
              onClick={handleNextShuffleCard}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)]"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>{t(locale, "换一张", "Next")}</span>
            </button>
            <button
              type="button"
              onClick={() => setChimeEnabled((c) => !c)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs ${
                chimeEnabled
                  ? "bg-[var(--accent-lavender-soft)] text-[var(--accent-lavender)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-muted)] ring-1 ring-[var(--border-hairline)]"
              }`}
            >
              {chimeEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              <span>{t(locale, "轻铃提示", "Chime")}</span>
            </button>
          </div>
        </div>
      )}

      <div className="mt-3 text-center">
        <h2 className="font-sanctuary text-lg font-semibold text-[var(--text-primary)]">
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

      {/* 90-Min Sleep Cycle Wake-Time Pills */}
      {cycleOptions && cycleOptions.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
            <span>
              {t(locale, "现在闭眼 · 整周期醒来参考", "If asleep soon · 90m cycle wake targets")}
            </span>
            {tomorrowClassAdvice?.firstClass && (
              <span className="text-[var(--accent-amber)]">
                {t(
                  locale,
                  `避开明早 ${tomorrowClassAdvice.firstClass.startTime} 首课`,
                  `Fits before ${tomorrowClassAdvice.firstClass.startTime} class`,
                )}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {cycleOptions.map((opt) => {
              const isRec = opt.cycles === recommendedCycleCount;
              return (
                <div
                  key={opt.cycles}
                  className={`rounded-2xl px-3 py-2 text-xs ${
                    isRec
                      ? "bg-[var(--accent-sage-soft)] ring-1 ring-[var(--accent-sage)]/40"
                      : "bg-[var(--bg-subtle)]"
                  }`}
                >
                  <div className="flex items-center justify-between font-medium tabular-nums text-[var(--text-primary)]">
                    <span>
                      {opt.wakeHHmm} {t(locale, "醒", "wake")}
                    </span>
                    {isRec && (
                      <span className="text-[10px] text-[var(--accent-sage)]">
                        {t(locale, "顺手推荐", "Best fit")}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    {locale === "en" ? opt.tagEn : opt.tagZh}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-3">
        <button
          type="button"
          onClick={() => setMixerExpanded((v) => !v)}
          className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <span className="flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
            <span>{t(locale, "轻声景白噪音混音（可选）", "Ambient Soundscape Mixer (optional)")}</span>
          </span>
          {mixerExpanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
        {mixerExpanded && (
          <div className="mt-2">
            <SoundMixer
              locale={locale}
              defaultPresetId="bedtime-drift"
              compact
              dormQuietMode={dormQuietMode}
            />
          </div>
        )}
      </div>

      <div className="mt-4 space-y-2">
        <VoiceOffloadButton
          locale={locale}
          onTranscript={(text) =>
            setBrainDump((prev) => (prev ? `${prev} ${text}` : text))
          }
        />
        <textarea
          rows={2}
          value={brainDump}
          onChange={(e) => setBrainDump(e.target.value)}
          placeholder={t(
            locale,
            "脑子里还在转的事，先倒在这里（可选，不用整理格式）",
            "Empty any racing thought here (optional, no formatting needed)",
          )}
          className="w-full rounded-2xl bg-[var(--bg-subtle)] p-3.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
      </div>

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

/* 4. Quick Caffeine Logger Sheet */
interface CaffeineSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  serverNowIso: string;
  targetBedtime: string;
  caffeineLogs: CaffeineLogEntry[];
  caffeineImpact: CaffeineImpactSummary;
  onAddCaffeine: (payload: {
    timeHHmm: string;
    mg: number;
    presetKey: CaffeinePresetKey;
    labelZh: string;
    labelEn: string;
  }) => Promise<void>;
  onDeleteCaffeine: (id: string) => Promise<void>;
}

const CAFFEINE_PRESETS: Array<{
  key: CaffeinePresetKey;
  mg: number;
  labelZh: string;
  labelEn: string;
}> = [
  { key: "americano", mg: 140, labelZh: "美式咖啡", labelEn: "Americano" },
  { key: "milk_tea", mg: 65, labelZh: "霸王茶姬 / 奶茶", labelEn: "Milk Tea" },
  { key: "espresso", mg: 180, labelZh: "意式浓缩", labelEn: "Espresso" },
  { key: "matcha", mg: 50, labelZh: "抹茶拿铁", labelEn: "Matcha Latte" },
];

export function CaffeineSheet({
  open,
  onClose,
  locale,
  serverNowIso,
  targetBedtime,
  caffeineLogs,
  caffeineImpact,
  onAddCaffeine,
  onDeleteCaffeine,
}: CaffeineSheetProps) {
  const defaultHHmm = getShanghaiPartsFromIso(serverNowIso).hhmm;
  const [timeHHmm, setTimeHHmm] = useState(defaultHHmm);
  const [busy, setBusy] = useState(false);

  const handlePreset = async (preset: (typeof CAFFEINE_PRESETS)[number]) => {
    setBusy(true);
    try {
      await onAddCaffeine({
        timeHHmm,
        mg: preset.mg,
        presetKey: preset.key,
        labelZh: preset.labelZh,
        labelEn: preset.labelEn,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SheetShell
      open={open}
      label={t(locale, "记录咖啡因饮品", "Log Caffeine")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-amber)]">
          <Coffee className="h-3.5 w-3.5" />
          <span>{t(locale, "今日咖啡因代谢", "Today's Caffeine")}</span>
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
        {t(locale, "记一杯咖啡或奶茶", "Log a coffee or tea")}
      </h2>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">
        {locale === "en" ? caffeineImpact.cutoffAdviceEn : caffeineImpact.cutoffAdviceZh}
      </p>

      <div className="mt-4 flex items-center justify-between rounded-2xl bg-[var(--bg-subtle)] px-4 py-2.5 text-xs">
        <span className="text-[var(--text-secondary)]">
          {t(locale, "喝下时间", "Intake time")}
        </span>
        <input
          type="time"
          value={timeHHmm}
          onChange={(e) => setTimeHHmm(e.target.value)}
          className="bg-transparent text-sm font-medium tabular-nums text-[var(--text-primary)] focus:outline-none"
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {CAFFEINE_PRESETS.map((preset) => (
          <button
            key={preset.key}
            type="button"
            disabled={busy}
            onClick={() => handlePreset(preset)}
            className="flex min-h-[48px] items-center justify-between rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-left text-xs transition-opacity hover:opacity-85 disabled:opacity-50"
          >
            <span className="font-medium text-[var(--text-primary)]">
              {locale === "en" ? preset.labelEn : preset.labelZh}
            </span>
            <span className="tabular-nums text-[var(--accent-amber)]">{preset.mg}mg</span>
          </button>
        ))}
      </div>

      {/* Live bedtime residual preview */}
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-[var(--accent-amber-soft)] px-4 py-2.5 text-xs text-[var(--accent-amber)]">
        <span>
          {t(
            locale,
            `${targetBedtime} 预计残留 ${caffeineImpact.bedtimeResidualMg} mg`,
            `Est. ${caffeineImpact.bedtimeResidualMg} mg at ${targetBedtime}`,
          )}
        </span>
        <span className="tabular-nums">
          {caffeineImpact.predictedDelayMin > 0
            ? t(
                locale,
                `可能推迟入睡 ~${caffeineImpact.predictedDelayMin}m`,
                `~${caffeineImpact.predictedDelayMin}m onset shift`,
              )
            : t(locale, "对今晚入睡几乎无扰动", "Minimal sleep impact")}
        </span>
      </div>

      {/* Today's logged drinks */}
      {caffeineLogs.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(locale, "今日已记饮品", "Logged today")}
          </div>
          <div className="flex flex-wrap gap-2">
            {caffeineLogs.map((log) => (
              <div
                key={log.id}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              >
                <span className="tabular-nums text-[var(--text-secondary)]">{log.timeHHmm}</span>
                <span>{locale === "en" ? log.labelEn : log.labelZh}</span>
                <span className="tabular-nums text-[var(--accent-amber)]">{log.mg}mg</span>
                <button
                  type="button"
                  aria-label={t(locale, "删除该饮品记录", "Remove drink")}
                  onClick={() => onDeleteCaffeine(log.id)}
                  className="text-[var(--text-muted)] hover:text-[var(--accent-dusk)]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </SheetShell>
  );
}
