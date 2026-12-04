import { tChoice } from "./i18n";
import { generatePacingAdvice, getShanghaiDateStr, getShanghaiHourMinute } from "./sleep-metrics";
import type {
  CaffeineLogEntry,
  DeadlineItem,
  EveningShutdownLog,
  Locale,
  MorningCheckinLog,
  NormalizedSleepSession,
  RootCauseTag,
  TimetableLesson,
} from "./types";

export interface Sjtu7DayShowcaseDataset {
  deadlines: DeadlineItem[];
  timetableLessons: TimetableLesson[];
  sleepSessions: NormalizedSleepSession[];
  eveningShutdowns: EveningShutdownLog[];
  morningCheckins: MorningCheckinLog[];
  caffeineLogs: CaffeineLogEntry[];
  morning8amDays: number[];
}

function shiftDaysDateStr(base: Date, deltaDays: number): string {
  const shifted = new Date(base.getTime() + deltaDays * 24 * 3600 * 1000);
  return getShanghaiDateStr(shifted);
}

function buildShanghaiIso(dateStr: string, hhmm: string): string {
  return new Date(`${dateStr}T${hhmm}:00+08:00`).toISOString();
}

function prevDateStr(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00+08:00`);
  return getShanghaiDateStr(new Date(d.getTime() - 24 * 3600 * 1000));
}

function addMinutesToShanghaiIso(iso: string, deltaMin: number): string {
  return new Date(Date.parse(iso) + deltaMin * 60000).toISOString();
}

/**
 * Build a realistic 7-day SJTU student showcase dataset (8 AM vs relaxed nights,
 * Apple Watch sleep architecture + HRV trend, Safe Harbor shutdowns, and Canvas DDLs).
 * All IDs use `demo_*` / `canvas_demo` so `POST /api/demo { action: "clear" }` wipes them cleanly.
 */
export function buildSjtu7DayShowcase(
  now = new Date(),
  locale: Locale = "zh",
): Sjtu7DayShowcaseDataset {
  const nowIso = now.toISOString();
  const plusHours = (h: number) => new Date(now.getTime() + h * 3600 * 1000).toISOString();
  const morning8amDays = [1, 4, 5]; // Mon, Thu, Fri 08:00 早八

  const deadlines: DeadlineItem[] = [
    {
      id: "demo_ddl_cs2309",
      uid: "sjtu-demo-cs2309-lab3",
      title: tChoice(
        locale,
        "Lab 3: 并发内存分配器实验报告",
        "Lab 3: Concurrent Memory Allocator Report",
      ),
      courseCode: "CS2309",
      courseName: tChoice(locale, "问题求解与实践", "Problem Solving & Practice"),
      dueAt: plusHours(22),
      url: "https://oc.sjtu.edu.cn",
      description: tChoice(
        locale,
        "提交实验源码压缩包与 PDF 测试报告",
        "Submit source archive and PDF benchmark report",
      ),
      source: "canvas_demo",
      status: "active",
      delaStatusLabel: tChoice(locale, "未完成", "Pending"),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "demo_ddl_math1205",
      uid: "sjtu-demo-math1205-hw8",
      title: tChoice(
        locale,
        "第8周习题：特征值与二次型",
        "Week 8 Set: Eigenvalues & Quadratic Forms",
      ),
      courseCode: "MATH1205",
      courseName: tChoice(locale, "线性代数", "Linear Algebra"),
      dueAt: plusHours(42),
      url: "https://oc.sjtu.edu.cn",
      description: tChoice(
        locale,
        "完成第 1-6 题并整理矩阵对角化步骤",
        "Finish problems 1–6 and organize diagonalization steps",
      ),
      source: "canvas_demo",
      status: "parked",
      delaStatusLabel: tChoice(locale, "未完成", "Pending"),
      concreteNextStep: tChoice(
        locale,
        "明早 09:30 先完成第 2、3 题矩阵对角化",
        "At 09:30 tomorrow, start with diagonalization in problems 2 & 3",
      ),
      parkedSlot: tChoice(locale, "明早 09:30-10:15", "Tomorrow 09:30–10:15"),
      sealedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "demo_ddl_phys1601",
      uid: "sjtu-demo-phys1601-hall",
      title: tChoice(
        locale,
        "霍尔效应测量与数据处理报告",
        "Hall Effect Measurement & Data Report",
      ),
      courseCode: "PHYS1601",
      courseName: tChoice(locale, "大学物理实验", "College Physics Lab"),
      dueAt: plusHours(76),
      url: "https://oc.sjtu.edu.cn",
      description: tChoice(
        locale,
        "完成不确定度计算与拟合曲线",
        "Complete uncertainty propagation and curve fitting",
      ),
      source: "canvas_demo",
      status: "active",
      delaStatusLabel: tChoice(locale, "未完成", "Pending"),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "demo_ddl_engl1204",
      uid: "sjtu-demo-engl1204-outline",
      title: tChoice(
        locale,
        "学术英语：Literature Review 提纲",
        "Academic English: Literature Review Outline",
      ),
      courseCode: "ENGL1204",
      courseName: tChoice(locale, "学术英语", "Academic English"),
      dueAt: plusHours(-6),
      url: "https://oc.sjtu.edu.cn",
      description: tChoice(
        locale,
        "已上传 Canvas 提纲文档",
        "Outline uploaded to Canvas",
      ),
      source: "canvas_demo",
      status: "done",
      delaStatusLabel: tChoice(locale, "已提交", "Submitted"),
      completedAt: plusHours(-10),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const campus = tChoice(locale, "闵行", "Minhang");
  const timetableLessons: TimetableLesson[] = [
    {
      id: "demo_lesson_mon_1",
      semester: "2026-2027-1",
      courseCode: "MATH1201",
      courseName: tChoice(locale, "高等数学 I", "Calculus I"),
      classroom: tChoice(locale, "上院 100", "Upper Hall 100"),
      campus,
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      periodsText: tChoice(locale, "1-2节", "P1–2"),
      startTime: "08:00",
      endTime: "09:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
    {
      id: "demo_lesson_tue_3",
      semester: "2026-2027-1",
      courseCode: "MATH1205",
      courseName: tChoice(locale, "线性代数", "Linear Algebra"),
      classroom: tChoice(locale, "东上院 201", "East Upper 201"),
      campus,
      weekday: 2,
      startPeriod: 3,
      endPeriod: 4,
      periodsText: tChoice(locale, "3-4节", "P3–4"),
      startTime: "10:00",
      endTime: "11:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
    {
      id: "demo_lesson_wed_7",
      semester: "2026-2027-1",
      courseCode: "PHYS1601",
      courseName: tChoice(locale, "大学物理实验", "College Physics Lab"),
      classroom: tChoice(locale, "物理实验中心 302", "Physics Lab 302"),
      campus,
      weekday: 3,
      startPeriod: 7,
      endPeriod: 8,
      periodsText: tChoice(locale, "7-8节", "P7–8"),
      startTime: "14:00",
      endTime: "15:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
    {
      id: "demo_lesson_thu_1",
      semester: "2026-2027-1",
      courseCode: "CS2309",
      courseName: tChoice(locale, "问题求解与实践", "Problem Solving & Practice"),
      classroom: tChoice(locale, "东中院 2-102", "East Mid 2-102"),
      campus,
      weekday: 4,
      startPeriod: 1,
      endPeriod: 2,
      periodsText: tChoice(locale, "1-2节", "P1–2"),
      startTime: "08:00",
      endTime: "09:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
    {
      id: "demo_lesson_fri_1",
      semester: "2026-2027-1",
      courseCode: "ENGL1204",
      courseName: tChoice(locale, "学术英语", "Academic English"),
      classroom: tChoice(locale, "东下院 305", "East Lower 305"),
      campus,
      weekday: 5,
      startPeriod: 1,
      endPeriod: 2,
      periodsText: tChoice(locale, "1-2节", "P1–2"),
      startTime: "08:00",
      endTime: "09:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
  ];

  const dayConfigs: Array<{
    offset: number;
    delayMin: number;
    totalSleepMin: number;
    solMin: number;
    sqsScore: number;
    energy: 1 | 2 | 3 | 4 | 5;
    causeTag: RootCauseTag;
    watch?: { deepMin: number; coreMin: number; remMin: number; awakeMin: number; hrv: number; rhr: number };
    shutdown?: boolean;
  }> = [
    { offset: -6, delayMin: 52, totalSleepMin: 366, solMin: 28, sqsScore: 5.5, energy: 2, causeTag: "rbp" },
    { offset: -5, delayMin: 45, totalSleepMin: 378, solMin: 24, sqsScore: 6.0, energy: 2, causeTag: "ddl" },
    { offset: -4, delayMin: 35, totalSleepMin: 408, solMin: 20, sqsScore: 6.5, energy: 3, causeTag: "phone", shutdown: true },
    { offset: -3, delayMin: 40, totalSleepMin: 390, solMin: 22, sqsScore: 7.0, energy: 3, causeTag: "rbp", shutdown: true },
    {
      offset: -2,
      delayMin: 24,
      totalSleepMin: 426,
      solMin: 16,
      sqsScore: 7.5,
      energy: 4,
      causeTag: "ddl",
      shutdown: true,
      watch: { deepMin: 84, coreMin: 242, remMin: 100, awakeMin: 14, hrv: 44.2, rhr: 60 },
    },
    {
      offset: -1,
      delayMin: 18,
      totalSleepMin: 438,
      solMin: 14,
      sqsScore: 8.0,
      energy: 4,
      causeTag: "phone",
      shutdown: true,
      watch: { deepMin: 92, coreMin: 244, remMin: 102, awakeMin: 12, hrv: 49.8, rhr: 58 },
    },
    {
      offset: 0,
      delayMin: 12,
      totalSleepMin: 456,
      solMin: 12,
      sqsScore: 8.5,
      energy: 4,
      causeTag: "rbp",
      shutdown: true,
      watch: { deepMin: 98, coreMin: 250, remMin: 108, awakeMin: 10, hrv: 55.6, rhr: 56 },
    },
  ];

  const sleepSessions: NormalizedSleepSession[] = [];
  const eveningShutdowns: EveningShutdownLog[] = [];
  const morningCheckins: MorningCheckinLog[] = [];

  for (const cfg of dayConfigs) {
    const sleepDate = shiftDaysDateStr(now, cfg.offset);
    const eveDate = prevDateStr(sleepDate);
    const intendedIso = buildShanghaiIso(eveDate, "23:30");
    const actualBedtime = addMinutesToShanghaiIso(intendedIso, cfg.delayMin);
    const wakeTime = addMinutesToShanghaiIso(actualBedtime, cfg.totalSleepMin + cfg.solMin);

    let linkedSessionId: string | undefined;
    if (cfg.watch) {
      const sessionId = `demo_slp_${sleepDate}`;
      linkedSessionId = sessionId;
      const inBedMin = cfg.totalSleepMin + cfg.watch.awakeMin + cfg.solMin;
      sleepSessions.push({
        id: sessionId,
        sleepDate,
        tier: "tier_a_apple_watch",
        sourceName: "Apple Watch",
        bedtimeStart: actualBedtime,
        wakeTime,
        timeInBedMin: inBedMin,
        totalSleepMin: cfg.totalSleepMin,
        sleepEfficiencyPct: Math.round((cfg.totalSleepMin / inBedMin) * 1000) / 10,
        stages: {
          coreMin: cfg.watch.coreMin,
          deepMin: cfg.watch.deepMin,
          remMin: cfg.watch.remMin,
          awakeMin: cfg.watch.awakeMin,
          unspecifiedMin: null,
        },
        hrvSdnnMs: cfg.watch.hrv,
        restingHrBpm: cfg.watch.rhr,
        napsCount: 0,
        rawSampleCount: 18,
        ingestedAt: wakeTime,
      });
    }

    if (cfg.shutdown) {
      eveningShutdowns.push({
        id: `demo_shd_${sleepDate}`,
        eveningDate: eveDate,
        sleepDate,
        meTimeBudgetMin: 15,
        meTimeCompleted: true,
        parkedDeadlineIds: ["demo_ddl_math1205"],
        concreteNextSteps: [
          {
            deadlineId: "demo_ddl_math1205",
            taskTitle: tChoice(locale, "第8周习题：特征值与二次型", "Week 8 Set: Eigenvalues & Quadratic Forms"),
            nextStep: tChoice(
              locale,
              "明早 09:30 先完成第 2、3 题矩阵对角化",
              "At 09:30 tomorrow, start with diagonalization in problems 2 & 3",
            ),
            tomorrowSlot: tChoice(locale, "明早 09:30-10:15", "Tomorrow 09:30–10:15"),
          },
        ],
        cardSealed: true,
        causeTag: cfg.causeTag,
        lateNightRecoveryUsed: false,
        mindfulPauseAbortedCount: cfg.causeTag === "phone" ? 2 : 1,
        bedtimeProxyAt: actualBedtime,
        createdAt: actualBedtime,
      });
    }

    const { dayOfWeek } = getShanghaiHourMinute(wakeTime);
    const has8am = morning8amDays.includes(dayOfWeek);
    const firstClass =
      timetableLessons.find((l) => l.weekday === (dayOfWeek === 0 ? 7 : dayOfWeek)) ?? null;

    morningCheckins.push({
      id: `demo_chk_${sleepDate}`,
      sleepDate,
      intendedBedtime: "23:30",
      actualBedtime,
      wakeTime,
      sleepOnsetLatencyMin: cfg.solMin,
      totalSleepMin: cfg.totalSleepMin,
      sqsScore: cfg.sqsScore,
      morningEnergy: cfg.energy,
      causeTag: cfg.causeTag,
      wearableTier: linkedSessionId ? "tier_a_apple_watch" : "zero_wearable",
      linkedSleepSessionId: linkedSessionId,
      bedtimeDelayGapMin: cfg.delayMin,
      pacingAdvice: generatePacingAdvice({
        totalSleepMin: cfg.totalSleepMin,
        morningEnergy: cfg.energy,
        hrvSdnnMs: cfg.watch?.hrv ?? null,
        has8amClassToday: has8am,
        firstClassToday: firstClass,
        locale,
      }),
      createdAt: wakeTime,
    });
  }

  const todayStr = getShanghaiDateStr(now);
  const caffeineLogs: CaffeineLogEntry[] = [
    {
      id: "demo_caf_americano",
      date: todayStr,
      timeHHmm: "10:15",
      mg: 140,
      presetKey: "americano",
      labelZh: "美式咖啡",
      labelEn: "Americano",
      createdAt: buildShanghaiIso(todayStr, "10:15"),
    },
    {
      id: "demo_caf_milk_tea",
      date: todayStr,
      timeHHmm: "15:30",
      mg: 65,
      presetKey: "milk_tea",
      labelZh: "霸王茶姬 / 奶茶",
      labelEn: "Milk Tea",
      createdAt: buildShanghaiIso(todayStr, "15:30"),
    },
  ];

  return {
    deadlines,
    timetableLessons,
    sleepSessions: sleepSessions.sort((a, b) => b.sleepDate.localeCompare(a.sleepDate)),
    eveningShutdowns: eveningShutdowns.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    morningCheckins: morningCheckins.sort((a, b) => b.sleepDate.localeCompare(a.sleepDate)),
    caffeineLogs,
    morning8amDays,
  };
}
