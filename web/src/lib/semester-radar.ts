import { getShanghaiDateStr, getShanghaiHourMinute } from "./sleep-metrics";
import type {
  FourteenDayRiskCell,
  HeatmapRiskLevel,
  SleepBankingPlan,
  SleepStoreSnapshot,
} from "./types";

const EN_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function buildDayLabels(dateStr: string, offset: number): {
  dayLabelZh: string;
  dayLabelEn: string;
} {
  if (offset === 0) {
    return { dayLabelZh: "今天", dayLabelEn: "Today" };
  }
  if (offset === 1) {
    return { dayLabelZh: "明天", dayLabelEn: "Tomorrow" };
  }
  const month = Number(dateStr.slice(5, 7));
  const day = Number(dateStr.slice(8, 10));
  const enMonth = EN_MONTHS[(month - 1) % 12] ?? String(month);
  return {
    dayLabelZh: `${month}/${day}`,
    dayLabelEn: `${enMonth} ${day}`,
  };
}

/**
 * Forecast 14-day semester DDL + 8 AM class load and trigger proactive Sleep Banking
 * 1–7 days ahead of high-density crunch clusters.
 */
export function computeFourteenDayRiskHeatmap(
  snapshot: SleepStoreSnapshot,
  now = new Date(),
  sleepDebtHours = 0,
): {
  fourteenDayHeatmap: FourteenDayRiskCell[];
  sleepBanking: SleepBankingPlan;
} {
  const openDeadlinesByDate = new Map<string, string[]>();
  for (const d of snapshot.deadlines) {
    if (d.status === "done" || !d.dueAt) continue;
    const ms = Date.parse(d.dueAt);
    if (!Number.isFinite(ms)) continue;
    const dateKey = getShanghaiDateStr(ms);
    const list = openDeadlinesByDate.get(dateKey) ?? [];
    list.push(d.title);
    openDeadlinesByDate.set(dateKey, list);
  }

  const earlyWeekdays = new Set<number>(snapshot.profile.morning8amDays ?? []);
  for (const lesson of snapshot.timetableLessons ?? []) {
    if (lesson.startTime <= "08:30") {
      const jsDay = lesson.weekday === 7 ? 0 : lesson.weekday;
      earlyWeekdays.add(jsDay);
    }
  }

  const dateStrings: string[] = [];
  for (let offset = 0; offset < 15; offset++) {
    dateStrings.push(
      getShanghaiDateStr(new Date(now.getTime() + offset * 24 * 3600 * 1000)),
    );
  }

  const fourteenDayHeatmap: FourteenDayRiskCell[] = [];
  for (let offset = 0; offset < 14; offset++) {
    const date = dateStrings[offset];
    const nextDate = dateStrings[offset + 1];
    const { dayOfWeek } = getShanghaiHourMinute(new Date(`${date}T08:00:00+08:00`));
    const has8amClass = earlyWeekdays.has(dayOfWeek);

    const taskTitles = openDeadlinesByDate.get(date) ?? [];
    const nextDayTitles = openDeadlinesByDate.get(nextDate) ?? [];
    const ddlCount = taskTitles.length;

    const rawScore =
      ddlCount * 30 + nextDayTitles.length * 15 + (has8amClass ? 20 : 0);
    const loadScore = Math.max(0, Math.min(100, rawScore));
    const riskLevel: HeatmapRiskLevel =
      loadScore >= 60 ? "crunch_ahead" : loadScore >= 30 ? "busy" : "calm";

    const { dayLabelZh, dayLabelEn } = buildDayLabels(date, offset);
    fourteenDayHeatmap.push({
      date,
      dayLabelZh,
      dayLabelEn,
      ddlCount,
      has8amClass,
      loadScore,
      riskLevel,
      taskTitles,
    });
  }

  // Evaluate Sleep Banking trigger across upcoming days 1..7
  let bestCrunchIdx = -1;
  let bestClusterCount = 0;

  for (let i = 1; i <= 7; i++) {
    const cell = fourteenDayHeatmap[i];
    const nextCell = fourteenDayHeatmap[i + 1];
    const twoDayCluster = cell.ddlCount + (nextCell?.ddlCount ?? 0);
    const isCrunch =
      cell.riskLevel === "crunch_ahead" ||
      cell.ddlCount >= 2 ||
      (i >= 2 && cell.ddlCount >= 1 && (nextCell?.ddlCount ?? 0) >= 1 && twoDayCluster >= 2);

    if (!isCrunch) continue;

    if (bestCrunchIdx === -1) {
      bestCrunchIdx = i;
      bestClusterCount = Math.max(cell.ddlCount, twoDayCluster >= 2 && cell.ddlCount < 2 ? twoDayCluster : cell.ddlCount);
    } else {
      const prevBest = fourteenDayHeatmap[bestCrunchIdx];
      if (cell.loadScore > prevBest.loadScore) {
        bestCrunchIdx = i;
        bestClusterCount = Math.max(cell.ddlCount, twoDayCluster >= 2 && cell.ddlCount < 2 ? twoDayCluster : cell.ddlCount);
      }
    }
  }

  if (bestCrunchIdx !== -1) {
    const target = fourteenDayHeatmap[bestCrunchIdx];
    const recommendedExtraMin = sleepDebtHours >= 3 ? 45 : 30;
    const countShown = Math.max(1, bestClusterCount);
    const shortDate = target.date.slice(5);

    return {
      fourteenDayHeatmap,
      sleepBanking: {
        active: true,
        upcomingCrunchDate: target.date,
        upcomingCrunchCount: countShown,
        daysUntilCrunch: bestCrunchIdx,
        recommendedExtraMin,
        headlineZh: `未来第 ${bestCrunchIdx} 天有 ${countShown} 项 DDL 集中：今晚先多储蓄 ${recommendedExtraMin} 分钟睡眠`,
        headlineEn: `${countShown} DDL(s) cluster in ${bestCrunchIdx} day(s): bank +${recommendedExtraMin}m sleep tonight`,
        detailZh: `${shortDate} 附近课业密度偏高，提前几晚多留出 ${recommendedExtraMin} 分钟给修复睡眠，届时脑力与专注更扛压。`,
        detailEn: `Workload rises around ${shortDate}—pre-loading +${recommendedExtraMin}m of sleep over the next couple nights keeps daytime recall resilient.`,
      },
    };
  }

  return {
    fourteenDayHeatmap,
    sleepBanking: {
      active: false,
      upcomingCrunchDate: null,
      upcomingCrunchCount: 0,
      daysUntilCrunch: null,
      recommendedExtraMin: 0,
      headlineZh: "未来 7 天 DDL 与早课分布较平稳，按平时节奏稳步作息即可",
      headlineEn: "Next 7 days look steady—maintain your regular bedtime rhythm",
      detailZh: "未来一周暂未出现高密度 DDL 扎堆，保持轻松规律停泊就好。",
      detailEn: "No high-density deadline cluster detected over the coming week.",
    },
  };
}
