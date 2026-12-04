import { tChoice } from "./i18n";
import type {
  CauseAttributionSummary,
  DailyInsightPoint,
  EarlyClassComparisonSummary,
  EnergyCurvePoint,
  EnergyWindowsSummary,
  EnergyZone,
  InsightsAnalytics,
  Locale,
  MorningCheckinLog,
  PacingAdvice,
  PilotMetricsSummary,
  RootCauseTag,
  SleepStoreSnapshot,
  TimetableLesson,
  WearableInsightsSummary,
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

function parseHHmmHours(hhmm: string, fallbackHours: number): number {
  const [hStr, mStr] = (hhmm || "").split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallbackHours;
  return h + m / 60;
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

function resolveZoneForHour(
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
): { energyCurve: EnergyCurvePoint[]; energyWindows: EnergyWindowsSummary } {
  const wakeH = parseHHmmHours(snapshot.profile.wakeTimeTarget, 7.5);
  const bedH = parseHHmmHours(snapshot.profile.targetBedtime, 23.5);
  const shift =
    snapshot.profile.chronotype === "early"
      ? -0.75
      : snapshot.profile.chronotype === "evening"
        ? 0.75
        : 0;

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
    const zone = resolveZoneForHour(h, wakeH, bedH, shift);
    const rel = ((h - wakeH) % 24 + 24) % 24;
    let raw = 18;

    if (zone === "deep_sleep") {
      raw = 12 + Math.round(4 * Math.sin((rel / 24) * Math.PI * 2));
    } else if (zone === "wake_ramp") {
      raw = 42 + Math.round(rel * 18);
    } else if (zone === "morning_peak") {
      const peakCenter = wakeH + 3.2 + shift * 0.4;
      const d = Math.abs(h - peakCenter);
      raw = Math.round(88 - d * 4 - sleepPenalty * 0.65);
    } else if (zone === "afternoon_dip") {
      const dipCenter = wakeH + 6.5 + shift * 0.4;
      const d = Math.abs(h - dipCenter);
      raw = Math.round(52 + d * 4 - sleepPenalty * 0.9);
    } else if (zone === "second_wind") {
      const windCenter = wakeH + 10.2 + shift * 0.5;
      const d = Math.abs(h - windCenter);
      raw = Math.round(78 - d * 4 - sleepPenalty * 0.55);
    } else if (zone === "wind_down") {
      const dist = ((bedH - h) % 24 + 24) % 24;
      raw = Math.round(34 + dist * 7 - sleepPenalty * 0.3);
    } else if (zone === "melatonin") {
      raw = 22;
    }

    energyCurve.push({
      hour: h,
      label: `${String(h).padStart(2, "0")}:00`,
      energy: Math.max(10, Math.min(96, raw)),
      zone,
    });
  }

  const morningStart = wakeH + 1.5;
  const morningEnd = wakeH + 4.5 + shift * 0.4;
  const dipStart = morningEnd + 0.5;
  const dipEnd = dipStart + 1.8;
  const secondStart = dipEnd + 1.0;
  const secondEnd = Math.min(bedH - 2.5, secondStart + 3.0);
  const melStart = bedH - 1.0;
  const melEnd = bedH;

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

  // 7-day non-punitive cumulative sleep debt
  const rawDebt = dailySeries.reduce(
    (sum, d) => sum + Math.max(0, d.targetHours - d.sleepHours),
    0,
  );
  const sleepDebtHours = Math.round(rawDebt * 10) / 10;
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

  return {
    energyCurve,
    energyWindows,
    sleepDebtHours,
    debtRecoveryTip,
    dailySeries,
    causeAttribution,
    earlyClassComparison,
    wearableInsights,
  };
}
