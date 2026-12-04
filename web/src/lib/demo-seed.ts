import { generatePacingAdvice, getShanghaiDateStr, getShanghaiHourMinute } from "./sleep-metrics";
import type {
  DeadlineItem,
  EveningShutdownLog,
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
export function buildSjtu7DayShowcase(now = new Date()): Sjtu7DayShowcaseDataset {
  const nowIso = now.toISOString();
  const plusHours = (h: number) => new Date(now.getTime() + h * 3600 * 1000).toISOString();
  const morning8amDays = [1, 4, 5]; // Mon, Thu, Fri 08:00 早八

  const deadlines: DeadlineItem[] = [
    {
      id: "demo_ddl_cs2309",
      uid: "sjtu-demo-cs2309-lab3",
      title: "Lab 3: 并发内存分配器实验报告",
      courseCode: "CS2309",
      courseName: "问题求解与实践",
      dueAt: plusHours(22),
      url: "https://oc.sjtu.edu.cn",
      description: "提交实验源码压缩包与 PDF 测试报告",
      source: "canvas_demo",
      status: "active",
      delaStatusLabel: "未完成",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "demo_ddl_math1205",
      uid: "sjtu-demo-math1205-hw8",
      title: "第8周习题：特征值与二次型",
      courseCode: "MATH1205",
      courseName: "线性代数",
      dueAt: plusHours(42),
      url: "https://oc.sjtu.edu.cn",
      description: "完成第 1-6 题并整理矩阵对角化步骤",
      source: "canvas_demo",
      status: "parked",
      delaStatusLabel: "未完成",
      concreteNextStep: "明早 09:30 先完成第 2、3 题矩阵对角化",
      parkedSlot: "明早 09:30-10:15",
      sealedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "demo_ddl_phys1601",
      uid: "sjtu-demo-phys1601-hall",
      title: "霍尔效应测量与数据处理报告",
      courseCode: "PHYS1601",
      courseName: "大学物理实验",
      dueAt: plusHours(76),
      url: "https://oc.sjtu.edu.cn",
      description: "完成不确定度计算与拟合曲线",
      source: "canvas_demo",
      status: "active",
      delaStatusLabel: "未完成",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "demo_ddl_engl1204",
      uid: "sjtu-demo-engl1204-outline",
      title: "学术英语：Literature Review 提纲",
      courseCode: "ENGL1204",
      courseName: "学术英语",
      dueAt: plusHours(-6),
      url: "https://oc.sjtu.edu.cn",
      description: "已上传 Canvas 提纲文档",
      source: "canvas_demo",
      status: "done",
      delaStatusLabel: "已提交",
      completedAt: plusHours(-10),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const timetableLessons: TimetableLesson[] = [
    {
      id: "demo_lesson_mon_1",
      semester: "2026-2027-1",
      courseCode: "MATH1201",
      courseName: "高等数学 I",
      classroom: "上院 100",
      campus: "闵行",
      weekday: 1,
      startPeriod: 1,
      endPeriod: 2,
      periodsText: "1-2节",
      startTime: "08:00",
      endTime: "09:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
    {
      id: "demo_lesson_tue_3",
      semester: "2026-2027-1",
      courseCode: "MATH1205",
      courseName: "线性代数",
      classroom: "东上院 201",
      campus: "闵行",
      weekday: 2,
      startPeriod: 3,
      endPeriod: 4,
      periodsText: "3-4节",
      startTime: "10:00",
      endTime: "11:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
    {
      id: "demo_lesson_wed_7",
      semester: "2026-2027-1",
      courseCode: "PHYS1601",
      courseName: "大学物理实验",
      classroom: "物理实验中心 302",
      campus: "闵行",
      weekday: 3,
      startPeriod: 7,
      endPeriod: 8,
      periodsText: "7-8节",
      startTime: "14:00",
      endTime: "15:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
    {
      id: "demo_lesson_thu_1",
      semester: "2026-2027-1",
      courseCode: "CS2309",
      courseName: "问题求解与实践",
      classroom: "东中院 2-102",
      campus: "闵行",
      weekday: 4,
      startPeriod: 1,
      endPeriod: 2,
      periodsText: "1-2节",
      startTime: "08:00",
      endTime: "09:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
    {
      id: "demo_lesson_fri_1",
      semester: "2026-2027-1",
      courseCode: "ENGL1204",
      courseName: "学术英语",
      classroom: "东下院 305",
      campus: "闵行",
      weekday: 5,
      startPeriod: 1,
      endPeriod: 2,
      periodsText: "1-2节",
      startTime: "08:00",
      endTime: "09:40",
      weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    },
  ];

  // 7-day progression (oldest d-6 -> newest today):
  // Causes: rbp x3, ddl x2, phone x2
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
    // Intended bedtime 23:30 on eveDate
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
            taskTitle: "第8周习题：特征值与二次型",
            nextStep: "明早 09:30 先完成第 2、3 题矩阵对角化",
            tomorrowSlot: "明早 09:30-10:15",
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
      }),
      createdAt: wakeTime,
    });
  }

  return {
    deadlines,
    timetableLessons,
    sleepSessions: sleepSessions.sort((a, b) => b.sleepDate.localeCompare(a.sleepDate)),
    eveningShutdowns: eveningShutdowns.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    morningCheckins: morningCheckins.sort((a, b) => b.sleepDate.localeCompare(a.sleepDate)),
    morning8amDays,
  };
}
