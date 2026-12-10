import { getChronotypeLabels } from "./chronotype";
import {
  computeSocialJetlag,
  computeSymptomRadar,
  computeTagDiscoveries,
  evaluateActiveExperiment,
} from "./experiments";
import { tChoice } from "./i18n";
import { computeFourteenDayRiskHeatmap } from "./semester-radar";
import type {
  CaffeineImpactSummary,
  CaffeineLogEntry,
  CauseAttributionSummary,
  CircadianLifestyleWindows,
  DailyInsightPoint,
  EarlyClassComparisonSummary,
  EnergyCurvePoint,
  EnergyWindowsSummary,
  EnergyZone,
  FinalsAnchorSummary,
  InsightsAnalytics,
  Locale,
  MorningCheckinLog,
  NapLogEntry,
  NapPlanSummary,
  PacingAdvice,
  PilotMetricsSummary,
  ProgressDeltaSummary,
  RootCauseTag,
  SleepCycleOption,
  SleepStoreSnapshot,
  TimetableLesson,
  UserProfile,
  WearableInsightsSummary,
  WeeklyStorySummary,
  ZeitgeberStatus,
} from "./types";

const SHANGHAI_TZ = "Asia/Shanghai";
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

export function getShanghaiDateStr(date: Date | number | string = new Date()): string {
  const d = typeof date === "string" || typeof date === "number" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SHANGHAI_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function getShanghaiHourMinute(date: Date | number | string = new Date()): {
  hour: number;
  minute: number;
  dayOfWeek: number;
} {
  const d = typeof date === "string" || typeof date === "number" ? new Date(date) : date;
  const shifted = new Date(d.getTime() + SHANGHAI_OFFSET_MS);
  return {
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    dayOfWeek: shifted.getUTCDay(),
  };
}

/**
 * Determine the morning wake date (sleepDate) for an evening shutdown event.
 * If logged between 12:00 and 23:59, sleepDate is tomorrow morning;
 * if logged between 00:00 and 11:59 (e.g. 02:30 AM Late-Night Recovery), sleepDate is today's morning.
 */
export function resolveShutdownSleepDate(now = new Date()): {
  eveningDate: string;
  sleepDate: string;
} {
  const { hour } = getShanghaiHourMinute(now);
  const localToday = getShanghaiDateStr(now);
  if (hour >= 12) {
    const tomorrow = new Date(now.getTime() + 24 * 3600 * 1000);
    return {
      eveningDate: localToday,
      sleepDate: getShanghaiDateStr(tomorrow),
    };
  }
  const yesterday = new Date(now.getTime() - 24 * 3600 * 1000);
  return {
    eveningDate: getShanghaiDateStr(yesterday),
    sleepDate: localToday,
  };
}

/**
 * Signed bedtime delay gap in minutes: actual lights-out minus intended bedtime.
 * Handles midnight crossover using circular modulo 1440 centered in [-720, +720].
 * Positive = delayed past target bedtime; negative = earlier than target.
 */
export function computeBedtimeDelayGapMin(
  intendedHHmm: string,
  actualBedtimeIso: string,
): number {
  const [ihStr, imStr] = intendedHHmm.split(":");
  const intendedMin = (Number(ihStr) || 0) * 60 + (Number(imStr) || 0);
  const { hour, minute } = getShanghaiHourMinute(actualBedtimeIso);
  const actualMin = hour * 60 + minute;

  let diff = ((actualMin - intendedMin) % 1440 + 1440) % 1440;
  if (diff > 720) diff -= 1440;
  return Math.round(diff);
}

/**
 * Compute Sleep Regularity Index (SRI, 0-100 scale, Phillips et al. 2017 concept)
 * over 5-minute daily epochs across consecutive calendar nights.
 */
export function computeSriScore(checkins: MorningCheckinLog[]): number | null {
  if (checkins.length < 2) return null;
  const sorted = [...checkins].sort((a, b) => a.sleepDate.localeCompare(b.sleepDate));
  const BINS_PER_DAY = 288; // 24h * 60m / 5m

  const buildDailyMask = (log: MorningCheckinLog): Uint8Array => {
    const mask = new Uint8Array(BINS_PER_DAY);
    const startMs = Date.parse(log.actualBedtime);
    const endMs = Date.parse(log.wakeTime);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return mask;

    // Anchor at 00:00 Asia/Shanghai of (sleepDate - 1 day) through sleepDate 23:59, folding mod 24h
    for (let t = startMs; t < endMs; t += 5 * 60 * 1000) {
      const { hour, minute } = getShanghaiHourMinute(t);
      const bin = Math.floor((hour * 60 + minute) / 5) % BINS_PER_DAY;
      mask[bin] = 1;
    }
    return mask;
  };

  let pairCount = 0;
  let totalAgreement = 0;

  for (let i = 0; i < sorted.length - 1; i++) {
    const cur = sorted[i];
    const next = sorted[i + 1];
    const dayDiff = Math.round(
      (Date.parse(`${next.sleepDate}T00:00:00Z`) - Date.parse(`${cur.sleepDate}T00:00:00Z`)) /
        (24 * 3600 * 1000),
    );
    if (dayDiff !== 1) continue;

    const m1 = buildDailyMask(cur);
    const m2 = buildDailyMask(next);
    let same = 0;
    for (let b = 0; b < BINS_PER_DAY; b++) {
      if (m1[b] === m2[b]) same++;
    }
    totalAgreement += same / BINS_PER_DAY;
    pairCount++;
  }

  if (pairCount === 0) return null;
  return Math.round((totalAgreement / pairCount) * 1000) / 10;
}

/**
 * Generate compassionate, non-punitive daytime energy pacing guidance ("Ally, Not Warden").
 */
export function generatePacingAdvice(input: {
  totalSleepMin: number;
  morningEnergy: 1 | 2 | 3 | 4 | 5;
  hrvSdnnMs?: number | null;
  has8amClassToday?: boolean;
  firstClassToday?: TimetableLesson | null;
  locale?: Locale;
}): PacingAdvice {
  const locale = input.locale === "en" ? "en" : "zh";
  const hours = (input.totalSleepMin / 60).toFixed(1);
  const lowHrv = typeof input.hrvSdnnMs === "number" && input.hrvSdnnMs < 35;

  if (locale === "en") {
    const classTag = input.firstClassToday
      ? `First class ${input.firstClassToday.startTime} ${input.firstClassToday.courseName}${input.firstClassToday.classroom ? ` (${input.firstClassToday.classroom})` : ""}`
      : null;

    if (input.totalSleepMin < 360 || input.morningEnergy <= 2) {
      return {
        headline: `${hours}h slept · Gentle Pace Mode today`,
        body: lowHrv
          ? "Your nervous system is still recharging—no self-blame for last night. Trim the hardest task and count one small 15-minute win as enough."
          : "Short nights happen with SJTU mornings and deadlines. Skip perfection today and protect your basic rhythm.",
        napSuggestion: input.has8amClassToday
          ? `${classTag ? `${classTag}. ` : ""}Protect a quiet 20-minute eyes-closed rest after your 8 AM class or around 13:00–14:20.`
          : "Reserve a 20-minute afternoon power nap around 13:00–14:30 (set a 25-min alarm).",
        cognitiveWindow: classTag
          ? `${classTag}: coast through lectures lightly, and save deep problem-solving for one focused 2-hour block.`
          : "Keep heavy coding or derivations in 10:00–12:00 and leave light organizing for late afternoon.",
      };
    }

    if (input.totalSleepMin < 420 || input.morningEnergy === 3) {
      return {
        headline: `${hours}h slept · Steady Cruise Day`,
        body: "Enough rest to handle today's core classes cleanly. Remember to claim at least 15 guilt-free minutes for yourself tonight before bed.",
        napSuggestion: "If a 15:00 dip hits, try a 15-minute rest or short campus walk instead of a third coffee.",
        cognitiveWindow: classTag
          ? `${classTag}; 09:30–11:30 and 16:00–17:30 are great blocks for steady coursework.`
          : "09:30–11:30 and 16:00–17:30 are your cleanest windows for steady coursework.",
      };
    }

    return {
      headline: `${hours}h slept · Well-Rested Recovery`,
      body: "Solid overnight recovery! Tackle one or two priority assignments cleanly today, then park tomorrow's first step early tonight.",
      napSuggestion: "With strong reserves, a brief 10-minute midday unwind is plenty so you stay sleepy tonight.",
      cognitiveWindow: classTag
        ? `${classTag}—energy is high, so use your morning peak for the toughest lab or problem set.`
        : "Use your morning peak for your toughest lab or problem set, and save the evening for movement and rest.",
    };
  }

  const classTag = input.firstClassToday
    ? `今天首节 ${input.firstClassToday.startTime}「${input.firstClassToday.courseName}」${input.firstClassToday.classroom ? `（${input.firstClassToday.classroom}）` : ""}`
    : null;

  if (input.totalSleepMin < 360 || input.morningEnergy <= 2) {
    return {
      headline: `昨晚睡了 ${hours} 小时 · 今天切换「轻量护航模式」`,
      body: lowHrv
        ? "身体自主神经还在恢复中，不用对昨晚的自责。今天把难度最高的任务放一放，先完成一件 15 分钟的小事就够了。"
        : "睡得偏少完全正常，交大早课和 DDL 常常如此。今天不需要追求满分产出，守住节奏就是胜利。",
      napSuggestion: input.has8amClassToday
        ? `${classTag ? `${classTag}，` : ""}早八下课后或 13:00–14:20 间保护一个 20 分钟闭眼小睡，能明显拉回下午专注力。`
        : "午后 13:00–14:30 建议留 20 分钟小睡（设 25 分钟闹钟防睡沉）。",
      cognitiveWindow: classTag
        ? `${classTag}，课间只做轻度跟听；把硬核推导/写代码集中到精力最稳的 2 小时窗口。`
        : "把需要硬核推导/写代码的工作放在上午 10:00–12:00，傍晚只做整理类低耗任务。",
    };
  }

  if (input.totalSleepMin < 420 || input.morningEnergy === 3) {
    return {
      headline: `昨晚睡了 ${hours} 小时 · 稳态推进日`,
      body: "睡眠时长在及格线附近，白天精力足以应对核心课程。记得在晚间留出至少 15 分钟无愧放松时间，别把白天的压力带进被窝。",
      napSuggestion: "如果下午 15:00 左右犯困，用 15 分钟趴休或下楼走一圈代替第三杯咖啡。",
      cognitiveWindow: classTag
        ? `${classTag}；课余上午 09:30–11:30 与下午 16:00–17:30 最适合稳步推进 Canvas 作业。`
        : "上午 09:30–11:30 与下午 16:00–17:30 是最适合推进 Canvas 作业的窗口。",
    };
  }

  return {
    headline: `昨晚睡了 ${hours} 小时 · 充沛恢复状态`,
    body: "身体完成了一次很棒的夜间修复！今天可以稳稳推进一两个最想拿下的课程任务，晚上提前把明天第一步停泊好，轻松收尾。",
    napSuggestion: "精力充足时午后可只做 10 分钟闭目放空，把睡意留给今晚。",
    cognitiveWindow: classTag
      ? `${classTag}，白天状态在线，黄金档优先攻克最难实验/习题，傍晚留出运动和放松。`
      : "上午黄金档优先攻克最难的实验/习题，傍晚留出运动和社交放松。",
  };
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
}

export function computePilotMetricsSummary(store: SleepStoreSnapshot): PilotMetricsSummary {
  const { checkins, shutdowns, sessions, pilotStartDate, pilotPhase } = {
    checkins: store.morningCheckins,
    shutdowns: store.eveningShutdowns,
    sessions: store.sleepSessions,
    pilotStartDate: store.profile.pilotStartDate,
    pilotPhase: store.profile.pilotPhase,
  };

  // Partition baseline vs intervention by pilotStartDate + 3 days or explicit phase threshold
  const startMs = Date.parse(`${pilotStartDate}T00:00:00Z`);
  const baselineCheckins: MorningCheckinLog[] = [];
  const interventionCheckins: MorningCheckinLog[] = [];

  for (const c of checkins) {
    const cMs = Date.parse(`${c.sleepDate}T00:00:00Z`);
    const dayOffset = Math.floor((cMs - startMs) / (24 * 3600 * 1000));
    if (pilotPhase === "baseline" || dayOffset < 3) {
      baselineCheckins.push(c);
    } else {
      interventionCheckins.push(c);
    }
  }

  const causeBreakdown: Record<RootCauseTag, number> = { rbp: 0, ddl: 0, phone: 0 };
  for (const c of checkins) {
    if (c.causeTag) causeBreakdown[c.causeTag]++;
  }
  for (const s of shutdowns) {
    if (s.causeTag) causeBreakdown[s.causeTag]++;
  }

  return {
    totalDaysLogged: checkins.length,
    baselineNights: baselineCheckins.length,
    interventionNights: interventionCheckins.length,
    avgBedtimeDelayGapMin: avg(checkins.map((c) => c.bedtimeDelayGapMin)),
    baselineAvgDelayGapMin: avg(baselineCheckins.map((c) => c.bedtimeDelayGapMin)),
    interventionAvgDelayGapMin: avg(interventionCheckins.map((c) => c.bedtimeDelayGapMin)),
    avgSolMin: avg(checkins.map((c) => c.sleepOnsetLatencyMin)),
    avgSqsScore: avg(checkins.map((c) => c.sqsScore)),
    avgSleepMin: avg(checkins.map((c) => c.totalSleepMin)),
    sriScore: computeSriScore(checkins),
    causeBreakdown,
    wearableSyncCount: sessions.length,
  };
}

export function parseHHmmHours(hhmm: string, fallbackHours: number): number {
  const [hStr, mStr] = (hhmm || "").split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallbackHours;
  return h + m / 60;
}

export function parseHHmmMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function formatMinToHHmm(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getTodayNapLogs(
  snapshot: SleepStoreSnapshot,
  now = new Date(),
): NapLogEntry[] {
  const todayStr = getShanghaiDateStr(now);
  return (snapshot.napLogs ?? [])
    .filter((n) => n.date === todayStr)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

export function getTodayLatestNap(
  snapshot: SleepStoreSnapshot,
  now = new Date(),
): NapLogEntry | null {
  return getTodayNapLogs(snapshot, now)[0] ?? null;
}

export function getTodayCaffeineLogs(
  snapshot: SleepStoreSnapshot,
  now = new Date(),
): CaffeineLogEntry[] {
  const todayStr = getShanghaiDateStr(now);
  return (snapshot.caffeineLogs ?? [])
    .filter((c) => c.date === todayStr)
    .sort((a, b) => a.timeHHmm.localeCompare(b.timeHHmm));
}

const CAFFEINE_HALF_LIFE_HOURS = 5;

export function computeCaffeineImpact(
  energyCurve: EnergyCurvePoint[],
  todayLogs: CaffeineLogEntry[],
  targetBedtime: string,
): CaffeineImpactSummary {
  const todayTotalMg = Math.round(
    todayLogs.reduce((sum, entry) => sum + Math.max(0, entry.mg || 0), 0),
  );
  const bedH = parseHHmmHours(targetBedtime, 23.5);
  const effectiveBedH = bedH < 12 ? bedH + 24 : bedH;
  const bedStr = formatMinToHHmm(bedH * 60);
  const cutoffStr = formatMinToHHmm((effectiveBedH - 8.5) * 60);

  let rawBedtimeResidual = 0;
  for (const log of todayLogs) {
    const intakeMin = parseHHmmMinutes(log.timeHHmm);
    if (intakeMin === null) continue;
    const intakeH = intakeMin / 60;
    const elapsed = Math.max(0, effectiveBedH - intakeH);
    rawBedtimeResidual += Math.max(0, log.mg) * Math.pow(0.5, elapsed / CAFFEINE_HALF_LIFE_HOURS);
  }

  const bedtimeResidualMg =
    rawBedtimeResidual >= 1
      ? Math.round(rawBedtimeResidual)
      : Math.round(rawBedtimeResidual * 10) / 10;
  const predictedDelayMin =
    todayTotalMg === 0 || bedtimeResidualMg < 4
      ? 0
      : Math.max(1, Math.round(Math.min(75, bedtimeResidualMg * 0.42)));

  const adjustedEnergyCurve: EnergyCurvePoint[] = energyCurve.map((point) => {
    if (todayLogs.length === 0) {
      return { ...point };
    }
    let residualAtHour = 0;
    for (const log of todayLogs) {
      const intakeMin = parseHHmmMinutes(log.timeHHmm);
      if (intakeMin === null) continue;
      const intakeH = intakeMin / 60;
      if (point.hour >= intakeH) {
        residualAtHour +=
          Math.max(0, log.mg) * Math.pow(0.5, (point.hour - intakeH) / CAFFEINE_HALF_LIFE_HOURS);
      }
    }
    const boost =
      residualAtHour >= 1
        ? Math.min(22, Math.round(18 * (1 - Math.exp(-residualAtHour / 105))))
        : 0;
    return {
      ...point,
      energy: Math.max(10, Math.min(98, point.energy + boost)),
    };
  });

  let cutoffAdviceZh: string;
  let cutoffAdviceEn: string;
  if (todayTotalMg === 0) {
    cutoffAdviceZh = `今天暂未记录咖啡因，把最后一杯留到 ${cutoffStr} 前，今晚会更容易自然犯困。`;
    cutoffAdviceEn = `No caffeine logged today—keeping any cup before ${cutoffStr} protects tonight's natural sleepiness.`;
  } else if (bedtimeResidualMg >= 50) {
    cutoffAdviceZh = `${bedStr} 睡前预计仍有约 ${bedtimeResidualMg} mg 咖啡因未代谢，可能推迟入睡约 ${predictedDelayMin} 分钟；建议明天把最后一口提前到 ${cutoffStr} 前。`;
    cutoffAdviceEn = `Est. ${bedtimeResidualMg} mg remains at ${bedStr}, which may push sleep back by ~${predictedDelayMin} min. Aim for your last cup before ${cutoffStr} tomorrow.`;
  } else if (bedtimeResidualMg >= 20) {
    cutoffAdviceZh = `${bedStr} 睡前预计残留约 ${bedtimeResidualMg} mg（约推迟入睡 ${predictedDelayMin} 分钟）；${cutoffStr} 后改喝低因饮品或温水更稳妥。`;
    cutoffAdviceEn = `Est. ${bedtimeResidualMg} mg remains at ${bedStr} (~${predictedDelayMin} min delay). Switching to decaf or water after ${cutoffStr} keeps wind-down smooth.`;
  } else {
    cutoffAdviceZh = `今天摄入时机很稳，${bedStr} 睡前残留仅约 ${bedtimeResidualMg} mg，基本不会打扰今晚入睡。`;
    cutoffAdviceEn = `Well-paced caffeine today—only ~${bedtimeResidualMg} mg remains by ${bedStr}, keeping your bedtime calm.`;
  }

  return {
    todayTotalMg,
    bedtimeResidualMg,
    predictedDelayMin,
    cutoffAdviceZh,
    cutoffAdviceEn,
    adjustedEnergyCurve,
  };
}

export function computeNapPlan(
  snapshot: SleepStoreSnapshot,
  sleepDebtHours: number,
  now = new Date(),
): NapPlanSummary {
  const { dayOfWeek } = getShanghaiHourMinute(now);
  const delaWeekday = dayOfWeek === 0 ? 7 : dayOfWeek;
  const todayLessons = (snapshot.timetableLessons ?? [])
    .filter((l) => l.weekday === delaWeekday)
    .map((l) => {
      const startMin = parseHHmmMinutes(l.startTime);
      const endMin = parseHHmmMinutes(l.endTime);
      return { lesson: l, startMin, endMin };
    })
    .filter((x): x is { lesson: TimetableLesson; startMin: number; endMin: number } =>
      x.startMin !== null && x.endMin !== null && x.endMin > x.startMin,
    )
    .sort((a, b) => a.startMin - b.startMin);

  const WINDOW_MIN = 12 * 60 + 15; // 12:15
  const WINDOW_MAX = 16 * 60 + 15; // 16:15

  let freeGaps: Array<{ start: number; end: number }> = [{ start: WINDOW_MIN, end: WINDOW_MAX }];
  for (const item of todayLessons) {
    const busyStart = item.startMin - 15;
    const busyEnd = item.endMin + 10;
    const nextGaps: Array<{ start: number; end: number }> = [];
    for (const gap of freeGaps) {
      if (busyEnd <= gap.start || busyStart >= gap.end) {
        nextGaps.push(gap);
      } else {
        if (busyStart > gap.start) {
          nextGaps.push({ start: gap.start, end: busyStart });
        }
        if (busyEnd < gap.end) {
          nextGaps.push({ start: busyEnd, end: gap.end });
        }
      }
    }
    freeGaps = nextGaps;
  }

  const usableGaps = freeGaps.filter((g) => g.end - g.start >= 22);
  const latestSleepMin =
    snapshot.morningCheckins[0]?.totalSleepMin ??
    snapshot.sleepSessions[0]?.totalSleepMin ??
    420;
  const latestEnergy = snapshot.morningCheckins[0]?.morningEnergy ?? 3;

  if (usableGaps.length === 0) {
    return {
      recommendedType: "skip",
      windowStart: "12:30",
      windowEnd: "12:30",
      durationMin: 0,
      reasonZh: "今天 12:15–16:15 课程比较紧凑，先不挤午睡，今晚早点开启泊岸更稳妥。",
      reasonEn:
        "Your 12:15–16:15 schedule is packed today—skip squeezing in a nap and start wind-down a little earlier tonight.",
    };
  }

  // Prefer a gap that overlaps post-lunch 12:40+ with comfortable space, otherwise longest gap
  const preferredGap =
    usableGaps.find((g) => g.end - Math.max(g.start, 760) >= 26) ??
    [...usableGaps].sort((a, b) => b.end - b.start - (a.end - a.start))[0];

  const idealStart = preferredGap.end - Math.max(preferredGap.start, 760) >= 26
    ? Math.max(preferredGap.start, 760)
    : preferredGap.start;
  const availableMin = preferredGap.end - idealStart;

  const nextAfternoonClass = todayLessons.find((x) => x.startMin >= preferredGap.end);
  const nextClassZh = nextAfternoonClass
    ? `在 ${nextAfternoonClass.lesson.startTime}「${nextAfternoonClass.lesson.courseName}」前`
    : "在午后课间空档里";
  const nextClassEn = nextAfternoonClass
    ? `before your ${nextAfternoonClass.lesson.startTime} ${nextAfternoonClass.lesson.courseName}`
    : "during your open afternoon block";

  const isFinalsMode = Boolean(snapshot.profile.finalsMode);

  if (
    availableMin >= 95 &&
    idealStart <= 14 * 60 + 15 &&
    (latestSleepMin < 330 ||
      (sleepDebtHours >= 7 && latestSleepMin < 400) ||
      (isFinalsMode && (latestSleepMin < 360 || sleepDebtHours >= 5)))
  ) {
    const startStr = formatMinToHHmm(idealStart);
    const endStr = formatMinToHHmm(idealStart + 90);
    return {
      recommendedType: "full_90",
      windowStart: startStr,
      windowEnd: endStr,
      durationMin: 90,
      reasonZh: isFinalsMode
        ? `期末备考护航：通宵不会帮你记住，先${nextClassZh}补满 90 分钟完整周期（${startStr}–${endStr}），下午复习与明早提取效率更稳。`
        : `昨晚睡眠偏短且本周累计少睡 ${sleepDebtHours}h，刚好${nextClassZh}有完整空档，睡满 1 个 90 分钟完整周期醒来更清醒。`,
      reasonEn: isFinalsMode
        ? `Finals recall guard: all-nighters hurt retention—fit a full 90-min cycle (${startStr}–${endStr}) ${nextClassEn} so memory sticks cleanly.`
        : `After a short night and ${sleepDebtHours}h weekly sleep debt, this open window ${nextClassEn} fits a full 90-min cycle without grogginess.`,
    };
  }

  if (
    !isFinalsMode &&
    sleepDebtHours < 0.6 &&
    latestSleepMin >= 450 &&
    latestEnergy >= 4
  ) {
    const startStr = formatMinToHHmm(idealStart);
    return {
      recommendedType: "skip",
      windowStart: startStr,
      windowEnd: startStr,
      durationMin: 0,
      reasonZh: "近期睡眠储备充足，今天可不午睡（或仅闭目放松 10 分钟），把睡意完整留给今晚。",
      reasonEn:
        "Sleep reserves look steady today—skip a long nap (or rest your eyes for 10 min) so tonight's sleep drive stays strong.",
    };
  }

  if (
    availableMin >= 26 &&
    (isFinalsMode || sleepDebtHours >= 2 || latestSleepMin < 420 || latestEnergy <= 3)
  ) {
    const startStr = formatMinToHHmm(idealStart);
    const endStr = formatMinToHHmm(idealStart + 26);
    return {
      recommendedType: "nasa_26",
      windowStart: startStr,
      windowEnd: endStr,
      durationMin: 26,
      reasonZh: isFinalsMode
        ? `期末护航模式已开启：通宵不会帮你记住，${nextClassZh}先来 26 分钟闭眼小睡（${startStr}–${endStr}）帮大脑巩固记忆，今晚再守住完整周期。`
        : `结合今日课表，${nextClassZh}建议小睡 26 分钟（${startStr}–${endStr}），既能显著恢复下午专注力又不会睡沉头晕。`,
      reasonEn: isFinalsMode
        ? `Finals survival mode: skip pushing blindly—take a 26-min consolidation nap (${startStr}–${endStr}) ${nextClassEn}, then protect tonight's core sleep block.`
        : `Anchored to your timetable ${nextClassEn}, a 26-min nap (${startStr}–${endStr}) boosts afternoon focus while avoiding grogginess.`,
    };
  }

  const startStr = formatMinToHHmm(idealStart);
  const endStr = formatMinToHHmm(idealStart + 20);
  return {
    recommendedType: "power_20",
    windowStart: startStr,
    windowEnd: endStr,
    durationMin: 20,
    reasonZh: isFinalsMode
      ? `期末护航模式：通宵不会帮你记住，先${nextClassZh}小睡 20 分钟（${startStr}–${endStr}）清空脑雾，今晚保住连续完整睡眠周期。`
      : `${nextClassZh}适合安排 20 分钟快充小睡（${startStr}–${endStr}），轻度回血同时不耽误夜晚入睡。`,
    reasonEn: isFinalsMode
      ? `Finals mode: take a 20-min power nap (${startStr}–${endStr}) ${nextClassEn} to clear brain fog and protect tonight's full cycle.`
      : `A crisp 20-min power nap (${startStr}–${endStr}) ${nextClassEn} refreshes alertness without stealing tonight's sleep drive.`,
  };
}

export function computeFinalsAnchor(profile: UserProfile): FinalsAnchorSummary {
  const enabled = Boolean(profile.finalsMode);
  const anchorHours: 4.5 | 6.0 = profile.finalsAnchorHours === 4.5 ? 4.5 : 6.0;
  const wakeTargetHHmm = profile.wakeTimeTarget || "07:30";
  const wakeMin = parseHHmmMinutes(wakeTargetHHmm) ?? 7 * 60 + 30;
  const latestLightsOutHHmm = formatMinToHHmm(wakeMin - Math.round(anchorHours * 60));

  return {
    enabled,
    anchorHours,
    latestLightsOutHHmm,
    wakeTargetHHmm,
    noteZh: enabled
      ? `期末护航已启用：通宵不会帮你记住，最晚 ${latestLightsOutHHmm} 停笔关灯保住 ${anchorHours} 小时连续完整睡眠周期，明早考场提取速度更稳。`
      : `赶考或紧急阶段可随时开启期末护航，按 ${wakeTargetHHmm} 起床倒推最晚 ${latestLightsOutHHmm} 保住 ${anchorHours} 小时底线周期。`,
    noteEn: enabled
      ? `Finals shield active: all-nighters hurt recall—lights out by ${latestLightsOutHHmm} protects ${anchorHours}h of continuous sleep before ${wakeTargetHHmm}.`
      : `During exam week, turn on Finals Shield to guard a ${anchorHours}h core sleep block (lights out by ${latestLightsOutHHmm} for ${wakeTargetHHmm} wake).`,
  };
}

export function computeZeitgeberStatus(
  snapshot: SleepStoreSnapshot,
  now = new Date(),
): ZeitgeberStatus {
  const todayStr = getShanghaiDateStr(now);
  const allDaylightDates = new Set<string>(snapshot.morningDaylightDates ?? []);
  for (const c of snapshot.morningCheckins) {
    if (c.tags?.includes("morning_daylight")) allDaylightDates.add(c.sleepDate);
  }
  for (const s of snapshot.eveningShutdowns) {
    if (s.tags?.includes("morning_daylight")) allDaylightDates.add(s.sleepDate);
  }

  const morningDaylightDoneToday = allDaylightDates.has(todayStr);

  let morningDaylightStreak = 0;
  const startOffset = morningDaylightDoneToday ? 0 : -1;
  for (let offset = startOffset; offset >= -30; offset--) {
    const dStr = getShanghaiDateStr(new Date(now.getTime() + offset * 24 * 3600 * 1000));
    if (allDaylightDates.has(dStr)) {
      morningDaylightStreak++;
    } else {
      break;
    }
  }

  const bedH = parseHHmmHours(snapshot.profile.targetBedtime, 23.5);
  const dimCueMin = Math.round((((bedH - 2.5) % 24) + 24) % 24 * 60);
  const melEndMin = Math.round((((bedH % 24) + 24) % 24) * 60);
  const dimLightCueHHmm = formatMinToHHmm(dimCueMin);

  const { hour, minute } = getShanghaiHourMinute(now);
  const curMin = hour * 60 + minute;
  const dimLightWindowActive =
    dimCueMin <= melEndMin
      ? curMin >= dimCueMin && curMin <= melEndMin
      : curMin >= dimCueMin || curMin <= melEndMin;

  const cueTextZh = dimLightWindowActive
    ? `现在已过 ${dimLightCueHHmm} 晚间调暗窗：把屏幕亮度调低并切到暖色，配合白天晒过的自然光，睡意会更稳。`
    : morningDaylightDoneToday
      ? `今天已完成晨间 10 分钟采光，今晚 ${dimLightCueHHmm} 起记得调暗屏幕光。`
      : `上午抽 10 分钟去室外晒晒自然光，今晚 ${dimLightCueHHmm} 起再把房间灯光和屏幕调暗，褪黑素分泌会更准时。`;

  const cueTextEn = dimLightWindowActive
    ? `Evening dim-light window (since ${dimLightCueHHmm}): lower screen brightness and switch to warm lighting so natural sleepiness rises.`
    : morningDaylightDoneToday
      ? `Today's 10-min morning daylight is logged—remember to dim screens around ${dimLightCueHHmm} tonight.`
      : `Catch 10 minutes of outdoor morning daylight, then dim screens after ${dimLightCueHHmm} so bedtime sleepiness arrives smoothly.`;

  return {
    morningDaylightDoneToday,
    morningDaylightStreak,
    dimLightCueHHmm,
    dimLightWindowActive,
    cueTextZh,
    cueTextEn,
  };
}

export function computeSleepCycleOptions(now = new Date()): SleepCycleOption[] {
  const sleepOnsetMs = now.getTime() + 14 * 60 * 1000; // 14 min average fall-asleep latency
  const specs: Array<{
    cycles: 3 | 4 | 5 | 6;
    tagZh: string;
    tagEn: string;
  }> = [
    { cycles: 3, tagZh: "急救 3 周期 · 4.5h", tagEn: "Rescue 3 cycles · 4.5h" },
    { cycles: 4, tagZh: "稳妥 4 周期 · 6.0h", tagEn: "Steady 4 cycles · 6.0h" },
    { cycles: 5, tagZh: "完整 5 周期 · 7.5h", tagEn: "Full 5 cycles · 7.5h" },
    { cycles: 6, tagZh: "深休 6 周期 · 9.0h", tagEn: "Deep 6 cycles · 9.0h" },
  ];

  return specs.map((spec) => {
    const wakeDate = new Date(sleepOnsetMs + spec.cycles * 90 * 60 * 1000);
    const { hour, minute } = getShanghaiHourMinute(wakeDate);
    return {
      cycles: spec.cycles,
      sleepHours: Math.round(((spec.cycles * 90) / 60) * 10) / 10,
      wakeHHmm: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      tagZh: spec.tagZh,
      tagEn: spec.tagEn,
    };
  });
}

function formatHourRange(startHourFloat: number, endHourFloat: number): string {
  const fmt = (val: number) => {
    const wrapped = ((val % 24) + 24) % 24;
    const h = Math.floor(wrapped);
    const m = Math.round((wrapped - h) * 60);
    const adjH = m === 60 ? (h + 1) % 24 : h;
    const adjM = m === 60 ? 0 : m;
    return `${String(adjH).padStart(2, "0")}:${String(adjM).padStart(2, "0")}`;
  };
  return `${fmt(startHourFloat)}–${fmt(endHourFloat)}`;
}

function computeTargetSleepHours(targetBedtime: string, wakeTimeTarget: string): number {
  const bed = parseHHmmHours(targetBedtime, 23.5);
  const wake = parseHHmmHours(wakeTimeTarget, 7.5);
  const diff = ((wake - bed) % 24 + 24) % 24;
  return Math.round(Math.max(6.5, Math.min(9.5, diff)) * 10) / 10;
}

const WEEKDAY_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"] as const;
const WEEKDAY_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const CAUSE_LABELS_ZH: Record<RootCauseTag, string> = {
  rbp: "想留点自己的时间",
  ddl: "DDL 还没收尾",
  phone: "睡前刷手机",
};

const CAUSE_LABELS_EN: Record<RootCauseTag, string> = {
  rbp: "Reclaiming personal time",
  ddl: "Unfinished deadline",
  phone: "Bedtime scrolling",
};

function resolveCauseTip(dominant: RootCauseTag | null, locale: Locale): string {
  if (dominant === "rbp") {
    return tChoice(
      locale,
      "最近主要是想保留属于自己的清醒时间——试着在睡前专门圈出 15 分钟无愧放空，不必用熬夜来补偿白天。",
      "Most late nights came from wanting quiet personal time—claim 15 guilt-free minutes before bed so you don't have to borrow hours from sleep.",
    );
  }
  if (dominant === "ddl") {
    return tChoice(
      locale,
      "最近主要被未完成的 DDL 牵绊——睡前花 1 分钟写下明早接手的第一步并封存，能让大脑更早下班。",
      "Unfinished deadlines kept your mind alert—spending 60 seconds writing tomorrow's concrete first step helps your brain clock out.",
    );
  }
  if (dominant === "phone") {
    return tChoice(
      locale,
      "最近主要在睡前被信息流拖住——试着睡前把手机放到伸手够不到的桌面充电，只留轻柔声音伴随。",
      "Bedtime feeds kept your thumb scrolling—try charging your phone across the desk and switching to gentle audio.",
    );
  }
  return tChoice(
    locale,
    "多记录几天睡前感受后，这里会帮你温柔看清最常影响入睡的原因。",
    "After a few check-ins, this space gently highlights what most often delays your sleep.",
  );
}

export function resolveZoneForHour(
  hour: number,
  wakeH: number,
  bedH: number,
  shift: number,
): EnergyZone {
  const rel = ((hour - wakeH) % 24 + 24) % 24;
  const distToBed = ((bedH - hour) % 24 + 24) % 24;

  if (distToBed <= 1.2 || distToBed >= 23.2) return "melatonin";
  if (distToBed > 1.2 && distToBed <= 3.2) return "wind_down";
  if (rel >= 0 && rel < 1.5) return "wake_ramp";
  if (rel >= 1.5 && rel < 5.0 + shift * 0.4) return "morning_peak";
  if (rel >= 5.0 + shift * 0.4 && rel < 7.8 + shift * 0.5) return "afternoon_dip";
  if (rel >= 7.8 + shift * 0.5 && distToBed > 3.2) return "second_wind";
  return "deep_sleep";
}

function buildEnergyCurveAndWindows(
  snapshot: SleepStoreSnapshot,
  sleepDebtHours: number,
  now: Date,
  locale: Locale,
  todayNapLogged: NapLogEntry | null = null,
): { energyCurve: EnergyCurvePoint[]; energyWindows: EnergyWindowsSummary } {
  const wakeH = parseHHmmHours(snapshot.profile.wakeTimeTarget, 7.5);
  const bedH = parseHHmmHours(snapshot.profile.targetBedtime, 23.5);
  const shift =
    typeof snapshot.profile.chronotypeShiftMin === "number"
      ? snapshot.profile.chronotypeShiftMin / 60
      : snapshot.profile.chronotype === "early"
        ? -0.75
        : snapshot.profile.chronotype === "evening"
          ? 0.75
          : 0;
  const effectiveWakeH = wakeH + shift * 0.35;
  const effectiveBedH = bedH + shift * 0.5;

  const latestSleepHours = snapshot.morningCheckins[0]
    ? snapshot.morningCheckins[0].totalSleepMin / 60
    : computeTargetSleepHours(snapshot.profile.targetBedtime, snapshot.profile.wakeTimeTarget);
  const targetH = computeTargetSleepHours(
    snapshot.profile.targetBedtime,
    snapshot.profile.wakeTimeTarget,
  );
  const sleepPenalty = Math.min(14, Math.max(0, (targetH - latestSleepHours) * 5 + sleepDebtHours * 0.9));

  const energyCurve: EnergyCurvePoint[] = [];
  for (let h = 0; h < 24; h++) {
    const zone = resolveZoneForHour(h, effectiveWakeH, effectiveBedH, shift);
    const rel = ((h - effectiveWakeH) % 24 + 24) % 24;
    let raw = 18;

    if (zone === "deep_sleep") {
      raw = 12 + Math.round(4 * Math.sin((rel / 24) * Math.PI * 2));
    } else if (zone === "wake_ramp") {
      raw = 42 + Math.round(rel * 18);
    } else if (zone === "morning_peak") {
      const peakCenter = effectiveWakeH + 3.2 + shift * 0.4;
      const d = Math.abs(h - peakCenter);
      raw = Math.round(88 - d * 4 - sleepPenalty * 0.65);
    } else if (zone === "afternoon_dip") {
      const dipCenter = effectiveWakeH + 6.5 + shift * 0.4;
      const d = Math.abs(h - dipCenter);
      raw = Math.round(52 + d * 4 - sleepPenalty * 0.9);
    } else if (zone === "second_wind") {
      const windCenter = effectiveWakeH + 10.2 + shift * 0.5;
      const d = Math.abs(h - windCenter);
      raw = Math.round(78 - d * 4 - sleepPenalty * 0.55);
    } else if (zone === "wind_down") {
      const dist = ((effectiveBedH - h) % 24 + 24) % 24;
      raw = Math.round(34 + dist * 7 - sleepPenalty * 0.3);
    } else if (zone === "melatonin") {
      raw = 22;
    }

    let finalEnergy = Math.max(10, Math.min(96, raw));
    if (todayNapLogged && h >= 14 && h <= 17) {
      const idx = h - 14;
      const boostProfile =
        todayNapLogged.durationMin === 90
          ? [13, 14, 12, 10]
          : todayNapLogged.coffeeNapUsed
            ? [12, 13, 11, 9]
            : todayNapLogged.durationMin === 26
              ? [11, 11, 10, 8]
              : [9, 10, 9, 8];
      finalEnergy = Math.min(100, finalEnergy + (boostProfile[idx] ?? 10));
    }

    energyCurve.push({
      hour: h,
      label: `${String(h).padStart(2, "0")}:00`,
      energy: finalEnergy,
      zone,
    });
  }

  const morningStart = effectiveWakeH + 1.5;
  const morningEnd = effectiveWakeH + 4.5 + shift * 0.4;
  const dipStart = morningEnd + 0.5;
  const dipEnd = dipStart + 1.8;
  const secondStart = dipEnd + 1.0;
  const secondEnd = Math.min(effectiveBedH - 2.5, secondStart + 3.0);
  const melStart = effectiveBedH - 1.0;
  const melEnd = effectiveBedH;

  const currentHour = getShanghaiHourMinute(now).hour;
  const currentPoint = energyCurve[currentHour] ?? energyCurve[21];

  const zoneTextMap: Record<EnergyZone, { label: string; advice: string }> =
    locale === "en"
      ? {
          deep_sleep: {
            label: "Overnight Deep Restoration",
            advice: "Your body is in its natural repair window—putting screens down and resting is enough.",
          },
          wake_ramp: {
            label: "Morning Wake-Up Ramp",
            advice: "Your mind is still warming up—hydrate, catch daylight, and start with a light routine.",
          },
          morning_peak: {
            label: "Morning Focus Peak",
            advice: "Prefrontal energy is sharpest right now—great for tackling your toughest lab or derivation.",
          },
          afternoon_dip: {
            label: "Afternoon Natural Dip",
            advice: "A natural circadian dip—a 15–20 minute eyes-closed nap beats forcing through fatigue.",
          },
          second_wind: {
            label: "Evening Second Wind",
            advice: "Energy rebounds smoothly—ideal for reviewing notes, group work, or a campus walk.",
          },
          wind_down: {
            label: "Evening Wind-Down",
            advice: "Time to gently decelerate—park unfinished deadlines for tomorrow morning and seal tonight.",
          },
          melatonin: {
            label: "Melatonin Sleep Window",
            advice: "Melatonin is rising naturally—stepping off screens now makes drifting asleep effortless.",
          },
        }
      : {
          deep_sleep: {
            label: "夜间深修复时段",
            advice: "现在已经是身体修复时段了，放下屏幕闭上眼就是最好的恢复。",
          },
          wake_ramp: {
            label: "晨间唤醒爬坡",
            advice: "刚醒来脑子还在热身，先喝口水晒点光，把最轻松的收尾先做掉。",
          },
          morning_peak: {
            label: "上午黄金聚焦窗",
            advice: "此刻前额叶精力最稳，适合啃掉今天最难的实验报告或代码推导。",
          },
          afternoon_dip: {
            label: "午后自然低谷",
            advice: "人体昼夜节律此刻自然走低，留 15–20 分钟闭眼小睡比硬扛更划算。",
          },
          second_wind: {
            label: "傍晚二次回升",
            advice: "精力重新回暖，适合整理笔记、讨论协作或去操场轻度活动。",
          },
          wind_down: {
            label: "晚间减速缓冲窗",
            advice: "建议开始给大脑减速，把没做完的 DDL 写好明早第一步就封存。",
          },
          melatonin: {
            label: "褪黑素入睡窗口",
            advice: "褪黑素正在自然上升，现在放下手机进入泊岸流程最容易轻松睡着。",
          },
        };

  return {
    energyCurve,
    energyWindows: {
      morningPeak: formatHourRange(morningStart, morningEnd),
      afternoonDip: formatHourRange(dipStart, dipEnd),
      secondWind: formatHourRange(secondStart, secondEnd),
      melatoninWindow: formatHourRange(melStart, melEnd),
      currentZoneLabel: zoneTextMap[currentPoint.zone].label,
      currentAdvice: zoneTextMap[currentPoint.zone].advice,
    },
  };
}

/**
 * Compute rich 7-day personal sleep & energy analytics for TodayView & InsightsView.
 */
export function computeInsightsAnalytics(
  snapshot: SleepStoreSnapshot,
  now = new Date(),
  locale: Locale = snapshot.profile.locale === "en" ? "en" : "zh",
): InsightsAnalytics {
  const targetHours = computeTargetSleepHours(
    snapshot.profile.targetBedtime,
    snapshot.profile.wakeTimeTarget,
  );

  // Recent up to 7 checkins in chronological order (oldest -> newest)
  const recentCheckins = [...snapshot.morningCheckins]
    .sort((a, b) => a.sleepDate.localeCompare(b.sleepDate))
    .slice(-7);

  const weekdayList = locale === "en" ? WEEKDAY_EN : WEEKDAY_ZH;
  const dailySeries: DailyInsightPoint[] = recentCheckins.map((c) => {
    const morningDate = new Date(`${c.sleepDate}T08:00:00+08:00`);
    const { dayOfWeek } = getShanghaiHourMinute(morningDate);
    const has8amNextDay = snapshot.profile.morning8amDays.includes(dayOfWeek);
    return {
      date: c.sleepDate,
      weekdayLabel: weekdayList[dayOfWeek] ?? (locale === "en" ? "Day" : "周"),
      sleepHours: Math.round((c.totalSleepMin / 60) * 10) / 10,
      targetHours,
      delayGapMin: c.bedtimeDelayGapMin,
      sqsScore: c.sqsScore,
      morningEnergy: c.morningEnergy,
      has8amNextDay,
      causeTag: c.causeTag ?? null,
    };
  });

  const todayNapLogged = getTodayLatestNap(snapshot, now);

  // 7-day non-punitive cumulative sleep debt, trimmed proportionally if a recovery nap completed today
  const rawDebt = dailySeries.reduce(
    (sum, d) => sum + Math.max(0, d.targetHours - d.sleepHours),
    0,
  );
  const napCreditHours = todayNapLogged ? (todayNapLogged.durationMin / 60) * 0.75 : 0;
  const sleepDebtHours = Math.max(0, Math.round((rawDebt - napCreditHours) * 10) / 10);
  const debtRecoveryTip =
    dailySeries.length === 0
      ? tChoice(
          locale,
          "完成第一次晨间记录后，这里会计算你近 7 天的温和睡眠余量。",
          "After your first morning check-in, your 7-day gentle sleep balance appears here.",
        )
      : sleepDebtHours <= 0.5
        ? tChoice(
            locale,
            "近 7 天睡眠几乎没有欠账，继续按自己舒服的节奏停泊就很棒。",
            "Almost zero sleep debt over the past 7 days—keep honoring your gentle wind-down rhythm.",
          )
        : sleepDebtHours <= 3.5
          ? tChoice(
              locale,
              `近 7 天累计少睡约 ${sleepDebtHours} 小时，今晚提前 20 分钟开始减速就能温和补回。`,
              `About ${sleepDebtHours}h cumulative sleep debt over 7 days—starting wind-down 20 min earlier tonight recovers it smoothly.`,
            )
          : tChoice(
              locale,
              `近 7 天累积了约 ${sleepDebtHours} 小时睡眠债，这几天白天别硬撑，找午后空档小睡 20 分钟最解乏。`,
              `About ${sleepDebtHours}h sleep debt built up over 7 days—skip pushing too hard and take a 20-min afternoon power nap.`,
            );

  const { energyCurve, energyWindows } = buildEnergyCurveAndWindows(
    snapshot,
    sleepDebtHours,
    now,
    locale,
    todayNapLogged,
  );

  // Cause attribution across recent checkins (falling back to shutdowns only on unlogged dates)
  const loggedDates = new Set(recentCheckins.map((c) => c.sleepDate));
  const causeCounts: Record<RootCauseTag, number> = { rbp: 0, ddl: 0, phone: 0 };
  for (const c of recentCheckins) {
    if (c.causeTag) causeCounts[c.causeTag]++;
  }
  for (const s of snapshot.eveningShutdowns) {
    if (!loggedDates.has(s.sleepDate) && s.causeTag) {
      causeCounts[s.causeTag]++;
    }
  }
  const causeTotal = causeCounts.rbp + causeCounts.ddl + causeCounts.phone;
  const causeKeys: RootCauseTag[] = ["rbp", "ddl", "phone"];
  const dominant: RootCauseTag | null =
    causeTotal === 0
      ? null
      : causeKeys.reduce((best, k) => (causeCounts[k] > causeCounts[best] ? k : best), "rbp");
  const causeLabels = locale === "en" ? CAUSE_LABELS_EN : CAUSE_LABELS_ZH;

  const causeAttribution: CauseAttributionSummary = {
    total: causeTotal,
    dominant,
    items: causeKeys.map((key) => ({
      key,
      label: causeLabels[key],
      count: causeCounts[key],
      pct: causeTotal > 0 ? Math.round((causeCounts[key] / causeTotal) * 100) : 0,
    })),
    actionableTip: resolveCauseTip(dominant, locale),
  };

  // Early 8 AM vs normal nights comparison
  const earlyRows = dailySeries.filter((d) => d.has8amNextDay);
  const normalRows = dailySeries.filter((d) => !d.has8amNextDay);
  const earlyAvgSleepHours = avg(earlyRows.map((d) => d.sleepHours));
  const earlyAvgDelayMin = avg(earlyRows.map((d) => d.delayGapMin));
  const normalAvgSleepHours = avg(normalRows.map((d) => d.sleepHours));
  const normalAvgDelayMin = avg(normalRows.map((d) => d.delayGapMin));

  let earlyTip = tChoice(
    locale,
    "同步课表或勾选早八星期后，这里会自动对比早八前夜与普通夜的睡前差异。",
    "Sync your timetable or select 8 AM class days to compare early-morning nights vs relaxed nights.",
  );
  if (earlyRows.length > 0 && normalRows.length > 0 && earlyAvgSleepHours !== null && normalAvgSleepHours !== null) {
    const gap = Math.round((normalAvgSleepHours - earlyAvgSleepHours) * 10) / 10;
    earlyTip =
      gap > 0.2
        ? tChoice(
            locale,
            `早八前夜平均少睡 ${gap} 小时——建议周日、周三、周四晚间比平时早 25 分钟开启停泊，留足清晨通勤缓冲。`,
            `You average ${gap}h less sleep before 8 AM classes—try starting wind-down 25 min earlier on those evenings.`,
          )
        : tChoice(
            locale,
            "早八前夜与非早八夜的睡眠时长很接近，说明你的作息节律守得非常稳！",
            "Your sleep stays remarkably steady even before 8 AM classes—great circadian anchor!",
          );
  } else if (earlyRows.length > 0) {
    earlyTip = tChoice(
      locale,
      `已记录 ${earlyRows.length} 个早八前夜，平均睡眠 ${earlyAvgSleepHours ?? "-"} 小时。`,
      `Logged ${earlyRows.length} pre-8 AM nights averaging ${earlyAvgSleepHours ?? "-"}h of sleep.`,
    );
  }

  const earlyClassComparison: EarlyClassComparisonSummary = {
    earlyNightsCount: earlyRows.length,
    earlyAvgSleepHours,
    earlyAvgDelayMin,
    normalNightsCount: normalRows.length,
    normalAvgSleepHours,
    normalAvgDelayMin,
    summaryTip: earlyTip,
  };

  // Wearable insights
  const sortedSessions = [...snapshot.sleepSessions].sort((a, b) =>
    b.sleepDate.localeCompare(a.sleepDate),
  );
  const latestSession = sortedSessions[0] ?? null;
  const prevSession = sortedSessions[1] ?? null;

  let wearableInsights: WearableInsightsSummary;
  if (!latestSession) {
    wearableInsights = {
      hasWearableData: false,
      latestDate: null,
      tier: null,
      totalSleepMin: null,
      deepPct: null,
      corePct: null,
      remPct: null,
      awakePct: null,
      hrvSdnnMs: null,
      restingHrBpm: null,
      hrvTrendDeltaMs: null,
      interpretation: tChoice(
        locale,
        "暂未收到手表同步记录；不用戴表也能正常使用夜泊，有 iPhone 的同学可随时在「连接」里开启清晨自动同步。",
        "No watch sync yet—Night Harbor works great without a wearable, and iPhone users can connect Apple Health anytime in Connect.",
      ),
    };
  } else {
    const { coreMin, deepMin, remMin, awakeMin } = latestSession.stages;
    const denom = Math.max(1, latestSession.totalSleepMin + (awakeMin ?? 0));
    const hasStages = deepMin !== null && coreMin !== null && remMin !== null;
    const deepPct = hasStages ? Math.round((deepMin / denom) * 100) : null;
    const corePct = hasStages ? Math.round((coreMin / denom) * 100) : null;
    const remPct = hasStages ? Math.round((remMin / denom) * 100) : null;
    const awakePct = awakeMin !== null ? Math.round((awakeMin / denom) * 100) : null;

    const hrvTrendDeltaMs =
      latestSession.hrvSdnnMs !== null && prevSession?.hrvSdnnMs != null
        ? Math.round((latestSession.hrvSdnnMs - prevSession.hrvSdnnMs) * 10) / 10
        : null;

    let interpretation =
      locale === "en"
        ? `Watch recorded ${(latestSession.totalSleepMin / 60).toFixed(1)}h of sleep`
        : `昨晚手表记录有效睡眠 ${(latestSession.totalSleepMin / 60).toFixed(1)} 小时`;
    if (deepPct !== null && remPct !== null) {
      interpretation +=
        locale === "en"
          ? ` (${deepPct}% Deep, ${remPct}% REM)`
          : `（深睡占比 ${deepPct}%，快速眼动 ${remPct}%）`;
    }
    if (latestSession.hrvSdnnMs !== null) {
      interpretation +=
        hrvTrendDeltaMs !== null && hrvTrendDeltaMs >= 2
          ? locale === "en"
            ? `; overnight HRV ${latestSession.hrvSdnnMs} ms (+${hrvTrendDeltaMs} ms vs prior night), showing solid nervous-system recovery.`
            : `；夜间心率变异性 ${latestSession.hrvSdnnMs} ms（较前夜回升 +${hrvTrendDeltaMs} ms），自主神经修复不错。`
          : locale === "en"
            ? `; overnight HRV ${latestSession.hrvSdnnMs} ms—keep pacing your daytime energy gently.`
            : `；夜间心率变异性 ${latestSession.hrvSdnnMs} ms，白天按自己的节奏稳步推进即可。`;
    } else {
      interpretation +=
        locale === "en"
          ? "; total sleep duration synced and ready to calibrate your daytime curve."
          : "，当前设备同步了总睡眠时长，已经足够用于校准你的白天精力节律。";
    }

    wearableInsights = {
      hasWearableData: true,
      latestDate: latestSession.sleepDate,
      tier: latestSession.tier,
      totalSleepMin: latestSession.totalSleepMin,
      deepPct,
      corePct,
      remPct,
      awakePct,
      hrvSdnnMs: latestSession.hrvSdnnMs,
      restingHrBpm: latestSession.restingHrBpm,
      hrvTrendDeltaMs,
      interpretation,
    };
  }

  const todayCaffeineLogs = getTodayCaffeineLogs(snapshot, now);
  const caffeineImpact = computeCaffeineImpact(
    energyCurve,
    todayCaffeineLogs,
    snapshot.profile.targetBedtime,
  );
  const napPlan = computeNapPlan(snapshot, sleepDebtHours, now);
  const cycleOptions = computeSleepCycleOptions(now);
  const symptomRadar = computeSymptomRadar(snapshot, sleepDebtHours, wearableInsights);
  const socialJetlag = computeSocialJetlag(snapshot);
  const experimentEvaluation = evaluateActiveExperiment(snapshot, locale);
  const tagDiscoveries = computeTagDiscoveries(snapshot);
  const finalsAnchor = computeFinalsAnchor(snapshot.profile);
  const zeitgeber = computeZeitgeberStatus(snapshot, now);
  const circadianLifestyleWindows = computeCircadianLifestyleWindows(snapshot.profile);
  const { fourteenDayHeatmap, sleepBanking } = computeFourteenDayRiskHeatmap(
    snapshot,
    now,
    sleepDebtHours,
  );
  const progressDelta7d = computeProgressDelta(snapshot, 7, now);
  const progressDelta14d = computeProgressDelta(snapshot, 14, now);

  const insightsBase: Omit<
    InsightsAnalytics,
    | "weeklyStory"
    | "finalsAnchor"
    | "zeitgeber"
    | "circadianLifestyleWindows"
    | "fourteenDayHeatmap"
    | "sleepBanking"
    | "progressDelta7d"
    | "progressDelta14d"
    | "todayNapLogged"
  > = {
    energyCurve,
    energyWindows,
    sleepDebtHours,
    debtRecoveryTip,
    dailySeries,
    causeAttribution,
    earlyClassComparison,
    wearableInsights,
    caffeineImpact,
    napPlan,
    cycleOptions,
    symptomRadar,
    socialJetlag,
    experimentEvaluation,
    tagDiscoveries,
  };

  return {
    ...insightsBase,
    finalsAnchor,
    zeitgeber,
    circadianLifestyleWindows,
    fourteenDayHeatmap,
    sleepBanking,
    progressDelta7d,
    progressDelta14d,
    todayNapLogged,
    weeklyStory: computeWeeklyStory(snapshot, insightsBase),
  };
}

function calcArrayMean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function calcArrayStdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = calcArrayMean(values);
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function calcArrayRms(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.sqrt(values.reduce((sum, v) => sum + v * v, 0) / values.length);
}

/**
 * Baseline-vs-Now progress delta lens over a 7-day or 14-day rolling window.
 * Splits logged nights into early half vs. recent half with compassionate framing.
 */
export function computeProgressDelta(
  snapshot: SleepStoreSnapshot,
  windowDays: 7 | 14,
  now = new Date(),
): ProgressDeltaSummary {
  const todayNoonMs = Date.parse(`${getShanghaiDateStr(now)}T12:00:00+08:00`);
  const cutoffStr = getShanghaiDateStr(
    new Date(todayNoonMs - (windowDays - 1) * 24 * 3600 * 1000),
  );

  const windowLogs = [...snapshot.morningCheckins]
    .filter((c) => c.sleepDate >= cutoffStr)
    .sort((a, b) => a.sleepDate.localeCompare(b.sleepDate))
    .slice(-windowDays);

  const loggedNights = windowLogs.length;

  if (loggedNights < 4) {
    const remaining = 4 - loggedNights;
    return {
      windowDays,
      hasEnoughData: false,
      loggedNights,
      earlyPeriodAvgDelayMin: null,
      recentPeriodAvgDelayMin: null,
      delayImprovementMin: null,
      sleepHoursDeltaPerNight: null,
      consistencyGainPct: null,
      headlineZh:
        loggedNights === 0
          ? "开始晨间轻记录后，这里会对比你的入睡变化"
          : `近 ${windowDays} 天已记 ${loggedNights} 晚，再记 ${remaining} 晚解锁对比`,
      headlineEn:
        loggedNights === 0
          ? "Log a few mornings to compare your early vs. recent rhythm"
          : `${loggedNights} night${loggedNights > 1 ? "s" : ""} logged in ${windowDays}d—${remaining} more to unlock comparison`,
      subtextZh: "再记几天就会生成对比；漏记一晚也没关系，夜泊不设连续打卡压力。",
      subtextEn: "A few more check-ins will generate your comparison—missing a night never resets progress.",
    };
  }

  const splitIdx = Math.floor(loggedNights / 2);
  const early = windowLogs.slice(0, splitIdx);
  const recent = windowLogs.slice(splitIdx);

  const earlyDelays = early.map((c) => c.bedtimeDelayGapMin);
  const recentDelays = recent.map((c) => c.bedtimeDelayGapMin);
  const earlyAvgDelay = calcArrayMean(earlyDelays);
  const recentAvgDelay = calcArrayMean(recentDelays);

  const earlyPeriodAvgDelayMin = Math.round(earlyAvgDelay);
  const recentPeriodAvgDelayMin = Math.round(recentAvgDelay);
  const delayImprovementMin = Math.round(earlyAvgDelay - recentAvgDelay);

  const earlyAvgHours = calcArrayMean(early.map((c) => c.totalSleepMin / 60));
  const recentAvgHours = calcArrayMean(recent.map((c) => c.totalSleepMin / 60));
  const sleepHoursDeltaPerNight = Math.round((recentAvgHours - earlyAvgHours) * 10) / 10;

  const earlySd = calcArrayStdDev(earlyDelays);
  const recentSd = calcArrayStdDev(recentDelays);
  const earlyRms = calcArrayRms(earlyDelays);
  const recentRms = calcArrayRms(recentDelays);

  let rawConsistencyPct = 0;
  if (earlySd > recentSd && earlySd >= 4) {
    rawConsistencyPct = ((earlySd - recentSd) / earlySd) * 100;
  } else if (delayImprovementMin > 0 && earlyRms > recentRms && earlyRms >= 5) {
    rawConsistencyPct = ((earlyRms - recentRms) / earlyRms) * 100;
  }
  const consistencyGainPct = Math.max(0, Math.min(60, Math.round(rawConsistencyPct)));

  let headlineZh: string;
  let headlineEn: string;
  let subtextZh: string;
  let subtextEn: string;

  if (delayImprovementMin > 0) {
    headlineZh = `近 ${windowDays} 天后半段比前半段早睡了 ${delayImprovementMin} 分钟`;
    headlineEn = `Sleeping ${delayImprovementMin} min earlier over the second half of this ${windowDays}d lens`;
    if (sleepHoursDeltaPerNight > 0) {
      subtextZh = `平均每晚多睡 +${sleepHoursDeltaPerNight} 小时，规律度提升 +${consistencyGainPct}%。`;
      subtextEn = `Averaging +${sleepHoursDeltaPerNight}h more sleep per night with +${consistencyGainPct}% steadier timing.`;
    } else {
      subtextZh = `入睡时间更贴近目标，节律规律度提升 +${consistencyGainPct}%。`;
      subtextEn = `Lights-out is landing closer to target with +${consistencyGainPct}% steadier rhythm.`;
    }
  } else if (delayImprovementMin === 0) {
    headlineZh = `近 ${windowDays} 天入睡节奏保持平稳`;
    headlineEn = `Bedtime rhythm stayed steady across this ${windowDays}d window`;
    subtextZh =
      sleepHoursDeltaPerNight > 0
        ? `平均每晚多睡 +${sleepHoursDeltaPerNight} 小时，规律度保持平稳。`
        : "作息节奏保持在舒服的波动区间，继续按睡前 3 步轻放空就好。";
    subtextEn =
      sleepHoursDeltaPerNight > 0
        ? `Averaging +${sleepHoursDeltaPerNight}h more sleep per night on a steady anchor.`
        : "Your rhythm stayed steady—keep leaning on your gentle 3-step wind-down.";
  } else {
    headlineZh = "最近处于赶工高压周，规律度仍在可控范围，先稳住今晚核心睡眠";
    headlineEn = "Heavy deadline stretch lately—your rhythm stays manageable; protect tonight's core sleep first";
    const recentLag = Math.max(0, recentPeriodAvgDelayMin);
    subtextZh = `近半段平均比目标晚 ${recentLag} 分钟，今晚先停靠 1 件明日首要事，早点歇一歇。`;
    subtextEn = `Recent nights averaged ${recentLag}m past target—park 1 top priority for tomorrow and rest cleanly tonight.`;
  }

  return {
    windowDays,
    hasEnoughData: true,
    loggedNights,
    earlyPeriodAvgDelayMin,
    recentPeriodAvgDelayMin,
    delayImprovementMin,
    sleepHoursDeltaPerNight,
    consistencyGainPct,
    headlineZh,
    headlineEn,
    subtextZh,
    subtextEn,
  };
}

export function computeCircadianLifestyleWindows(
  profile: UserProfile,
): CircadianLifestyleWindows {
  const shiftMin =
    typeof profile.chronotypeShiftMin === "number"
      ? profile.chronotypeShiftMin
      : profile.chronotype === "early"
        ? -45
        : profile.chronotype === "evening"
          ? 45
          : 0;
  const { labelZh, labelEn } = getChronotypeLabels(profile.chronotype);

  const bedMin = (parseHHmmMinutes(profile.targetBedtime) ?? 23 * 60 + 30) + Math.round(shiftMin * 0.35);
  const lateWorkoutCutoff = formatMinToHHmm(bedMin - 150);
  const heavyMealCutoff = formatMinToHHmm(bedMin - 180);

  let bestWorkoutWindow: string;
  if (profile.chronotype === "early" || shiftMin <= -25) {
    bestWorkoutWindow = "08:30–10:30";
  } else if (profile.chronotype === "evening" || shiftMin >= 25) {
    bestWorkoutWindow = "16:30–19:00";
  } else {
    bestWorkoutWindow = "15:30–17:30";
  }

  return {
    chronotypeLabelZh: labelZh,
    chronotypeLabelEn: labelEn,
    shiftMin,
    bestWorkoutWindow,
    lateWorkoutCutoff,
    heavyMealCutoff,
    workoutTipZh: `你的${labelZh}节律最适合在 ${bestWorkoutWindow} 运动；高强度训练尽量在 ${lateWorkoutCutoff} 前结束，让体温平稳回落。`,
    workoutTipEn: `Your ${labelEn} rhythm favors workouts during ${bestWorkoutWindow}; finish intense exercise by ${lateWorkoutCutoff} so core temperature cools before bed.`,
    mealTipZh: `丰盛正餐或重口味夜宵建议在 ${heavyMealCutoff} 前吃完，睡前 3 小时留给肠胃休息，夜里心率更平稳。`,
    mealTipEn: `Finish heavy meals by ${heavyMealCutoff}—giving digestion a 3-hour buffer keeps overnight heart rate calmer.`,
  };
}

/**
 * Build a compassionate, guilt-free weekly summary story (Gentler-Streak inspired).
 */
export function computeWeeklyStory(
  snapshot: SleepStoreSnapshot,
  insightsBase: Omit<
    InsightsAnalytics,
    | "weeklyStory"
    | "finalsAnchor"
    | "zeitgeber"
    | "circadianLifestyleWindows"
    | "fourteenDayHeatmap"
    | "sleepBanking"
    | "progressDelta7d"
    | "progressDelta14d"
    | "todayNapLogged"
  >,
): WeeklyStorySummary {
  const recentCheckins = [...snapshot.morningCheckins]
    .sort((a, b) => a.sleepDate.localeCompare(b.sleepDate))
    .slice(-7);

  const daysLogged = recentCheckins.length;
  const totalProtectedHours =
    Math.round(recentCheckins.reduce((sum, c) => sum + c.totalSleepMin / 60, 0) * 10) / 10;

  const periodLabelZh =
    daysLogged >= 2
      ? `近 ${daysLogged} 天 · ${recentCheckins[0].sleepDate.slice(5)}–${recentCheckins[daysLogged - 1].sleepDate.slice(5)}`
      : "本周夜泊周报";
  const periodLabelEn =
    daysLogged >= 2
      ? `${daysLogged} Nights · ${recentCheckins[0].sleepDate.slice(5)}–${recentCheckins[daysLogged - 1].sleepDate.slice(5)}`
      : "Weekly Sleep Story";

  const bedMinutesFrom18 = recentCheckins
    .map((c) => {
      const ms = Date.parse(c.actualBedtime);
      if (!Number.isFinite(ms)) return null;
      const { hour, minute } = getShanghaiHourMinute(ms);
      return (((hour * 60 + minute - 18 * 60) % 1440) + 1440) % 1440;
    })
    .filter((v): v is number => v !== null);

  const avgBedtimeHHmm =
    bedMinutesFrom18.length > 0
      ? formatMinToHHmm(
          18 * 60 +
            bedMinutesFrom18.reduce((s, v) => s + v, 0) / bedMinutesFrom18.length,
        )
      : null;

  let bedtimeShiftMin = 0;
  if (bedMinutesFrom18.length >= 4) {
    const earlier = bedMinutesFrom18.slice(0, bedMinutesFrom18.length - 3);
    const later = bedMinutesFrom18.slice(-3);
    const earlierAvg = earlier.reduce((s, v) => s + v, 0) / earlier.length;
    const laterAvg = later.reduce((s, v) => s + v, 0) / later.length;
    bedtimeShiftMin = Math.round(laterAvg - earlierAvg);
  } else if (bedMinutesFrom18.length >= 2) {
    bedtimeShiftMin = Math.round(
      bedMinutesFrom18[bedMinutesFrom18.length - 1] - bedMinutesFrom18[0],
    );
  }

  const recentDates = new Set(recentCheckins.map((c) => c.sleepDate));
  const recentShutdowns =
    recentDates.size > 0
      ? snapshot.eveningShutdowns.filter((s) => recentDates.has(s.sleepDate))
      : snapshot.eveningShutdowns.slice(0, 7);
  const meTimeNights = new Set(
    recentShutdowns.filter((s) => s.meTimeCompleted).map((s) => s.sleepDate),
  ).size;

  const parkedOrDoneDeadlines = snapshot.deadlines.filter(
    (d) => d.status === "parked" || d.status === "done",
  ).length;
  const sealedSteps = recentShutdowns.reduce(
    (sum, s) => sum + (s.cardSealed ? Math.max(1, s.concreteNextSteps.length) : 0),
    0,
  );
  const parkedTasksCount = Math.max(parkedOrDoneDeadlines, sealedSteps);

  let bestHabitZh: string;
  let bestHabitEn: string;
  const expEval = insightsBase.experimentEvaluation;
  const positiveTag = insightsBase.tagDiscoveries.find(
    (t) =>
      (t.avgDelayDeltaMin !== null && t.avgDelayDeltaMin <= -5) ||
      (t.avgSolDeltaMin !== null && t.avgSolDeltaMin <= -3),
  );

  if (expEval?.ready && (expEval.avgDelayDeltaMin ?? 0) < 0) {
    const absD = Math.abs(Math.round(expEval.avgDelayDeltaMin ?? 0));
    bestHabitZh = `${expEval.experiment.titleZh}（早睡 ${absD} 分钟）`;
    bestHabitEn = `${expEval.experiment.titleEn} (${absD}m earlier)`;
  } else if (expEval) {
    bestHabitZh = expEval.experiment.titleZh;
    bestHabitEn = expEval.experiment.titleEn;
  } else if (positiveTag) {
    bestHabitZh = positiveTag.labelZh;
    bestHabitEn = positiveTag.labelEn;
  } else if (meTimeNights >= 2) {
    bestHabitZh = `睡前专属时光（${meTimeNights} 晚）`;
    bestHabitEn = `Bedtime Me-Time (${meTimeNights} nights)`;
  } else if (parkedTasksCount >= 1) {
    bestHabitZh = `睡前停泊明日第一步（${parkedTasksCount} 次）`;
    bestHabitEn = `Parking Next Steps (${parkedTasksCount}x)`;
  } else {
    bestHabitZh = "10 秒晨间轻记录";
    bestHabitEn = "10-Sec Morning Check-In";
  }

  const dominantKey = insightsBase.causeAttribution.dominant;
  const dominantCauseLabelZh = dominantKey
    ? CAUSE_LABELS_ZH[dominantKey]
    : "节律平稳";
  const dominantCauseLabelEn = dominantKey
    ? CAUSE_LABELS_EN[dominantKey]
    : "Balanced Rhythm";

  let headlineZh: string;
  let headlineEn: string;
  if (daysLogged === 0) {
    headlineZh = "夜泊已准备好陪你记录这周的每一晚停泊";
    headlineEn = "Night Harbor is ready whenever you start logging this week";
  } else if (bedtimeShiftMin <= -5) {
    const absShift = Math.abs(bedtimeShiftMin);
    headlineZh = `过去 ${daysLogged} 天护住了 ${totalProtectedHours} 小时修复睡眠，后半周早睡了 ${absShift} 分钟`;
    headlineEn = `Protected ${totalProtectedHours}h of sleep over ${daysLogged} days, shifting bedtime ${absShift} min earlier`;
  } else {
    headlineZh = `过去 ${daysLogged} 天稳稳护住了 ${totalProtectedHours} 小时修复睡眠，不内耗也很棒`;
    headlineEn = `Protected ${totalProtectedHours}h of restorative sleep over ${daysLogged} days—steady and guilt-free`;
  }

  let nextWeekFocusZh: string;
  let nextWeekFocusEn: string;
  if (insightsBase.socialJetlag.status === "high_drift") {
    nextWeekFocusZh = "下周周末试试最晚 09:00 起床 + 13:30 午睡 90 分钟，周日晚更好入睡。";
    nextWeekFocusEn = "Next weekend, try waking by 09:00 with a 13:30 recovery nap so Sunday nights stay calm.";
  } else if (insightsBase.symptomRadar.level === "gentle_rest") {
    nextWeekFocusZh = "下周先把硬核 DDL 放进上午黄金窗，给身体多留一点喘息和午休。";
    nextWeekFocusEn = "Next week, slot heavy deadlines into morning peak hours and protect midday rest.";
  } else if (insightsBase.caffeineImpact.bedtimeResidualMg >= 35) {
    nextWeekFocusZh = "下周把最后一口咖啡因提前到 15:00 前，让夜晚困意准时上门。";
    nextWeekFocusEn = "Next week, keep your last caffeine before 15:00 so natural sleepiness arrives on time.";
  } else {
    nextWeekFocusZh = "继续留住睡前 15 分钟专属时光，下周稳稳接住早课与自己的节奏。";
    nextWeekFocusEn = "Keep guarding your 15-min bedtime me-time to carry this gentle rhythm into next week.";
  }

  return {
    periodLabelZh,
    periodLabelEn,
    daysLogged,
    totalProtectedHours,
    avgBedtimeHHmm,
    bedtimeShiftMin,
    meTimeNights,
    parkedTasksCount,
    bestHabitZh,
    bestHabitEn,
    dominantCauseLabelZh,
    dominantCauseLabelEn,
    headlineZh,
    headlineEn,
    nextWeekFocusZh,
    nextWeekFocusEn,
  };
}
