import { formatMinToHHmm, getShanghaiHourMinute } from "./sleep-metrics";
import type {
  DailyLifestyleTag,
  ExperimentEvaluation,
  Locale,
  SelfExperiment,
  SleepStoreSnapshot,
  SocialJetlagSummary,
  SymptomRadarAlert,
  TagDiscovery,
  WearableInsightsSummary,
} from "./types";

export interface ExperimentPresetSpec {
  presetKey: string;
  titleZh: string;
  titleEn: string;
  hypothesisZh: string;
  hypothesisEn: string;
  targetDays: number;
}

export const EXPERIMENT_PRESETS: ExperimentPresetSpec[] = [
  {
    presetKey: "no_caffeine_15",
    titleZh: "15:00 后不喝咖啡因",
    titleEn: "No Caffeine After 15:00",
    hypothesisZh: "把最后一口咖啡因提前到 15:00 前，观察入睡用时与夜里停泊推迟是否改善。",
    hypothesisEn: "Keep your last caffeinated drink before 15:00 and see if falling asleep gets earlier and faster.",
    targetDays: 7,
  },
  {
    presetKey: "charger_on_desk",
    titleZh: "手机放书桌充电",
    titleEn: "Charge Phone Across the Desk",
    hypothesisZh: "睡前把手机留在够不到的桌面，减少被信息流拖住的晚睡时间。",
    hypothesisEn: "Charge your phone across the desk before bed to cut late-night scrolling.",
    targetDays: 7,
  },
  {
    presetKey: "me_time_15",
    titleZh: "睡前 15 分钟专属时光",
    titleEn: "15-Min Guilt-Free Me-Time",
    hypothesisZh: "先圈出 15 分钟不赶任务的个人时间，看是否不用靠熬夜补偿白天。",
    hypothesisEn: "Claim 15 task-free minutes before bed so you don't borrow hours from sleep.",
    targetDays: 7,
  },
  {
    presetKey: "morning_daylight_9",
    titleZh: "09:00 前晒 10 分钟自然光",
    titleEn: "10-Min Morning Daylight Before 09:00",
    hypothesisZh: "上午先接触自然光锚定昼夜节律，观察晚上困意是否更准时。",
    hypothesisEn: "Catch 10 minutes of daylight before 09:00 to anchor your clock for smoother bedtime sleepiness.",
    targetDays: 7,
  },
];

export const LIFESTYLE_TAG_META: Record<
  DailyLifestyleTag,
  { labelZh: string; labelEn: string }
> = {
  caffeine_late: { labelZh: "晚间咖啡因", labelEn: "Late Caffeine" },
  heavy_dinner: { labelZh: "夜宵偏重", labelEn: "Heavy Late Meal" },
  evening_workout: { labelZh: "傍晚运动", labelEn: "Evening Workout" },
  dorm_noise: { labelZh: "宿舍吵闹", labelEn: "Dorm Noise" },
  high_stress: { labelZh: "压力较大", labelEn: "High Stress" },
  screen_in_bed: { labelZh: "床上刷屏", labelEn: "Screen in Bed" },
  afternoon_nap: { labelZh: "午后小睡", labelEn: "Afternoon Nap" },
  morning_daylight: { labelZh: "晨间采光", labelEn: "Morning Daylight" },
};

export const VALID_LIFESTYLE_TAGS = new Set<DailyLifestyleTag>(
  Object.keys(LIFESTYLE_TAG_META) as DailyLifestyleTag[],
);

function mean(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function getActiveExperiment(experiments: SelfExperiment[] = []): SelfExperiment | null {
  return experiments.find((e) => e.active) ?? null;
}

/**
 * Evaluate the active 7-day personal habit experiment by comparing Adhered vs Non-Adhered days.
 */
export function evaluateActiveExperiment(
  snapshot: SleepStoreSnapshot,
  locale: Locale = snapshot.profile.locale === "en" ? "en" : "zh",
): ExperimentEvaluation | null {
  const experiment = getActiveExperiment(snapshot.experiments ?? []);
  if (!experiment) return null;

  const checkinByDate = new Map(snapshot.morningCheckins.map((c) => [c.sleepDate, c]));
  const sessionByDate = new Map(snapshot.sleepSessions.map((s) => [s.sleepDate, s]));

  const adheredLogs = experiment.logs.filter((l) => l.adhered);
  const nonAdheredLogs = experiment.logs.filter((l) => !l.adhered);

  const adheredCheckins = adheredLogs
    .map((l) => checkinByDate.get(l.date))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const nonAdheredCheckins = nonAdheredLogs
    .map((l) => checkinByDate.get(l.date))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const adheredHrvs = adheredLogs
    .map((l) => sessionByDate.get(l.date)?.hrvSdnnMs)
    .filter((v): v is number => typeof v === "number");
  const nonAdheredHrvs = nonAdheredLogs
    .map((l) => sessionByDate.get(l.date)?.hrvSdnnMs)
    .filter((v): v is number => typeof v === "number");

  const hasBothSamples = adheredCheckins.length >= 1 && nonAdheredCheckins.length >= 1;
  const ready = adheredCheckins.length >= 2 && nonAdheredCheckins.length >= 2;

  const avgDelayDeltaMin = hasBothSamples
    ? round1(
        (mean(adheredCheckins.map((c) => c.bedtimeDelayGapMin)) ?? 0) -
          (mean(nonAdheredCheckins.map((c) => c.bedtimeDelayGapMin)) ?? 0),
      )
    : null;
  const avgSolDeltaMin = hasBothSamples
    ? round1(
        (mean(adheredCheckins.map((c) => c.sleepOnsetLatencyMin)) ?? 0) -
          (mean(nonAdheredCheckins.map((c) => c.sleepOnsetLatencyMin)) ?? 0),
      )
    : null;
  const avgSqsDelta = hasBothSamples
    ? round1(
        (mean(adheredCheckins.map((c) => c.sqsScore)) ?? 0) -
          (mean(nonAdheredCheckins.map((c) => c.sqsScore)) ?? 0),
      )
    : null;
  const hrvDeltaMs =
    adheredHrvs.length >= 1 && nonAdheredHrvs.length >= 1
      ? round1((mean(adheredHrvs) ?? 0) - (mean(nonAdheredHrvs) ?? 0))
      : null;

  let statusTextZh: string;
  let statusTextEn: string;

  if (!ready) {
    const needAdh = Math.max(0, 2 - adheredCheckins.length);
    const needNon = Math.max(0, 2 - nonAdheredCheckins.length);
    const missing = Math.max(1, needAdh + needNon);
    statusTextZh = `已记录坚持 ${adheredLogs.length} 天 / 未坚持 ${nonAdheredLogs.length} 天，还差 ${missing} 天晨间对照就能生成个人对比。`;
    statusTextEn = `Logged ${adheredLogs.length} adhered / ${nonAdheredLogs.length} off day(s)—${missing} more morning check-in(s) unlock your personal comparison.`;
  } else if (avgDelayDeltaMin !== null && avgDelayDeltaMin <= -5) {
    const absDelay = Math.abs(Math.round(avgDelayDeltaMin));
    const solBitZh =
      avgSolDeltaMin !== null && avgSolDeltaMin <= -2
        ? `，入睡用时平均快 ${Math.abs(Math.round(avgSolDeltaMin))} 分钟`
        : "";
    const solBitEn =
      avgSolDeltaMin !== null && avgSolDeltaMin <= -2
        ? ` and fell asleep ${Math.abs(Math.round(avgSolDeltaMin))} min faster`
        : "";
    statusTextZh = `在坚持「${experiment.titleZh}」的日子里，你平均早睡了 ${absDelay} 分钟${solBitZh}。`;
    statusTextEn = `On days you stuck with "${experiment.titleEn}", you went to bed ${absDelay} min earlier${solBitEn}.`;
  } else if (avgSqsDelta !== null && avgSqsDelta >= 0.4) {
    statusTextZh = `坚持「${experiment.titleZh}」后，晨起睡醒感受平均提升了 +${avgSqsDelta} 分。`;
    statusTextEn = `Sticking with "${experiment.titleEn}" lifted morning rest quality by +${avgSqsDelta} pts.`;
  } else {
    statusTextZh = `已完成 ${adheredLogs.length} 天坚持与 ${nonAdheredLogs.length} 天对比（${locale === "zh" ? "继续积累几天看看趋势" : "keep logging"}）。`;
    statusTextEn = `Compared ${adheredLogs.length} adhered vs ${nonAdheredLogs.length} off days—keep logging to confirm the trend.`;
  }

  return {
    experiment,
    adheredDays: adheredLogs.length,
    nonAdheredDays: nonAdheredLogs.length,
    avgDelayDeltaMin,
    avgSolDeltaMin,
    avgSqsDelta,
    hrvDeltaMs,
    statusTextZh,
    statusTextEn,
    ready,
  };
}

/**
 * Compute per-lifestyle-tag sleep latency & bedtime delay discoveries across check-ins.
 */
export function computeTagDiscoveries(snapshot: SleepStoreSnapshot): TagDiscovery[] {
  const shutdownTagsByDate = new Map<string, DailyLifestyleTag[]>();
  for (const s of snapshot.eveningShutdowns) {
    if (s.tags && s.tags.length > 0 && !shutdownTagsByDate.has(s.sleepDate)) {
      shutdownTagsByDate.set(s.sleepDate, s.tags);
    }
  }

  const daylightSet = new Set(snapshot.morningDaylightDates ?? []);
  const napDateSet = new Set((snapshot.napLogs ?? []).map((n) => n.date));
  const rows = snapshot.morningCheckins.map((c) => {
    const combined = new Set<DailyLifestyleTag>(
      c.tags && c.tags.length > 0 ? c.tags : (shutdownTagsByDate.get(c.sleepDate) ?? []),
    );
    if (daylightSet.has(c.sleepDate)) {
      combined.add("morning_daylight");
    }
    if (napDateSet.has(c.sleepDate)) {
      combined.add("afternoon_nap");
    }
    return { checkin: c, tags: combined };
  });

  const discoveries: TagDiscovery[] = [];
  for (const tag of Object.keys(LIFESTYLE_TAG_META) as DailyLifestyleTag[]) {
    const meta = LIFESTYLE_TAG_META[tag];
    const withTag = rows.filter((r) => r.tags.has(tag)).map((r) => r.checkin);
    if (withTag.length === 0) continue;

    const withoutTag = rows.filter((r) => !r.tags.has(tag)).map((r) => r.checkin);
    const avgSolDeltaMin =
      withoutTag.length > 0
        ? round1(
            (mean(withTag.map((c) => c.sleepOnsetLatencyMin)) ?? 0) -
              (mean(withoutTag.map((c) => c.sleepOnsetLatencyMin)) ?? 0),
          )
        : null;
    const avgDelayDeltaMin =
      withoutTag.length > 0
        ? round1(
            (mean(withTag.map((c) => c.bedtimeDelayGapMin)) ?? 0) -
              (mean(withoutTag.map((c) => c.bedtimeDelayGapMin)) ?? 0),
          )
        : null;

    let insightZh: string;
    let insightEn: string;
    if (withoutTag.length === 0) {
      insightZh = `已记录 ${withTag.length} 天「${meta.labelZh}」，多记录几天无该标签的日子即可对比。`;
      insightEn = `Tagged ${withTag.length} day(s) with ${meta.labelEn}; log a few untagged nights to compare.`;
    } else if (
      avgSolDeltaMin !== null &&
      Math.abs(avgSolDeltaMin) >= Math.abs(avgDelayDeltaMin ?? 0) * 0.5 &&
      Math.abs(avgSolDeltaMin) >= 2
    ) {
      const absSol = Math.abs(Math.round(avgSolDeltaMin));
      insightZh =
        avgSolDeltaMin > 0
          ? `在有「${meta.labelZh}」的日子里，入睡用时平均慢了 ${absSol} 分钟。`
          : `在有「${meta.labelZh}」的日子里，入睡用时平均快了 ${absSol} 分钟。`;
      insightEn =
        avgSolDeltaMin > 0
          ? `On "${meta.labelEn}" nights, falling asleep took ${absSol} min longer on average.`
          : `On "${meta.labelEn}" nights, you fell asleep ${absSol} min faster on average.`;
    } else if (avgDelayDeltaMin !== null && Math.abs(avgDelayDeltaMin) >= 3) {
      const absDelay = Math.abs(Math.round(avgDelayDeltaMin));
      insightZh =
        avgDelayDeltaMin > 0
          ? `在有「${meta.labelZh}」的日子里，上床平均推迟了 ${absDelay} 分钟。`
          : `在有「${meta.labelZh}」的日子里，上床平均提前了 ${absDelay} 分钟。`;
      insightEn =
        avgDelayDeltaMin > 0
          ? `On "${meta.labelEn}" nights, bedtime shifted ${absDelay} min later on average.`
          : `On "${meta.labelEn}" nights, bedtime shifted ${absDelay} min earlier on average.`;
    } else {
      insightZh = `「${meta.labelZh}」出现过 ${withTag.length} 次，目前对入睡节奏影响较温和。`;
      insightEn = `"${meta.labelEn}" appeared on ${withTag.length} night(s) with mild impact so far.`;
    }

    discoveries.push({
      tag,
      labelZh: meta.labelZh,
      labelEn: meta.labelEn,
      count: withTag.length,
      avgSolDeltaMin,
      avgDelayDeltaMin,
      insightZh,
      insightEn,
    });
  }

  return discoveries.sort((a, b) => b.count - a.count);
}

/**
 * Scan 7-day sleep debt and wearable recovery trends to surface gentle non-alarmist rest radar alerts.
 */
export function computeSymptomRadar(
  snapshot: SleepStoreSnapshot,
  sleepDebtHours: number,
  wearableInsights: WearableInsightsSummary,
): SymptomRadarAlert {
  const sortedSessions = [...snapshot.sleepSessions].sort((a, b) =>
    b.sleepDate.localeCompare(a.sleepDate),
  );
  const latest = sortedSessions[0] ?? null;
  const priors = sortedSessions.slice(1, 7);

  const priorHrvs = priors
    .map((s) => s.hrvSdnnMs)
    .filter((v): v is number => typeof v === "number");
  const priorRhrs = priors
    .map((s) => s.restingHrBpm)
    .filter((v): v is number => typeof v === "number");

  const avgPriorHrv = mean(priorHrvs);
  const maxPriorHrv = priorHrvs.length > 0 ? Math.max(...priorHrvs) : null;
  const hrvDrop =
    latest?.hrvSdnnMs != null && avgPriorHrv !== null
      ? round1(latest.hrvSdnnMs - avgPriorHrv)
      : wearableInsights.hrvTrendDeltaMs;
  const hrvDropFromPeak =
    latest?.hrvSdnnMs != null && maxPriorHrv !== null
      ? round1(latest.hrvSdnnMs - maxPriorHrv)
      : null;

  const avgPriorRhr = mean(priorRhrs);
  const minPriorRhr = priorRhrs.length > 0 ? Math.min(...priorRhrs) : null;
  const rhrJump =
    latest?.restingHrBpm != null && avgPriorRhr !== null
      ? round1(latest.restingHrBpm - avgPriorRhr)
      : null;
  const rhrJumpFromBase =
    latest?.restingHrBpm != null && minPriorRhr !== null
      ? round1(latest.restingHrBpm - minPriorRhr)
      : null;

  const triggersZh: string[] = [];
  const triggersEn: string[] = [];

  if (sleepDebtHours >= 3.5) {
    triggersZh.push(`近 7 天累计少睡 ${sleepDebtHours} 小时`);
    triggersEn.push(`${sleepDebtHours}h cumulative sleep debt over 7 days`);
  }

  const effectiveHrvDrop =
    hrvDrop !== null && hrvDrop <= -6
      ? hrvDrop
      : hrvDropFromPeak !== null && hrvDropFromPeak <= -8
        ? hrvDropFromPeak
        : null;
  if (effectiveHrvDrop !== null) {
    const absDrop = Math.abs(Math.round(effectiveHrvDrop));
    triggersZh.push(`夜间恢复指标较基线回落 ${absDrop} ms`);
    triggersEn.push(`Overnight recovery dipped ${absDrop} ms below baseline`);
  }

  const maxRhrRise = Math.max(rhrJump ?? 0, rhrJumpFromBase ?? 0);
  if (maxRhrRise >= 4) {
    const roundedRise = Math.round(maxRhrRise);
    triggersZh.push(`夜间静息心率较平日升高 +${roundedRise} bpm`);
    triggersEn.push(`Overnight resting heart rate rose +${roundedRise} bpm above baseline`);
  }

  const latestCheckin = [...snapshot.morningCheckins].sort((a, b) =>
    b.sleepDate.localeCompare(a.sleepDate),
  )[0];
  if (
    latestCheckin &&
    latestCheckin.totalSleepMin < 360 &&
    latestCheckin.morningEnergy <= 2
  ) {
    triggersZh.push("昨晚睡眠不足 6 小时且晨间精力偏低");
    triggersEn.push("Under 6h sleep last night with low morning energy");
  }

  const level: SymptomRadarAlert["level"] =
    triggersZh.length >= 2 ? "gentle_rest" : triggersZh.length === 1 ? "watch" : "steady";

  if (level === "gentle_rest") {
    return {
      level,
      titleZh: "今日宜轻量恢复",
      titleEn: "Gentle Rest Suggested",
      triggersZh,
      triggersEn,
      recommendationZh:
        "身体负荷信号叠加，今天只保最核心的 1 件任务，中午尽量安排一次恢复小睡，晚上提前 25 分钟开启停泊。",
      recommendationEn:
        "Recovery signals show extra strain today—keep just one priority task, fit in a midday nap, and wind down 25 min earlier tonight.",
    };
  }

  if (level === "watch") {
    return {
      level,
      titleZh: "留意轻微疲劳信号",
      titleEn: "Early Fatigue Signal",
      triggersZh,
      triggersEn,
      recommendationZh:
        "出现轻微恢复信号，今天别把日程排满，下午尽量避免 15:00 后再摄入咖啡因。",
      recommendationEn:
        "A mild recovery signal appeared—keep today's schedule breathable and skip caffeine after 15:00.",
    };
  }

  return {
    level: "steady",
    titleZh: "身体恢复状态平稳",
    titleEn: "Recovery Signals Steady",
    triggersZh: [],
    triggersEn: [],
    recommendationZh: "近期作息与夜间恢复指标都在舒适区间，保持温和节奏即可。",
    recommendationEn: "Sleep reserves and overnight recovery signals are comfortably within your normal band.",
  };
}

/**
 * Compute Weekday vs Weekend mid-sleep drift (|MSF - MSW| from 18:00) and gentle Weekend Drift Guard guidance.
 */
export function computeSocialJetlag(snapshot: SleepStoreSnapshot): SocialJetlagSummary {
  const recent = [...snapshot.morningCheckins]
    .sort((a, b) => a.sleepDate.localeCompare(b.sleepDate))
    .slice(-14);

  const mswVals: number[] = [];
  const msfVals: number[] = [];

  for (const c of recent) {
    const bedMs = Date.parse(c.actualBedtime);
    const wakeMs = Date.parse(c.wakeTime);
    if (!Number.isFinite(bedMs) || !Number.isFinite(wakeMs) || wakeMs <= bedMs) continue;

    const midMs = (bedMs + wakeMs) / 2;
    const { hour, minute } = getShanghaiHourMinute(midMs);
    const minFrom18 = (((hour * 60 + minute - 18 * 60) % 1440) + 1440) % 1440;

    const { dayOfWeek } = getShanghaiHourMinute(wakeMs);
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      msfVals.push(minFrom18);
    } else {
      mswVals.push(minFrom18);
    }
  }

  const avgMsw = mean(mswVals);
  const avgMsf = mean(msfVals);
  const weekdayMidSleepHHmm = avgMsw !== null ? formatMinToHHmm(18 * 60 + avgMsw) : null;
  const weekendMidSleepHHmm = avgMsf !== null ? formatMinToHHmm(18 * 60 + avgMsf) : null;
  const jetlagMin =
    avgMsw !== null && avgMsf !== null ? Math.round(Math.abs(avgMsf - avgMsw)) : null;

  const status: SocialJetlagSummary["status"] =
    jetlagMin === null || jetlagMin < 45
      ? "steady"
      : jetlagMin < 90
        ? "mild_drift"
        : "high_drift";

  const weekendAnchorRuleZh =
    "周末想补觉很正常：建议最晚 09:00 起床晒 10 分钟自然光，把剩下的疲惫留给 13:30 的 90 分钟完整小睡回血，周日晚更不易失眠。";
  const weekendAnchorRuleEn =
    "Need weekend catch-up? Wake by 09:00 for 10 min of daylight, then take a 90-min afternoon nap at 13:30 so Sunday night stays effortless.";

  let sundayTipZh: string;
  let sundayTipEn: string;
  if (jetlagMin === null) {
    sundayTipZh = "同时记录工作日与周末晨起后，这里会帮你看出周末作息是否漂移过晚。";
    sundayTipEn = "Once you have both weekday and weekend check-ins, weekend schedule drift appears here.";
  } else if (status === "high_drift") {
    sundayTipZh = `周末睡眠中点比工作日后移了 ${jetlagMin} 分钟，周日晚自然褪黑素入眠窗可能会推迟——建议今晚提前 30 分钟调暗屏幕、放轻声景，不急着硬躺。`;
    sundayTipEn = `Your weekend sleep midpoint shifted ${jetlagMin} min later, which can delay Sunday night sleepiness—dim screens 30 min earlier tonight and ease into soundscapes.`;
  } else if (status === "mild_drift") {
    sundayTipZh = `周末睡眠中点略微后移 ${jetlagMin} 分钟，周日上午早点接触自然光，就能稳稳回到平时入睡节律。`;
    sundayTipEn = `Weekend sleep midpoint drifted ${jetlagMin} min—getting bright morning light on Sunday keeps Monday's rhythm smooth.`;
  } else {
    sundayTipZh = `工作日与周末作息漂移仅 ${jetlagMin} 分钟，节律锚点非常稳，周日晚也能轻松按时入睡。`;
    sundayTipEn = `Only ${jetlagMin} min drift between weekdays and weekends—your circadian anchor is steady for Sunday night.`;
  }

  return {
    weekdayMidSleepHHmm,
    weekendMidSleepHHmm,
    jetlagMin,
    status,
    sundayTipZh,
    sundayTipEn,
    weekendAnchorRuleZh,
    weekendAnchorRuleEn,
  };
}
