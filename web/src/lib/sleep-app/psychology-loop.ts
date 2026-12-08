import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import type {
  AdaptiveSleepWindow,
  MorningCapsulePreset,
  MorningEnergyLevel,
  PersonalBodyFeelProof,
  SleepDayRecord,
  TonightCapsuleState,
} from "./types";

const STRICT_HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Resolve Asia/Shanghai sleep-cycle date with an early-morning rollover cutoff (default 05:00).
 * Between 00:00 and 04:59, returns the previous calendar day's YYYY-MM-DD;
 * between 05:00 and 23:59, returns the current calendar day's YYYY-MM-DD.
 */
export function getSleepCycleDateStr(now: Date = new Date(), cutoffHour = 5): string {
  const safeNow = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  const safeCutoff =
    typeof cutoffHour === "number" && Number.isFinite(cutoffHour)
      ? Math.max(0, Math.min(23, Math.floor(cutoffHour)))
      : 5;
  const shifted = new Date(safeNow.getTime() - safeCutoff * 3600 * 1000);
  return getShanghaiDateStr(shifted);
}

export const MORNING_CAPSULE_PRESETS: readonly MorningCapsulePreset[] = [
  {
    id: "save_video_coffee",
    label: "把今晚没刷够的视频或播客，留到明早买咖啡/早饭路上看",
    shortTag: "留视频配早饭",
    morningPrompt:
      "昨晚存下的视频或播客到账了，买完咖啡或早饭路上正好清醒着放心看。",
  },
  {
    id: "warm_breakfast",
    label: "明早去食堂或东川路吃一顿平时起不来吃的热早饭",
    shortTag: "明早热早饭",
    morningPrompt:
      "昨晚留给自己的热早饭时间到了，去食堂或东川路挑一样热乎的犒劳自己吧。",
  },
  {
    id: "morning_song_stretch",
    label: "明早醒来不急着看群消息，先放一首喜欢的歌伸个懒腰",
    shortTag: "醒来先听歌",
    morningPrompt:
      "先别急着点开群消息，放一首喜欢的歌，慢慢伸个懒腰再开始今天。",
  },
  {
    id: "guilt_free_slow_wake",
    label: "今晚早点睡，明早闹钟响后心安理得赖床缓 5 分钟",
    shortTag: "明早安心赖床",
    morningPrompt:
      "这是昨晚提前存下的 5 分钟赖床额度，闹钟响后安心多缓一会儿再起来。",
  },
] as const;

export const MORNING_ENERGY_OPTIONS: ReadonlyArray<{
  id: MorningEnergyLevel;
  label: string;
  shortLabel: string;
}> = [
  { id: "fresh", label: "精神清爽", shortLabel: "清爽" },
  { id: "okay", label: "还算平稳", shortLabel: "平稳" },
  { id: "groggy", label: "有点发沉", shortLabel: "发沉" },
] as const;

export function getMorningEnergyLabel(energy: MorningEnergyLevel | null | undefined): string {
  if (!energy) return "";
  return MORNING_ENERGY_OPTIONS.find((item) => item.id === energy)?.label ?? "";
}

export function findMorningCapsulePreset(capsuleId: string | undefined): MorningCapsulePreset | null {
  if (!capsuleId) return null;
  return MORNING_CAPSULE_PRESETS.find((item) => item.id === capsuleId) ?? null;
}

export function getCapsuleMorningPrompt(
  capsule: Pick<TonightCapsuleState, "capsuleId" | "label" | "shortTag">,
): string {
  const preset = findMorningCapsulePreset(capsule.capsuleId);
  if (preset && capsule.label === preset.label) {
    return preset.morningPrompt;
  }
  return `昨晚留给今早的小确幸已拆封：「${capsule.label}」。醒来放心去享受吧。`;
}

/**
 * Convert HH:mm into continuous night minutes.
 * Hours 00:00-05:59 are counted as next-day (+24 * 60) so cross-midnight comparisons stay linear.
 */
export function toNightMinutes(hhmm: string): number | null {
  if (typeof hhmm !== "string" || !STRICT_HHMM_RE.test(hhmm)) return null;
  const [hStr, mStr] = hhmm.split(":");
  const hour = Number(hStr);
  const minute = Number(mStr);
  return hour < 6 ? (hour + 24) * 60 + minute : hour * 60 + minute;
}

export function formatNightMinutesToHHmm(nightMinutes: number): string {
  const normalized = ((Math.round(nightMinutes) % 1440) + 1440) % 1440;
  const hour = Math.floor(normalized / 60);
  const minute = normalized % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function computeMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Check whether an evening/night bedtime (18:00-05:59) lands on or before the target window.
 */
export function isBedtimeInGentleWindow(bedtimeHHmm: string, windowHHmm: string): boolean {
  const bedMin = toNightMinutes(bedtimeHHmm);
  const winMin = toNightMinutes(windowHHmm);
  if (bedMin === null || winMin === null) return false;
  if (bedMin < 18 * 60) return false;
  return bedMin <= winMin;
}

/**
 * Compute an anti-forbidden-zone gentle stepping-stone bedtime window from the recent 5 nights.
 * If the recent median bedtime is more than 25 minutes later than targetBedtime, propose shifting
 * earlier by 15-25 minutes toward targetBedtime (never jumping more than 45 minutes in one night).
 */
export function computeAdaptiveSleepWindow(
  calendarDays: SleepDayRecord[],
  targetBedtime: string,
): AdaptiveSleepWindow {
  const safeTarget = STRICT_HHMM_RE.test(targetBedtime) ? targetBedtime : "23:30";
  const targetMin = toNightMinutes(safeTarget) ?? 23 * 60 + 30;

  const recentSorted = [...calendarDays]
    .filter((d) => typeof d?.bedtime === "string" && STRICT_HHMM_RE.test(d.bedtime))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-5);

  const nightMinutes = recentSorted
    .map((d) => toNightMinutes(d.bedtime))
    .filter((v): v is number => v !== null && v >= 18 * 60);

  if (nightMinutes.length === 0) {
    return {
      targetBedtime: safeTarget,
      gentleWindowTime: safeTarget,
      isSteppingStone: false,
      coachCopy: `今晚按你设定的 ${safeTarget} 慢慢收尾就好`,
      recentShiftMinutes: 0,
      recentMedianBedtime: null,
    };
  }

  const medianMin = computeMedian(nightMinutes);
  const medianHHmm = formatNightMinutesToHHmm(medianMin);
  const gapMin = medianMin - targetMin;

  if (gapMin <= 25) {
    return {
      targetBedtime: safeTarget,
      gentleWindowTime: safeTarget,
      isSteppingStone: false,
      coachCopy: `最近常在 ${medianHHmm} 入睡，已经很贴近 ${safeTarget} 目标了`,
      recentShiftMinutes: 0,
      recentMedianBedtime: medianHHmm,
    };
  }

  const preferredStep = gapMin <= 45 ? 15 : gapMin <= 100 ? 20 : 25;
  const shiftMinutes = Math.min(preferredStep, gapMin, 45);
  const gentleMin = Math.max(targetMin, medianMin - shiftMinutes);
  const gentleWindowTime = formatNightMinutesToHHmm(gentleMin);

  return {
    targetBedtime: safeTarget,
    gentleWindowTime,
    isSteppingStone: true,
    coachCopy: `最近常在 ${medianHHmm} 入睡，今晚 ${gentleWindowTime} 前收尾就算顺势前移一步`,
    recentShiftMinutes: medianMin - gentleMin,
    recentMedianBedtime: medianHHmm,
  };
}

/**
 * Compare the user's own morning freshness rate on days after early sleep or completed wind-down
 * versus late nights without completing the micro-action.
 */
export function computePersonalBodyFeelProof(
  calendarDays: SleepDayRecord[],
): PersonalBodyFeelProof {
  const rated = calendarDays.filter(
    (d) =>
      d.morningEnergy === "fresh" ||
      d.morningEnergy === "okay" ||
      d.morningEnergy === "groggy",
  );
  const totalRatedDays = rated.length;

  const goodHabitDays = rated.filter((d) => d.actionCompleted || d.isEarlySleep);
  const baselineDays = rated.filter((d) => !d.actionCompleted && !d.isEarlySleep);

  const goodHabitFreshCount = goodHabitDays.filter((d) => d.morningEnergy === "fresh").length;
  const baselineFreshCount = baselineDays.filter((d) => d.morningEnergy === "fresh").length;

  const goodHabitFreshPct =
    goodHabitDays.length > 0
      ? Math.round((goodHabitFreshCount / goodHabitDays.length) * 100)
      : null;
  const baselineFreshPct =
    baselineDays.length > 0
      ? Math.round((baselineFreshCount / baselineDays.length) * 100)
      : null;

  if (totalRatedDays < 6 || goodHabitDays.length < 2 || baselineDays.length < 2) {
    return {
      totalRatedDays,
      goodHabitFreshPct: null,
      baselineFreshPct: null,
      summaryLine: `已记下 ${totalRatedDays}/6 晚晨起体感（早收尾与晚睡对照各需至少 2 晚），攒够样本后自动生成你自己的精力对照账本`,
      hasEnoughData: false,
      goodHabitCount: goodHabitDays.length,
      goodHabitFreshCount,
      baselineCount: baselineDays.length,
      baselineFreshCount,
    };
  }

  let summaryLine: string;
  if (goodHabitFreshPct !== null && baselineFreshPct !== null) {
    const baseText = `最近 ${totalRatedDays} 天体感对照：早睡或完成收尾次日 ${goodHabitFreshPct}% 清爽（${goodHabitFreshCount}/${goodHabitDays.length}），未完成晚睡次日 ${baselineFreshPct}% 清爽（${baselineFreshCount}/${baselineDays.length}）`;
    summaryLine =
      goodHabitFreshPct > baselineFreshPct
        ? `${baseText}。`
        : `${baseText}，也受总睡眠时长影响，继续记着看就好。`;
  } else if (goodHabitFreshPct !== null) {
    summaryLine = `最近记下的 ${totalRatedDays} 天里都有早睡或收尾，次日清爽比例 ${goodHabitFreshPct}%（${goodHabitFreshCount}/${goodHabitDays.length}）。`;
  } else {
    summaryLine = `最近记下的 ${totalRatedDays} 天都偏晚且未收尾，次日清爽比例 ${baselineFreshPct ?? 0}%（${baselineFreshCount}/${baselineDays.length}），下次提前收尾对比看看。`;
  }

  return {
    totalRatedDays,
    goodHabitFreshPct,
    baselineFreshPct,
    summaryLine,
    hasEnoughData: true,
    goodHabitCount: goodHabitDays.length,
    goodHabitFreshCount,
    baselineCount: baselineDays.length,
    baselineFreshCount,
  };
}
