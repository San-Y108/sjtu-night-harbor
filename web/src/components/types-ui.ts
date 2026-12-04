import type {
  BedtimeStepKey,
  CaffeineImpactSummary,
  CaffeineLogEntry,
  CaffeinePresetKey,
  CauseAttributionSummary,
  CircadianLifestyleWindows,
  CoachAnswer,
  CoachQuestionId,
  CoachSuggestedActionType,
  DailyInsightPoint,
  DailyLifestyleTag,
  DeadlineItem,
  DelaStatusResponse,
  DemoPersonaKey,
  DensityMode,
  EarlyClassComparisonSummary,
  EnergyCurvePoint,
  EnergyWindowsSummary,
  EveningShutdownLog,
  ExperimentEvaluation,
  FinalsAnchorSummary,
  FourteenDayRiskCell,
  HeatmapRiskLevel,
  InsightsAnalytics,
  Locale,
  MorningCheckinLog,
  NapDurationOption,
  NapLogEntry,
  NapPlanSummary,
  NormalizedSleepSession,
  PilotMetricsSummary,
  ProgressDeltaSummary,
  RootCauseTag,
  SelfExperiment,
  SleepBankingPlan,
  SleepCycleOption,
  SocialJetlagSummary,
  SoundMixPreset,
  SymptomRadarAlert,
  TagDiscovery,
  ThemeMode,
  TimeBlockKind,
  TimeBlockRecommendation,
  TimetableLesson,
  TomorrowClassAdvice,
  UserProfile,
  WearableInsightsSummary,
  WearableTier,
  WeeklyStorySummary,
  ZeitgeberStatus,
} from "@/lib/types";

export type V4Tab = "today" | "insights" | "connect";

export interface MorningPrefill {
  sleepDate: string;
  intendedBedtime: string;
  actualBedtime: string;
  wakeTime: string;
  totalSleepMin: number;
  sleepOnsetLatencyMin: number;
  wearableTier: WearableTier;
  linkedSleepSessionId?: string;
  hrvSdnnMs: number | null;
  restingHrBpm: number | null;
  has8amClassToday: boolean;
  todayFirstClass?: TimetableLesson | null;
}

export function t(locale: Locale, zh: string, en: string): string {
  return locale === "en" ? en : zh;
}

export function getTomorrowSlots(locale: Locale): Array<{ value: string; label: string }> {
  if (locale === "en") {
    return [
      { value: "明早 09:30", label: "Tomorrow 09:30" },
      { value: "明早 10:30", label: "Tomorrow 10:30" },
      { value: "午休后 13:30", label: "Afternoon 13:30" },
      { value: "明晚 19:00", label: "Evening 19:00" },
    ];
  }
  return [
    { value: "明早 09:30", label: "明早 09:30" },
    { value: "明早 10:30", label: "明早 10:30" },
    { value: "午休后 13:30", label: "午休后 13:30" },
    { value: "明晚 19:00", label: "明晚 19:00" },
  ];
}

export const WEEKDAY_LABELS_ZH = ["日", "一", "二", "三", "四", "五", "六"];
export const WEEKDAY_LABELS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function getDelaStatusBadgeClass(label?: string): string {
  if (!label) return "";
  if (label.includes("未完成") || label.toLowerCase().includes("pending")) {
    return "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]";
  }
  if (
    label.includes("已提交") ||
    label.includes("已批改") ||
    label.includes("已完成") ||
    label.toLowerCase().includes("submitted") ||
    label.toLowerCase().includes("graded") ||
    label.toLowerCase().includes("done")
  ) {
    return "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]";
  }
  return "bg-[var(--bg-subtle)] text-[var(--text-secondary)]";
}

export function translateDelaStatusLabel(label: string | undefined, locale: Locale): string | undefined {
  if (!label) return undefined;
  if (locale === "zh") return label;
  if (label.includes("未完成")) return "To do";
  if (label.includes("已提交")) return "Submitted";
  if (label.includes("已批改")) return "Graded";
  if (label.includes("已完成")) return "Done";
  if (label.includes("线下")) return "Offline";
  return label;
}

export function formatMorning8amDays(days: number[], locale: Locale): string {
  if (!days || days.length === 0) {
    return locale === "en" ? "No 8 AM classes" : "暂无早八";
  }
  if (locale === "en") {
    return days.map((d) => WEEKDAY_LABELS_EN[d] ?? String(d)).join(", ");
  }
  return days.map((d) => `周${WEEKDAY_LABELS_ZH[d] ?? d}`).join("、");
}

export function formatShanghaiHHmm(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "--:--";
  const shifted = new Date(ms + 8 * 3600 * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function formatDueRelative(
  dueIso: string | null,
  referenceNowMs: number,
  locale: Locale = "zh",
): { label: string; isImminent: boolean } {
  if (!dueIso) {
    return {
      label: locale === "en" ? "No fixed deadline" : "暂无明确截止时间",
      isImminent: false,
    };
  }
  const dueMs = Date.parse(dueIso);
  if (!Number.isFinite(dueMs)) {
    return {
      label: locale === "en" ? "No fixed deadline" : "暂无明确截止时间",
      isImminent: false,
    };
  }
  const diffHours = (dueMs - referenceNowMs) / 3600000;
  const shifted = new Date(dueMs + 8 * 3600 * 1000);
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  const timeText =
    locale === "en" ? `${month}/${day} ${hh}:${mm}` : `${month}月${day}日 ${hh}:${mm}`;

  if (diffHours < 0) {
    return {
      label: locale === "en" ? `Past due (${timeText})` : `已过参考时间 (${timeText})`,
      isImminent: true,
    };
  }
  if (diffHours <= 24) {
    const hrs = Math.max(1, Math.round(diffHours));
    return {
      label: locale === "en" ? `Due in ${hrs}h · ${timeText}` : `${hrs} 小时后 · ${timeText}`,
      isImminent: true,
    };
  }
  const days = Math.ceil(diffHours / 24);
  return {
    label: locale === "en" ? `In ${days}d · ${timeText}` : `${days} 天后 · ${timeText}`,
    isImminent: false,
  };
}

export function getShanghaiPartsFromIso(iso: string): {
  hour: number;
  minute: number;
  dayOfWeek: number;
  hhmm: string;
} {
  const ms = Date.parse(iso);
  const shifted = new Date((Number.isFinite(ms) ? ms : 0) + 8 * 3600 * 1000);
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  return {
    hour,
    minute,
    dayOfWeek: shifted.getUTCDay(),
    hhmm: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

export function computeSleepWindowHours(bedHHmm: string, wakeHHmm: string): string {
  const [bh, bm] = bedHHmm.split(":").map(Number);
  const [wh, wm] = wakeHHmm.split(":").map(Number);
  const bedMin = ((bh || 0) * 60 + (bm || 0) + 1440) % 1440;
  const wakeMin = ((wh || 0) * 60 + (wm || 0) + 1440) % 1440;
  const diff = ((wakeMin - bedMin) % 1440 + 1440) % 1440;
  return (diff / 60).toFixed(1);
}

export function computeRemainingSleepHours(
  nowHour: number,
  nowMinute: number,
  wakeHHmm: string,
): string {
  const [whStr, wmStr] = (wakeHHmm || "07:30").split(":");
  const wakeMin = (Number(whStr) || 7) * 60 + (Number(wmStr) || 30);
  const nowMin = nowHour * 60 + nowMinute;
  let diff = wakeMin - nowMin;
  if (diff <= 0) diff += 24 * 60;
  return Math.max(1.5, Math.min(10, diff / 60)).toFixed(1);
}

export function buildIsoFromShanghaiHHmm(
  sleepDate: string,
  hhmm: string,
  isBedtime: boolean,
): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  const baseUtc = Date.parse(`${sleepDate}T00:00:00Z`);
  let targetMs = baseUtc + (h * 60 + m) * 60 * 1000 - 8 * 3600 * 1000;
  if (isBedtime && h >= 16) {
    targetMs -= 24 * 3600 * 1000;
  }
  return new Date(targetMs).toISOString();
}

export function isOpenActionableDeadline(item: DeadlineItem): boolean {
  if (item.status === "done") return false;
  if (
    item.delaStatusLabel &&
    (item.delaStatusLabel.includes("已提交") || item.delaStatusLabel.includes("已批改"))
  ) {
    return false;
  }
  return true;
}

export function formatDelayMinutesHuman(min: number | null, locale: Locale = "zh"): string {
  if (min === null) return "--";
  if (min === 0) return locale === "en" ? "On target" : "踩点入睡";
  if (min < 0) return locale === "en" ? `${Math.abs(min)}m early` : `提前 ${Math.abs(min)}m`;
  return locale === "en" ? `+${min}m late` : `晚睡 ${min}m`;
}

export type {
  BedtimeStepKey,
  CaffeineImpactSummary,
  CaffeineLogEntry,
  CaffeinePresetKey,
  CauseAttributionSummary,
  CircadianLifestyleWindows,
  CoachAnswer,
  CoachQuestionId,
  CoachSuggestedActionType,
  DailyInsightPoint,
  DailyLifestyleTag,
  DeadlineItem,
  DelaStatusResponse,
  DemoPersonaKey,
  DensityMode,
  EarlyClassComparisonSummary,
  EnergyCurvePoint,
  EnergyWindowsSummary,
  EveningShutdownLog,
  ExperimentEvaluation,
  FinalsAnchorSummary,
  FourteenDayRiskCell,
  HeatmapRiskLevel,
  InsightsAnalytics,
  Locale,
  MorningCheckinLog,
  NapDurationOption,
  NapLogEntry,
  NapPlanSummary,
  NormalizedSleepSession,
  PilotMetricsSummary,
  ProgressDeltaSummary,
  RootCauseTag,
  SelfExperiment,
  SleepBankingPlan,
  SleepCycleOption,
  SocialJetlagSummary,
  SoundMixPreset,
  SymptomRadarAlert,
  TagDiscovery,
  ThemeMode,
  TimeBlockKind,
  TimeBlockRecommendation,
  TimetableLesson,
  TomorrowClassAdvice,
  UserProfile,
  WearableInsightsSummary,
  WeeklyStorySummary,
  ZeitgeberStatus,
};

export const CANVAS_TOKEN_STORAGE_KEY = "nh_sjtu_canvas_token";
const CANVAS_TOKEN_EVENT = "nh-canvas-token-change";

export function subscribeCanvasToken(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(CANVAS_TOKEN_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CANVAS_TOKEN_EVENT, callback);
  };
}

export function getStoredCanvasTokenSnapshot(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(CANVAS_TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setStoredCanvasToken(val: string): void {
  if (typeof window === "undefined") return;
  try {
    if (val.trim()) {
      window.localStorage.setItem(CANVAS_TOKEN_STORAGE_KEY, val);
    } else {
      window.localStorage.removeItem(CANVAS_TOKEN_STORAGE_KEY);
    }
    window.dispatchEvent(new Event(CANVAS_TOKEN_EVENT));
  } catch {
    // ignore storage restrictions
  }
}
