import { tChoice } from "./i18n";
import {
  computeInsightsAnalytics,
  computeNapPlan,
  formatMinToHHmm,
  getShanghaiDateStr,
  getShanghaiHourMinute,
  parseHHmmHours,
  parseHHmmMinutes,
  resolveZoneForHour,
} from "./sleep-metrics";
import type {
  DeadlineItem,
  EnergyZone,
  Locale,
  SleepStoreSnapshot,
  TimeBlockRecommendation,
} from "./types";

interface MinuteInterval {
  start: number;
  end: number;
}

interface CandidateStudySlot extends MinuteInterval {
  zone: EnergyZone;
}

function subtractBusyIntervals(
  range: MinuteInterval,
  busy: MinuteInterval[],
): MinuteInterval[] {
  let free: MinuteInterval[] = [{ start: range.start, end: range.end }];
  for (const b of busy) {
    if (b.end <= b.start) continue;
    const next: MinuteInterval[] = [];
    for (const f of free) {
      if (b.end <= f.start || b.start >= f.end) {
        next.push(f);
      } else {
        if (b.start > f.start) next.push({ start: f.start, end: b.start });
        if (b.end < f.end) next.push({ start: b.end, end: f.end });
      }
    }
    free = next;
  }
  return free.filter((g) => g.end - g.start >= 45);
}

function sliceIntoStudySlots(
  freeGaps: MinuteInterval[],
  wakeH: number,
  bedH: number,
  shift: number,
): CandidateStudySlot[] {
  const slots: CandidateStudySlot[] = [];
  for (const gap of freeGaps) {
    let cursor = gap.start;
    while (gap.end - cursor >= 45) {
      const remaining = gap.end - cursor;
      const chunkLen =
        remaining >= 150 ? 90 : remaining >= 110 ? 75 : Math.min(90, remaining);
      const slotEnd = cursor + chunkLen;
      const midHour = ((cursor + slotEnd) / 2) / 60;
      const zone = resolveZoneForHour(midHour, wakeH, bedH, shift);
      slots.push({ start: cursor, end: slotEnd, zone });
      cursor = slotEnd + 15; // 15-min breathing break between focus blocks
    }
  }
  return slots;
}

function sortOpenDeadlines(deadlines: DeadlineItem[]): DeadlineItem[] {
  return deadlines
    .filter((d) => d.status !== "done")
    .sort((a, b) => {
      if (a.dueAt && b.dueAt) return a.dueAt.localeCompare(b.dueAt);
      if (a.dueAt && !b.dueAt) return -1;
      if (!a.dueAt && b.dueAt) return 1;
      if (a.status !== b.status) return a.status === "active" ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
}

function buildDdlReason(
  zone: EnergyZone,
  isHeavy: boolean,
  courseTag: string,
): { reasonZh: string; reasonEn: string } {
  if (zone === "morning_peak") {
    return {
      reasonZh: `${courseTag}安排在上午黄金聚焦窗，前额叶精力最充沛，把硬核任务做掉就不用熬到 23:00 赶工。`,
      reasonEn: `${courseTag}is placed in your morning focus peak so demanding work finishes cleanly instead of spilling past 23:00.`,
    };
  }
  if (zone === "second_wind") {
    return {
      reasonZh: `${courseTag}匹配傍晚二次回升期，专注收尾后刚好预留完整的晚间放松与准时停泊时间。`,
      reasonEn: `${courseTag}matches your evening second wind, wrapping up cleanly with room left for wind-down.`,
    };
  }
  if (zone === "afternoon_dip" || !isHeavy) {
    return {
      reasonZh: `${courseTag}安排在午后轻度推进时段，适合整理思路、查资料或分步起稿，不和节律低谷硬扛。`,
      reasonEn: `${courseTag}fits your afternoon gentler window—great for outlining, reading, or light progress without strain.`,
    };
  }
  return {
    reasonZh: `${courseTag}顺着明日课间空档提前落位，避免把压力拖进睡前。`,
    reasonEn: `${courseTag}slotted into tomorrow's open gap ahead of time so it stays out of bedtime.`,
  };
}

function timelineSortMinutes(hhmm: string, kind: TimeBlockRecommendation["kind"]): number {
  const m = parseHHmmMinutes(hhmm) ?? 0;
  if (kind === "wind_down" && m < 6 * 60) {
    return m + 24 * 60;
  }
  return m;
}

export function getTomorrowDateStr(now = new Date()): string {
  return getShanghaiDateStr(new Date(now.getTime() + 24 * 3600 * 1000));
}

/**
 * Build tomorrow's energy-matched study-sleep time blocks in Asia/Shanghai:
 * merges fixed timetable classes, circadian nap recommendation, open Canvas/Dela DDLs
 * matched to morning_peak / second_wind / afternoon_dip free gaps, and the bedtime wind-down anchor.
 */
export function buildTomorrowTimeBlocks(
  snapshot: SleepStoreSnapshot,
  now = new Date(),
  locale: Locale = snapshot.profile.locale === "en" ? "en" : "zh",
): TimeBlockRecommendation[] {
  const tomorrowDate = new Date(now.getTime() + 24 * 3600 * 1000);
  const tomorrowStr = getShanghaiDateStr(tomorrowDate);
  const { dayOfWeek } = getShanghaiHourMinute(tomorrowDate);
  const delaWeekday = dayOfWeek === 0 ? 7 : dayOfWeek;

  const wakeH = parseHHmmHours(snapshot.profile.wakeTimeTarget, 7.5);
  const bedH = parseHHmmHours(snapshot.profile.targetBedtime, 23.5);
  const shift =
    snapshot.profile.chronotype === "early"
      ? -0.75
      : snapshot.profile.chronotype === "evening"
        ? 0.75
        : 0;

  const storedForTomorrow = (snapshot.acceptedPlannerBlocks ?? []).filter(
    (b) => b.date === tomorrowStr,
  );
  const storedById = new Map(storedForTomorrow.map((b) => [b.id, b]));
  const storedByDeadlineId = new Map(
    storedForTomorrow.filter((b) => b.deadlineId).map((b) => [b.deadlineId!, b]),
  );

  const blocks: TimeBlockRecommendation[] = [];
  const busy: MinuteInterval[] = [
    { start: 11 * 60 + 50, end: 12 * 60 + 30 }, // Lunch buffer
    { start: 17 * 60 + 45, end: 18 * 60 + 30 }, // Dinner buffer
  ];

  // 1. Fixed timetable classes for tomorrow
  const tomorrowLessons = (snapshot.timetableLessons ?? [])
    .filter((l) => l.weekday === delaWeekday)
    .map((lesson) => ({
      lesson,
      startMin: parseHHmmMinutes(lesson.startTime),
      endMin: parseHHmmMinutes(lesson.endTime),
    }))
    .filter(
      (x): x is { lesson: (typeof snapshot.timetableLessons)[number]; startMin: number; endMin: number } =>
        x.startMin !== null && x.endMin !== null && x.endMin > x.startMin,
    )
    .sort((a, b) => a.startMin - b.startMin);

  for (const { lesson, startMin, endMin } of tomorrowLessons) {
    const id = `blk_class_${tomorrowStr}_${lesson.id}`;
    const stored = storedById.get(id);
    const isEarly = startMin <= 8 * 60 + 30;
    const zone = resolveZoneForHour(startMin / 60, wakeH, bedH, shift);
    blocks.push({
      id,
      kind: "class",
      title: lesson.courseName,
      titleEn: lesson.courseName,
      courseCode: lesson.courseCode,
      startHHmm: lesson.startTime,
      endHHmm: lesson.endTime,
      date: tomorrowStr,
      energyZone: zone,
      reasonZh: isEarly
        ? `明天 ${lesson.startTime} 有早课，今晚早点停泊能稳住上午状态。`
        : "固定课表时段，系统已自动避开该时段安排任务。",
      reasonEn: isEarly
        ? `Early ${lesson.startTime} class tomorrow—winding down a bit earlier tonight protects your morning focus.`
        : "Fixed timetable class; study windows are automatically scheduled around it.",
      accepted: stored?.accepted ?? true,
    });
    busy.push({ start: startMin - 10, end: endMin + 15 });
  }

  // 2. Tomorrow smart nap anchor
  const analytics = computeInsightsAnalytics(snapshot, now, locale);
  const tomorrowNap = computeNapPlan(snapshot, analytics.sleepDebtHours, tomorrowDate);
  if (tomorrowNap.recommendedType !== "skip" && tomorrowNap.durationMin > 0) {
    const napId = `blk_nap_${tomorrowStr}`;
    const stored = storedById.get(napId);
    blocks.push({
      id: napId,
      kind: "nap",
      title: tChoice(
        locale,
        `午后恢复小睡 (${tomorrowNap.durationMin} 分钟)`,
        `Recovery Nap (${tomorrowNap.durationMin}m)`,
      ),
      titleEn: `Recovery Nap (${tomorrowNap.durationMin}m)`,
      startHHmm: tomorrowNap.windowStart,
      endHHmm: tomorrowNap.windowEnd,
      date: tomorrowStr,
      energyZone: "afternoon_dip",
      reasonZh: tomorrowNap.reasonZh,
      reasonEn: tomorrowNap.reasonEn,
      accepted: stored?.accepted ?? true,
    });
    const napStart = parseHHmmMinutes(tomorrowNap.windowStart);
    const napEnd = parseHHmmMinutes(tomorrowNap.windowEnd);
    if (napStart !== null && napEnd !== null) {
      busy.push({ start: napStart - 10, end: napEnd + 10 });
    }
  }

  // 3. Open deadlines matched into energy-aligned free slots (08:30–21:30)
  const freeGaps = subtractBusyIntervals({ start: 8 * 60 + 30, end: 21 * 60 + 30 }, busy);
  const candidateSlots = sliceIntoStudySlots(freeGaps, wakeH, bedH, shift);
  const usedSlotIdx = new Set<number>();

  const pickBestSlotIndex = (isHeavy: boolean): number => {
    const preference: EnergyZone[] = isHeavy
      ? ["morning_peak", "second_wind", "wake_ramp", "afternoon_dip", "wind_down"]
      : ["afternoon_dip", "second_wind", "morning_peak", "wake_ramp", "wind_down"];

    for (const targetZone of preference) {
      const idx = candidateSlots.findIndex(
        (slot, i) => !usedSlotIdx.has(i) && slot.zone === targetZone,
      );
      if (idx !== -1) return idx;
    }
    return candidateSlots.findIndex((_, i) => !usedSlotIdx.has(i));
  };

  const openDeadlines = sortOpenDeadlines(snapshot.deadlines).slice(0, 4);
  openDeadlines.forEach((ddl, index) => {
    const isHeavy = index < 2;
    const slotIdx = pickBestSlotIndex(isHeavy);
    if (slotIdx === -1) return;
    usedSlotIdx.add(slotIdx);

    const slot = candidateSlots[slotIdx];
    const id = `blk_ddl_${tomorrowStr}_${ddl.id}`;
    const stored = storedById.get(id) ?? storedByDeadlineId.get(ddl.id);
    const kind: TimeBlockRecommendation["kind"] =
      slot.zone === "afternoon_dip" || slot.zone === "wake_ramp"
        ? "light_task"
        : "deep_work";
    const coursePrefixZh = ddl.courseCode ? `[${ddl.courseCode}] ` : "";
    const coursePrefixEn = ddl.courseCode ? `[${ddl.courseCode}] ` : "";
    const reasons = buildDdlReason(slot.zone, isHeavy, coursePrefixZh);
    const reasonsEn = buildDdlReason(slot.zone, isHeavy, coursePrefixEn);

    blocks.push({
      id,
      deadlineId: ddl.id,
      kind,
      title: ddl.title,
      titleEn: ddl.title,
      courseCode: ddl.courseCode,
      startHHmm: stored?.startHHmm ?? formatMinToHHmm(slot.start),
      endHHmm: stored?.endHHmm ?? formatMinToHHmm(slot.end),
      date: tomorrowStr,
      energyZone: slot.zone,
      reasonZh: reasons.reasonZh,
      reasonEn: reasonsEn.reasonEn,
      accepted: stored?.accepted ?? false,
    });
  });

  // 4. Bedtime wind-down anchor
  const bedMin = parseHHmmMinutes(snapshot.profile.targetBedtime) ?? 23 * 60 + 30;
  const windId = `blk_wind_${tomorrowStr}`;
  const storedWind = storedById.get(windId);
  blocks.push({
    id: windId,
    kind: "wind_down",
    title: tChoice(locale, "睡前停泊缓冲", "Evening Wind-Down"),
    titleEn: "Evening Wind-Down",
    startHHmm: formatMinToHHmm(bedMin - 15),
    endHHmm: formatMinToHHmm(bedMin),
    date: tomorrowStr,
    energyZone: "melatonin",
    reasonZh: "停下手头任务、给后天写好第一步并封存，让大脑安心下班。",
    reasonEn: "Close today's tabs, park the next first step, and let your mind clock out.",
    accepted: storedWind?.accepted ?? true,
  });

  return blocks.sort(
    (a, b) => timelineSortMinutes(a.startHHmm, a.kind) - timelineSortMinutes(b.startHHmm, b.kind),
  );
}
