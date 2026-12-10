import { getShanghaiDateStr, getShanghaiHourMinute } from "@/lib/sleep-metrics";
import { isCourse, mergeCampusTodos } from "./campus-todos";
import { tomorrowEarlyClass } from "./early-classes";
import { needsReview } from "./import-review";
import type {
  AdaptiveSleepWindow,
  AppDdlItem,
  BanditContextBucket,
  BanditDecisionFeaturesSnapshot,
  BanditDecisionLog,
  BetaArmPosterior,
  ExperienceBlockerId,
  MicroPsychPhaseId,
  MicroPsychRoutingRecommendation,
  MorningCapsulePreset,
  MorningEnergyLevel,
  NightCardArmId,
  PersonalBodyFeelProof,
  SilenceMode,
  SleepAppState,
  SleepDayRecord,
  TonightCapsuleState,
  WindowShiftDecision,
  ZeroTypingPsychFeatures,
} from "./types";

const STRICT_HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const STRICT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
  options?: { verifiedExamDue7dCnt?: number },
): AdaptiveSleepWindow {
  const safeTarget = STRICT_HHMM_RE.test(targetBedtime) ? targetBedtime : "23:30";
  const targetMin = toNightMinutes(safeTarget) ?? 23 * 60 + 30;
  const hasUpcomingExam =
    typeof options?.verifiedExamDue7dCnt === "number" && options.verifiedExamDue7dCnt > 0;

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

  const rawPreferredStep = gapMin <= 45 ? 15 : gapMin <= 100 ? 20 : 25;
  const preferredStep = hasUpcomingExam ? Math.min(rawPreferredStep, 15) : rawPreferredStep;
  const maxStep = hasUpcomingExam ? 15 : 45;
  const shiftMinutes = Math.min(preferredStep, gapMin, maxStep);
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

// ============================================================================
// Stage 1 Micro-Psychology State Machine + Online Contextual Bandit
// ============================================================================

export const BANDIT_DECAY_GAMMA = 0.92;
export const BANDIT_EPSILON_FLOOR = 0.1;
export const BANDIT_MAX_DECISION_LOGS = 60;
const PROPENSITY_MC_SAMPLES = 128;

export const ALL_NIGHT_CARD_ARMS: readonly NightCardArmId[] = [
  "guilt_free_20m",
  "park_one_ddl",
  "breath_447",
  "morning_capsule",
] as const;

export const BANDIT_CONTEXT_BUCKETS: readonly BanditContextBucket[] = [
  "autonomy_window",
  "ddl_rumination",
  "scroll_paralysis",
] as const;

/**
 * Psychology-informed Beta priors (alpha_0 + beta_0 = 4) for cold-start safety.
 * Priors are never decayed; only empirical (obsSuccess, obsFail) decay by gamma = 0.92.
 */
export const BANDIT_ARM_PRIORS: Record<
  BanditContextBucket,
  Record<NightCardArmId, { alpha: number; beta: number }>
> = {
  autonomy_window: {
    guilt_free_20m: { alpha: 2.8, beta: 1.2 },
    morning_capsule: { alpha: 2.4, beta: 1.6 },
    breath_447: { alpha: 1.6, beta: 2.4 },
    park_one_ddl: { alpha: 1.2, beta: 2.8 },
  },
  ddl_rumination: {
    park_one_ddl: { alpha: 3.0, beta: 1.0 },
    morning_capsule: { alpha: 2.0, beta: 2.0 },
    breath_447: { alpha: 1.8, beta: 2.2 },
    guilt_free_20m: { alpha: 1.2, beta: 2.8 },
  },
  scroll_paralysis: {
    breath_447: { alpha: 3.0, beta: 1.0 },
    morning_capsule: { alpha: 2.2, beta: 1.8 },
    park_one_ddl: { alpha: 1.4, beta: 2.6 },
    guilt_free_20m: { alpha: 1.0, beta: 3.0 },
  },
};

export function shiftCycleDateStr(cycleDate: string, offsetDays: number): string {
  const baseMs = STRICT_DATE_RE.test(cycleDate)
    ? Date.parse(`${cycleDate}T12:00:00+08:00`)
    : Date.now();
  const safeBase = Number.isFinite(baseMs) ? baseMs : Date.now();
  return getShanghaiDateStr(new Date(safeBase + offsetDays * 24 * 3600 * 1000));
}

export function diffCycleDateDays(fromDate: string, toDate: string): number {
  if (!STRICT_DATE_RE.test(fromDate) || !STRICT_DATE_RE.test(toDate)) return 0;
  const fromMs = Date.parse(`${fromDate}T12:00:00+08:00`);
  const toMs = Date.parse(`${toDate}T12:00:00+08:00`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0;
  return Math.round((toMs - fromMs) / (24 * 3600 * 1000));
}

export function makeBanditPosteriorKey(
  bucket: BanditContextBucket,
  arm: NightCardArmId,
): string {
  return `${bucket}:${arm}`;
}

function roundTo(value: number, digits: number): number {
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

function computeQuartile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1];
  if (next === undefined) return sorted[base];
  return sorted[base] + rest * (next - sorted[base]);
}

function hashSeed32(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h === 0 ? 0x9e3779b9 : h;
}

function createSeededRng(seedKey: string): () => number {
  let state = hashSeed32(seedKey);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const raw = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    // Clamp strictly inside (0, 1) for safe log/sqrt calls
    return raw <= 1e-12 ? 1e-12 : raw >= 1 - 1e-12 ? 1 - 1e-12 : raw;
  };
}

function sampleStandardNormal(rng: () => number): number {
  const u1 = rng();
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Marsaglia-Tsang Gamma sampler for shape > 0.
 */
function sampleGamma(shape: number, rng: () => number): number {
  if (!Number.isFinite(shape) || shape <= 0) return 1e-6;
  if (shape < 1) {
    return sampleGamma(shape + 1, rng) * Math.pow(rng(), 1 / shape);
  }
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (let i = 0; i < 200; i++) {
    const x = sampleStandardNormal(rng);
    const vRaw = 1 + c * x;
    if (vRaw <= 0) continue;
    const v = vRaw * vRaw * vRaw;
    const u = rng();
    const x2 = x * x;
    if (u < 1 - 0.0331 * x2 * x2) {
      return d * v;
    }
    if (Math.log(u) < 0.5 * x2 + d * (1 - v + Math.log(v))) {
      return d * v;
    }
  }
  return Math.max(1e-6, shape);
}

function sampleBeta(alpha: number, beta: number, rng: () => number): number {
  const safeA = Math.max(0.05, Number.isFinite(alpha) ? alpha : 1);
  const safeB = Math.max(0.05, Number.isFinite(beta) ? beta : 1);
  const g1 = sampleGamma(safeA, rng);
  const g2 = sampleGamma(safeB, rng);
  const sum = g1 + g2;
  if (!Number.isFinite(sum) || sum <= 0) {
    return safeA / (safeA + safeB);
  }
  return g1 / sum;
}

function resolveArmAlphaBeta(
  state: SleepAppState,
  bucket: BanditContextBucket,
  arm: NightCardArmId,
): { alpha: number; beta: number } {
  const prior = BANDIT_ARM_PRIORS[bucket][arm];
  const posterior = state.banditPosteriors?.[makeBanditPosteriorKey(bucket, arm)];
  const obsSuccess =
    posterior && Number.isFinite(posterior.obsSuccess) ? Math.max(0, posterior.obsSuccess) : 0;
  const obsFail =
    posterior && Number.isFinite(posterior.obsFail) ? Math.max(0, posterior.obsFail) : 0;
  return {
    alpha: prior.alpha + obsSuccess,
    beta: prior.beta + obsFail,
  };
}

/**
 * Find the nearest parkable (active, non-hidden, non-course, reviewed, not yet parked tonight)
 * DDL or campus todo item across merged todos.
 */
export function findParkableDdlItem(
  state: SleepAppState,
  now: Date = new Date(),
): AppDdlItem | null {
  const safeNow = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  const cycleDate = getSleepCycleDateStr(safeNow);
  const candidates = mergeCampusTodos(state)
    .filter(
      (item) =>
        !item.completed &&
        !item.hidden &&
        !isCourse(item) &&
        !needsReview(item) &&
        item.parkedFromCycleDate !== cycleDate,
    )
    .map((item) => {
      const parsed = Date.parse(item.dueAt || item.startsAt || "");
      return { item, dueMs: Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER };
    })
    .sort((a, b) => a.dueMs - b.dueMs);
  return candidates[0]?.item ?? null;
}

/**
 * Pure zero-typing feature extractor assembled solely from objective clock,
 * sleep history, deadline timing, and low-friction tap signals.
 */
export function extractZeroTypingFeatures(
  state: SleepAppState,
  now: Date = new Date(),
): ZeroTypingPsychFeatures {
  const safeNow = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  const nowMs = safeNow.getTime();
  const cycleDate = getSleepCycleDateStr(safeNow);
  const { hour: shanghaiHour, minute: shanghaiMinute } = getShanghaiHourMinute(safeNow);
  const openNightMin =
    shanghaiHour < 6
      ? (shanghaiHour + 24) * 60 + shanghaiMinute
      : shanghaiHour * 60 + shanghaiMinute;

  const windDownMin = toNightMinutes(state.profile.windDownTime) ?? 23 * 60;
  const targetMin = toNightMinutes(state.profile.targetBedtime) ?? 23 * 60 + 30;
  const deltaToWinddownMin = openNightMin - windDownMin;

  const cycleDow = getShanghaiHourMinute(`${cycleDate}T12:00:00+08:00`).dayOfWeek;
  const isWeekendNight = cycleDow === 5 || cycleDow === 6;

  const sortedCalendar = [...(state.calendarDays ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const recent7 = sortedCalendar.slice(-7);
  const bedMins7 = recent7
    .map((d) => toNightMinutes(d.bedtime))
    .filter((v): v is number => v !== null && v >= 18 * 60)
    .sort((a, b) => a - b);

  const medianBed7dMin = bedMins7.length > 0 ? computeMedian(bedMins7) : null;
  const iqrBed7dMin =
    bedMins7.length >= 2
      ? Math.round(computeQuartile(bedMins7, 0.75) - computeQuartile(bedMins7, 0.25))
      : null;
  const deltaToMedianBedMin = openNightMin - (medianBed7dMin ?? targetMin);
  const gapMedianToTargetMin = medianBed7dMin !== null ? medianBed7dMin - targetMin : 0;

  let lateStreakDays = 0;
  for (let i = sortedCalendar.length - 1; i >= 0 && lateStreakDays < 14; i--) {
    if (sortedCalendar[i].isEarlySleep === false) {
      lateStreakDays += 1;
    } else {
      break;
    }
  }

  let ddlDue12hCnt = 0;
  let ddlDue48hCnt = 0;
  let ddlUnscheduled48hCnt = 0;
  let verifiedExamDue7dCnt = 0;
  let urgencyRaw = 0;
  const parkable72h: Array<{ id: string; dueMs: number }> = [];

  const mergedTodos = mergeCampusTodos(state);
  const verifiedVisibleTodos = mergedTodos.filter(
    (item) => !item.hidden && !isCourse(item) && !needsReview(item),
  );

  for (const item of verifiedVisibleTodos) {
    if (item.completed) continue;
    const dueMs = Date.parse(item.dueAt || item.startsAt || "");
    const examMs = Date.parse(item.startsAt || item.dueAt || "");
    if (
      item.kind === "exam" &&
      Number.isFinite(examMs) &&
      examMs >= nowMs &&
      examMs <= nowMs + 7 * 86_400_000
    ) {
      verifiedExamDue7dCnt += 1;
    }
    if (item.parkedFromCycleDate === cycleDate) continue;
    if (!Number.isFinite(dueMs)) continue;
    const hoursLeft = (dueMs - nowMs) / 3600000;
    if (hoursLeft >= -2 && hoursLeft <= 12) {
      ddlDue12hCnt += 1;
    }
    if (hoursLeft >= -6 && hoursLeft <= 48) {
      ddlDue48hCnt += 1;
      if (!item.scheduledToday) {
        ddlUnscheduled48hCnt += 1;
      }
    }
    if (hoursLeft >= -6 && hoursLeft <= 72) {
      parkable72h.push({ id: item.id, dueMs });
      urgencyRaw += 1 / Math.max(1, Math.max(0, hoursLeft) / 12);
    }
  }
  parkable72h.sort((a, b) => a.dueMs - b.dueMs);
  const ddlDue72hUnparkedCnt = parkable72h.length;
  const nearestParkableDdlId = parkable72h[0]?.id ?? null;
  const ddlUrgencyScore = roundTo(Math.min(5, urgencyRaw), 2);

  const wakeParts = STRICT_HHMM_RE.test(state.profile.wakeTimeTarget)
    ? state.profile.wakeTimeTarget.split(":").map(Number)
    : [7, 30];
  const wakeTimeTargetMinutes = wakeParts[0] * 60 + wakeParts[1];
  const hasEarlyClassTomorrow =
    Boolean(tomorrowEarlyClass(state, safeNow)) || wakeTimeTargetMinutes <= 7 * 60 + 30;

  const isSamePlanCycle = state.tonightPlan?.date === cycleDate;
  const leisureUntilMs =
    isSamePlanCycle && state.tonightPlan.leisureAllowanceUntil
      ? Date.parse(state.tonightPlan.leisureAllowanceUntil)
      : Number.NaN;
  const hasActiveLeisure = Number.isFinite(leisureUntilMs) && leisureUntilMs > nowMs;
  const usedLeisure20m = Boolean(
    isSamePlanCycle && (state.tonightPlan.usedLeisure20mTonight || hasActiveLeisure),
  );

  let leisureExpiredAgoMin = 999;
  if (isSamePlanCycle && Number.isFinite(leisureUntilMs)) {
    leisureExpiredAgoMin = roundTo((nowMs - leisureUntilMs) / 60000, 1);
  } else if (
    isSamePlanCycle &&
    state.tonightPlan.usedLeisure20mTonight &&
    !state.tonightPlan.completed
  ) {
    leisureExpiredAgoMin = 1;
  }

  const snoozeCount = isSamePlanCycle
    ? Math.max(0, Math.floor(state.tonightPlan.snoozeCountTonight ?? 0))
    : 0;
  const capsuleSavedTonight = Boolean(
    state.tonightCapsule &&
      state.tonightCapsule.date === cycleDate &&
      !state.tonightCapsule.unsealedAt,
  );
  const parkedDdlTonight = Boolean(
    isSamePlanCycle &&
      state.tonightPlan.parkedDdlId &&
      verifiedVisibleTodos.some(
        (item) =>
          item.id === state.tonightPlan.parkedDdlId &&
          !item.completed &&
          item.parkedFromCycleDate === cycleDate,
      ),
  );

  const lastReasonId = state.tonightPlan?.reasonId ?? "depleted_revenge";
  const lastBlockerId: ExperienceBlockerId | null =
    [...sortedCalendar.slice(-5)]
      .reverse()
      .find((d) => !d.actionCompleted && d.experienceBlocker)?.experienceBlocker ?? null;

  const proof = computePersonalBodyFeelProof(sortedCalendar);
  const hasPersonalProof = proof.hasEnoughData;
  const personalFreshLift =
    proof.hasEnoughData &&
    proof.goodHabitFreshPct !== null &&
    proof.baselineFreshPct !== null
      ? roundTo((proof.goodHabitFreshPct - proof.baselineFreshPct) / 100, 3)
      : 0;

  const recent14 = sortedCalendar.slice(-14);
  const completed14 = recent14.filter((d) => d.actionCompleted).length;
  const actionAcceptRate14d = roundTo((completed14 + 1) / (recent14.length + 2), 3);

  const rated7 = recent7.filter(
    (d) =>
      d.morningEnergy === "fresh" ||
      d.morningEnergy === "okay" ||
      d.morningEnergy === "groggy",
  ).length;
  const morningFeelRate7d = roundTo((rated7 + 1) / (recent7.length + 2), 3);

  const latestCalendarDate = sortedCalendar[sortedCalendar.length - 1]?.date ?? null;
  const anchorActiveDate =
    state.lastActiveCycleDate && STRICT_DATE_RE.test(state.lastActiveCycleDate)
      ? state.lastActiveCycleDate
      : latestCalendarDate;
  const daysSinceLastOpen = anchorActiveDate
    ? Math.max(0, diffCycleDateDays(anchorActiveDate, cycleDate))
    : 0;

  const storedIgnored = Math.max(0, Math.floor(state.consecutiveIgnoredDays ?? 0));
  const gapIgnored =
    state.lastActiveCycleDate &&
    STRICT_DATE_RE.test(state.lastActiveCycleDate) &&
    cycleDate > state.lastActiveCycleDate
      ? Math.max(0, diffCycleDateDays(state.lastActiveCycleDate, cycleDate) - 1)
      : 0;
  const consecutiveIgnoredDays = Math.max(storedIgnored, gapIgnored);

  const recordedCount = sortedCalendar.length;
  const cohortDayBucket: "d1_d2" | "d3_d7" | "d8_plus" =
    recordedCount <= 2 ? "d1_d2" : recordedCount <= 7 ? "d3_d7" : "d8_plus";

  return {
    cycleDate,
    openNightMin,
    shanghaiHour,
    shanghaiMinute,
    deltaToWinddownMin,
    deltaToMedianBedMin,
    isWeekendNight,
    medianBed7dMin,
    iqrBed7dMin,
    gapMedianToTargetMin,
    lateStreakDays,
    ddlDue12hCnt,
    ddlDue48hCnt,
    ddlDue72hUnparkedCnt,
    ddlUrgencyScore,
    ddlUnscheduled48hCnt,
    nearestParkableDdlId,
    verifiedExamDue7dCnt,
    hasEarlyClassTomorrow,
    usedLeisure20m,
    leisureExpiredAgoMin,
    snoozeCount,
    capsuleSavedTonight,
    parkedDdlTonight,
    lastReasonId,
    lastBlockerId,
    personalFreshLift,
    hasPersonalProof,
    actionAcceptRate14d,
    morningFeelRate7d,
    consecutiveIgnoredDays,
    daysSinceLastOpen,
    cohortDayBucket,
  };
}

/**
 * Map zero-typing behavioral & clock features into one of 7 micro-psychology phases.
 */
export function classifyMicroPsychPhase(
  features: ZeroTypingPsychFeatures,
): MicroPsychPhaseId {
  const clockMin = features.shanghaiHour * 60 + features.shanghaiMinute;

  if (clockMin >= 5 * 60 && clockMin < 12 * 60) {
    return "morning_truth";
  }
  if (clockMin >= 12 * 60 && clockMin < 19 * 60 + 30) {
    return "daytime_steady";
  }
  if (clockMin >= 19 * 60 + 30 && clockMin < 21 * 60 + 30) {
    return "evening_optimism";
  }
  if (clockMin >= 90 && clockMin < 5 * 60) {
    return "post_midnight_safe";
  }

  // Core bedtime window: 21:30 - 01:29
  const hasExpiredLeisureTonight =
    features.usedLeisure20m &&
    features.leisureExpiredAgoMin >= 0 &&
    features.leisureExpiredAgoMin < 360;

  if ((clockMin >= 30 && clockMin < 90) || hasExpiredLeisureTonight || features.snoozeCount >= 2) {
    return "scroll_paralysis";
  }

  const hasRuminationSignal =
    features.ddlDue48hCnt > 0 ||
    features.lastBlockerId === "ddl_sudden" ||
    features.lastBlockerId === "dorm_or_mood" ||
    features.lastReasonId === "ddl_rush" ||
    features.lastReasonId === "low_mood";

  if (hasRuminationSignal) {
    return "ddl_rumination";
  }

  if (clockMin < 30 && features.deltaToMedianBedMin >= 0) {
    return "scroll_paralysis";
  }

  if (
    features.openNightMin >= 23 * 60 + 30 &&
    (features.deltaToMedianBedMin >= 0 || features.snoozeCount >= 1)
  ) {
    return "scroll_paralysis";
  }

  return "autonomy_reclaim";
}

function mapPhaseToBanditBucket(phase: MicroPsychPhaseId): BanditContextBucket | null {
  if (phase === "autonomy_reclaim") return "autonomy_window";
  if (phase === "ddl_rumination") return "ddl_rumination";
  if (phase === "scroll_paralysis") return "scroll_paralysis";
  return null;
}

function buildFeaturesSnapshot(
  features: ZeroTypingPsychFeatures,
): BanditDecisionFeaturesSnapshot {
  return {
    openNightMin: features.openNightMin,
    medianBed7dMin: features.medianBed7dMin,
    iqrBed7dMin: features.iqrBed7dMin,
    ddlDue12hCnt: features.ddlDue12hCnt,
    ddlDue48hCnt: features.ddlDue48hCnt,
    ddlUrgencyScore: features.ddlUrgencyScore,
    usedLeisure20m: features.usedLeisure20m,
    snoozeCount: features.snoozeCount,
    lateStreakDays: features.lateStreakDays,
    consecutiveIgnoredDays: features.consecutiveIgnoredDays,
    daysSinceLastOpen: features.daysSinceLastOpen,
    hasPersonalProof: features.hasPersonalProof,
    isWeekendNight: features.isWeekendNight,
    hasEarlyClassTomorrow: features.hasEarlyClassTomorrow,
    verifiedExamDue7dCnt: Math.max(0, Math.floor(features.verifiedExamDue7dCnt)),
    capsuleSavedTonight: features.capsuleSavedTonight,
  };
}

function resolveCardArmPlainCopy(arm: NightCardArmId): {
  primaryCtaLabel: string;
  helperLine: string;
} {
  switch (arm) {
    case "guilt_free_20m":
      return {
        primaryCtaLabel: "领 20 分钟纯玩留白",
        helperLine: "这 20 分钟完全属于你自己，放心玩会儿再收尾",
      };
    case "park_one_ddl":
      return {
        primaryCtaLabel: "先交给明早清醒的我",
        helperLine: "把最近一件挂心的待办暂存到明早，今晚不用一直在脑里转",
      };
    case "breath_447":
      return {
        primaryCtaLabel: "做 15 秒 4-4-7 慢呼吸",
        helperLine: "不锁屏随时可停，帮眼睛和手指慢慢刹个车",
      };
    case "morning_capsule":
      return {
        primaryCtaLabel: "存个明早小确幸",
        helperLine: "不是戒掉喜欢的事，是留到明早清醒时拆",
      };
  }
}

function resolvePhaseReasonTag(
  phase: MicroPsychPhaseId,
  windowShift: WindowShiftDecision,
): string {
  if (phase === "post_midnight_safe") {
    return "夜深了，今晚先放过自己，现在睡也能多回血";
  }
  if (windowShift === "relax_ddl_night") {
    return "今晚待办偏紧，先放宽目标不硬熬";
  }
  switch (phase) {
    case "ddl_rumination":
      return "脑子还挂着待办，先卸下一件再睡";
    case "scroll_paralysis":
      return "有点累但停不下来，先慢 15 秒";
    case "autonomy_reclaim":
      return "忙了一整天，先给自己留点喘息时间";
    case "evening_optimism":
      return "傍晚状态正好，今晚目标先留点余地";
    case "morning_truth":
      return "早上好，1 秒记下今早真实体感";
    case "daytime_steady":
      return "白天顺手推进一点，晚上会更轻松";
  }
}

function computeEligibleArms(features: ZeroTypingPsychFeatures): NightCardArmId[] {
  const eligible = ALL_NIGHT_CARD_ARMS.filter((arm) => {
    if (arm === "park_one_ddl" && features.ddlDue72hUnparkedCnt === 0) return false;
    if (arm === "guilt_free_20m" && features.usedLeisure20m) return false;
    return true;
  });
  if (!eligible.includes("breath_447")) {
    eligible.push("breath_447");
  }
  return eligible;
}

/**
 * Pure read-only evaluation of Stage 1 micro-psychology routing & online Contextual Bandit.
 * Deterministic for the same (userId, cycleDate, contextBucket, eligibleArms), and reuses
 * any existing persisted decisionLog matching (cycleDate, contextBucket) whose arm is still eligible.
 */
export function evaluateMicroPsychRouting(
  state: SleepAppState,
  now: Date = new Date(),
): MicroPsychRoutingRecommendation {
  const safeNow = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  const features = extractZeroTypingFeatures(state, safeNow);
  const phase = classifyMicroPsychPhase(features);
  const contextBucket = mapPhaseToBanditBucket(phase);
  const eligibleArms = computeEligibleArms(features);

  const adaptive = computeAdaptiveSleepWindow(state.calendarDays, state.profile.targetBedtime, {
    verifiedExamDue7dCnt: features.verifiedExamDue7dCnt,
  });
  const targetMin = toNightMinutes(adaptive.targetBedtime) ?? 23 * 60 + 30;
  const baseMin = features.medianBed7dMin ?? targetMin;

  let windowShift: WindowShiftDecision;
  let recommendedBedtime: string;
  if (features.ddlDue12hCnt >= 1 || features.lastBlockerId === "ddl_sudden") {
    windowShift = "relax_ddl_night";
    recommendedBedtime = formatNightMinutesToHHmm(baseMin + 30);
  } else if (
    features.daysSinceLastOpen >= 2 ||
    (features.iqrBed7dMin !== null && features.iqrBed7dMin > 60) ||
    !adaptive.isSteppingStone
  ) {
    windowShift = "hold_baseline";
    recommendedBedtime = adaptive.recentMedianBedtime ?? adaptive.targetBedtime;
  } else if (adaptive.recentShiftMinutes <= 17) {
    windowShift = "shift_earlier_15";
    recommendedBedtime = adaptive.gentleWindowTime;
  } else if (adaptive.recentShiftMinutes <= 22) {
    windowShift = "shift_earlier_20";
    recommendedBedtime = adaptive.gentleWindowTime;
  } else {
    windowShift = "shift_earlier_25";
    recommendedBedtime = adaptive.gentleWindowTime;
  }

  let silenceMode: SilenceMode = "deliver_normal";
  if (phase === "post_midnight_safe" || features.consecutiveIgnoredDays >= 2) {
    silenceMode = "silent_backoff";
  } else if (features.ddlDue12hCnt >= 2) {
    silenceMode = "in_app_only";
  }

  let primaryArm: NightCardArmId = "breath_447";
  let orderedArms: NightCardArmId[] = [...eligibleArms];
  let propensity = 1;
  let reusedExistingDecision = false;

  if (contextBucket === null) {
    const preferenceOrder: NightCardArmId[] =
      phase === "post_midnight_safe"
        ? ["breath_447", "morning_capsule", "park_one_ddl", "guilt_free_20m"]
        : phase === "evening_optimism" || phase === "daytime_steady"
          ? features.ddlDue48hCnt > 0
            ? ["park_one_ddl", "morning_capsule", "breath_447", "guilt_free_20m"]
            : ["morning_capsule", "breath_447", "park_one_ddl", "guilt_free_20m"]
          : ["morning_capsule", "breath_447", "park_one_ddl", "guilt_free_20m"];

    orderedArms = preferenceOrder.filter((arm) => eligibleArms.includes(arm));
    primaryArm = orderedArms[0] ?? "breath_447";
    propensity = 1;
  } else {
    const paramsByArm = new Map<NightCardArmId, { alpha: number; beta: number; mean: number }>();
    for (const arm of eligibleArms) {
      const base = resolveArmAlphaBeta(state, contextBucket, arm);
      const earlyBoost =
        contextBucket === "autonomy_window" &&
        features.hasEarlyClassTomorrow &&
        (arm === "morning_capsule" || arm === "park_one_ddl")
          ? 0.3
          : 0;
      const alpha = base.alpha + earlyBoost;
      const beta = base.beta;
      paramsByArm.set(arm, { alpha, beta, mean: alpha / (alpha + beta) });
    }

    const existingLog = [...(state.decisionLogs ?? [])]
      .reverse()
      .find(
        (log) =>
          log.cycleDate === features.cycleDate &&
          log.contextBucket === contextBucket &&
          eligibleArms.includes(log.chosenArm),
      );

    if (existingLog) {
      primaryArm = existingLog.chosenArm;
      const storedProp = Number.isFinite(existingLog.propensity) ? existingLog.propensity : 0.25;
      propensity = roundTo(Math.max(0.0001, Math.min(1, storedProp)), 4);
      reusedExistingDecision = true;
    } else if (eligibleArms.length === 1) {
      primaryArm = eligibleArms[0];
      propensity = 1;
    } else {
      const baseSeed = `${state.userId}|${features.cycleDate}|${contextBucket}|${eligibleArms.join(",")}`;

      // 128-sample Monte Carlo estimate of Thompson Sampling win probability with epsilon floor
      const propRng = createSeededRng(`${baseSeed}|propensity`);
      const wins = new Map<NightCardArmId, number>();
      for (const arm of eligibleArms) wins.set(arm, 0);

      for (let s = 0; s < PROPENSITY_MC_SAMPLES; s++) {
        let bestArm = eligibleArms[0];
        let bestVal = -1;
        for (const arm of eligibleArms) {
          const p = paramsByArm.get(arm)!;
          const val = sampleBeta(p.alpha, p.beta, propRng);
          if (val > bestVal) {
            bestVal = val;
            bestArm = arm;
          }
        }
        wins.set(bestArm, (wins.get(bestArm) ?? 0) + 1);
      }

      // Deterministic single-night arm selection respecting epsilon_floor = 0.10
      const selectRng = createSeededRng(`${baseSeed}|select`);
      const exploreDraw = selectRng();
      if (exploreDraw < BANDIT_EPSILON_FLOOR) {
        const idx = Math.min(
          eligibleArms.length - 1,
          Math.floor(selectRng() * eligibleArms.length),
        );
        primaryArm = eligibleArms[idx];
      } else {
        let bestArm = eligibleArms[0];
        let bestVal = -1;
        for (const arm of eligibleArms) {
          const p = paramsByArm.get(arm)!;
          const val = sampleBeta(p.alpha, p.beta, selectRng);
          if (val > bestVal) {
            bestVal = val;
            bestArm = arm;
          }
        }
        primaryArm = bestArm;
      }

      const tsProb = (wins.get(primaryArm) ?? 0) / PROPENSITY_MC_SAMPLES;
      const mixedProb =
        (1 - BANDIT_EPSILON_FLOOR) * tsProb + BANDIT_EPSILON_FLOOR / eligibleArms.length;
      propensity = roundTo(Math.max(0.0001, Math.min(1, mixedProb)), 4);
    }

    const othersSorted = eligibleArms
      .filter((arm) => arm !== primaryArm)
      .sort((a, b) => (paramsByArm.get(b)?.mean ?? 0) - (paramsByArm.get(a)?.mean ?? 0));
    orderedArms = [primaryArm, ...othersSorted];
  }

  const armCopy = resolveCardArmPlainCopy(primaryArm);
  const reasonTag = resolvePhaseReasonTag(phase, windowShift);
  const welcomeBackLine =
    features.daysSinceLastOpen >= 2
      ? "欢迎回来，不用补录，今晚顺手记这一步就好。"
      : null;

  return {
    cycleDate: features.cycleDate,
    phase,
    contextBucket,
    primaryArm,
    orderedArms,
    eligibleArms,
    windowShift,
    recommendedBedtime,
    silenceMode,
    propensity,
    reasonTag,
    primaryCtaLabel: armCopy.primaryCtaLabel,
    helperLine: armCopy.helperLine,
    welcomeBackLine,
    reusedExistingDecision,
    features: buildFeaturesSnapshot(features),
  };
}

/**
 * Append/lock a BanditDecisionLog for (cycleDate, contextBucket) if not yet logged tonight.
 * Keeps at most BANDIT_MAX_DECISION_LOGS (60) recent entries for KV payload hygiene.
 */
export function ensureDecisionLogForRouting(
  existingLogs: BanditDecisionLog[] | undefined,
  routing: MicroPsychRoutingRecommendation,
  now: Date = new Date(),
): { logs: BanditDecisionLog[]; log: BanditDecisionLog | null } {
  const baseLogs = Array.isArray(existingLogs) ? [...existingLogs] : [];
  if (!routing.contextBucket) {
    return { logs: baseLogs.slice(-BANDIT_MAX_DECISION_LOGS), log: null };
  }
  const existingIdx = baseLogs.findIndex(
    (entry) =>
      entry.cycleDate === routing.cycleDate &&
      entry.contextBucket === routing.contextBucket,
  );
  if (existingIdx !== -1) {
    return {
      logs: baseLogs.slice(-BANDIT_MAX_DECISION_LOGS),
      log: baseLogs[existingIdx],
    };
  }
  const created: BanditDecisionLog = {
    cycleDate: routing.cycleDate,
    decidedAt: now.toISOString(),
    phase: routing.phase,
    contextBucket: routing.contextBucket,
    chosenArm: routing.primaryArm,
    propensity: roundTo(Math.max(0.0001, Math.min(1, routing.propensity)), 4),
    windowShift: routing.windowShift,
    silenceMode: routing.silenceMode,
    features: routing.features,
    acceptedTonight: false,
    outcomeBedtime: null,
    outcomeActionCompleted: null,
    outcomeGentleShiftWin: null,
    rewardSettled: false,
    rewardSettledAt: null,
    rewardValue: null,
  };
  const nextLogs = [...baseLogs, created].slice(-BANDIT_MAX_DECISION_LOGS);
  return { logs: nextLogs, log: created };
}

/**
 * Idempotently settle delayed composite rewards for all unsettled Bandit decision logs
 * belonging to `targetDate` (05:00 sleep-cycle date), updating only empirical (obsSuccess, obsFail)
 * with decay factor gamma = 0.92 so psychology priors remain intact.
 *
 * Weights: 0.25 * r_accept + 0.35 * r_sleep_shift + 0.25 * r_morning_feel + 0.15 * r_retention
 * Missing morning feel redistributes its 0.25 weight proportionally across active terms.
 */
export function settleBanditRewardsForDate(
  state: SleepAppState,
  targetDate: string,
  now: Date = new Date(),
  overrideMorningEnergy?: MorningEnergyLevel | null,
): SleepAppState {
  if (!STRICT_DATE_RE.test(targetDate)) return state;
  const currentLogs = Array.isArray(state.decisionLogs) ? state.decisionLogs : [];
  const hasUnsettled = currentLogs.some(
    (log) => log.cycleDate === targetDate && !log.rewardSettled,
  );
  if (!hasUnsettled) {
    return state;
  }

  const safeNow = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  const nowIso = safeNow.toISOString();
  const dayRecord = (state.calendarDays ?? []).find((d) => d.date === targetDate) ?? null;
  const effectiveEnergy = dayRecord?.morningEnergy ?? overrideMorningEnergy ?? null;

  const nextPosteriors: Record<string, BetaArmPosterior> = {
    ...(state.banditPosteriors ?? {}),
  };

  const nextLogs = currentLogs.map((log) => {
    if (log.cycleDate !== targetDate || log.rewardSettled) {
      return log;
    }

    const rAccept =
      log.acceptedTonight === true ||
      log.outcomeActionCompleted === true ||
      dayRecord?.actionCompleted === true
        ? 1
        : 0;

    const bedtime = dayRecord?.bedtime ?? log.outcomeBedtime ?? null;
    const isGentleWin = Boolean(dayRecord?.isGentleShiftWin || log.outcomeGentleShiftWin);
    let rSleepShift: number;
    if (isGentleWin || dayRecord?.isEarlySleep === true) {
      rSleepShift = 1;
    } else if (bedtime && STRICT_HHMM_RE.test(bedtime)) {
      const bedMin = toNightMinutes(bedtime);
      const medMin = log.features?.medianBed7dMin ?? null;
      if (bedMin !== null && medMin !== null) {
        if (bedMin <= medMin - 10) rSleepShift = 1;
        else if (bedMin <= medMin + 15) rSleepShift = 0.4;
        else rSleepShift = 0;
      } else {
        rSleepShift = 0.4;
      }
    } else {
      rSleepShift = 0;
    }

    const activeCycleDate = state.lastActiveCycleDate ?? getSleepCycleDateStr(safeNow);
    const returnGap = diffCycleDateDays(targetDate, activeCycleDate);
    const rRetention =
      returnGap >= 0 && returnGap <= 2 && (state.consecutiveIgnoredDays ?? 0) < 2 ? 1 : 0;

    let weightedSum = 0.25 * rAccept + 0.35 * rSleepShift + 0.15 * rRetention;
    let totalWeight = 0.25 + 0.35 + 0.15;

    if (effectiveEnergy === "fresh" || effectiveEnergy === "okay" || effectiveEnergy === "groggy") {
      const rMorningFeel =
        effectiveEnergy === "fresh" ? 1 : effectiveEnergy === "okay" ? 0.5 : 0;
      weightedSum += 0.25 * rMorningFeel;
      totalWeight += 0.25;
    }

    const rewardValue = roundTo(
      Math.max(0, Math.min(1, totalWeight > 0 ? weightedSum / totalWeight : 0)),
      4,
    );

    const key = makeBanditPosteriorKey(log.contextBucket, log.chosenArm);
    const prev = nextPosteriors[key];
    const prevSuccess = prev && Number.isFinite(prev.obsSuccess) ? Math.max(0, prev.obsSuccess) : 0;
    const prevFail = prev && Number.isFinite(prev.obsFail) ? Math.max(0, prev.obsFail) : 0;
    const prevPulls = prev && Number.isFinite(prev.pulls) ? Math.max(0, Math.floor(prev.pulls)) : 0;

    nextPosteriors[key] = {
      obsSuccess: roundTo(prevSuccess * BANDIT_DECAY_GAMMA + rewardValue, 4),
      obsFail: roundTo(prevFail * BANDIT_DECAY_GAMMA + (1 - rewardValue), 4),
      pulls: prevPulls + 1,
      updatedAt: nowIso,
    };

    return {
      ...log,
      acceptedTonight: rAccept === 1,
      outcomeBedtime: bedtime,
      outcomeActionCompleted:
        dayRecord?.actionCompleted ?? log.outcomeActionCompleted ?? null,
      outcomeGentleShiftWin: isGentleWin,
      rewardSettled: true,
      rewardSettledAt: nowIso,
      rewardValue,
    };
  });

  return {
    ...state,
    banditPosteriors: nextPosteriors,
    decisionLogs: nextLogs.slice(-BANDIT_MAX_DECISION_LOGS),
  };
}
