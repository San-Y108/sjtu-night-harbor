import { tChoice } from "./i18n";
import { generatePacingAdvice, getShanghaiDateStr, getShanghaiHourMinute } from "./sleep-metrics";
import type {
  CaffeineLogEntry,
  DailyLifestyleTag,
  DeadlineItem,
  DemoPersonaKey,
  EveningShutdownLog,
  Locale,
  MorningCheckinLog,
  NormalizedSleepSession,
  RootCauseTag,
  SelfExperiment,
  TimetableLesson,
} from "./types";

export interface Sjtu7DayShowcaseDataset {
  preset: DemoPersonaKey;
  profileOverrides: {
    demoPersona: DemoPersonaKey;
    targetBedtime: string;
    wakeTimeTarget: string;
    chronotype: "early" | "intermediate" | "evening";
    morning8amDays: number[];
    meTimeMinutes: number;
  };
  deadlines: DeadlineItem[];
  timetableLessons: TimetableLesson[];
  sleepSessions: NormalizedSleepSession[];
  eveningShutdowns: EveningShutdownLog[];
  morningCheckins: MorningCheckinLog[];
  caffeineLogs: CaffeineLogEntry[];
  experiments: SelfExperiment[];
  morningDaylightDates: string[];
  morning8amDays: number[];
}

interface DayConfig {
  offset: number;
  delayMin: number;
  totalSleepMin: number;
  solMin: number;
  sqsScore: number;
  energy: 1 | 2 | 3 | 4 | 5;
  causeTag: RootCauseTag;
  tags?: DailyLifestyleTag[];
  watch?: {
    deepMin: number;
    coreMin: number;
    remMin: number;
    awakeMin: number;
    hrv: number;
    rhr: number;
  };
  shutdown?: boolean;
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

function buildIntendedBedtimeIso(
  eveDate: string,
  sleepDate: string,
  targetBedtime: string,
): string {
  const hour = Number(targetBedtime.split(":")[0]);
  const anchorDate = Number.isFinite(hour) && hour < 12 ? sleepDate : eveDate;
  return buildShanghaiIso(anchorDate, targetBedtime);
}

export function normalizeDemoPersona(raw: unknown): DemoPersonaKey {
  if (raw === "rbp_night_owl" || raw === "steady_recovery") return raw;
  return "ddl_sprinter";
}

/**
 * Build a 7-day SJTU student showcase dataset across 3 switchable personas:
 * - ddl_sprinter ("赶 DDL 工科肝帝")
 * - rbp_night_owl ("报复性熬夜夜猫子")
 * - steady_recovery ("稳态恢复示范")
 */
export function buildSjtu7DayShowcase(
  now = new Date(),
  locale: Locale = "zh",
  presetInput: DemoPersonaKey = "ddl_sprinter",
): Sjtu7DayShowcaseDataset {
  const preset = normalizeDemoPersona(presetInput);
  const nowIso = now.toISOString();
  const todayStr = getShanghaiDateStr(now);
  const plusHours = (h: number) => new Date(now.getTime() + h * 3600 * 1000).toISOString();

  const campus = tChoice(locale, "闵行", "Minhang");
  const baseLessons: TimetableLesson[] = [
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
      id: "demo_lesson_wed_1",
      semester: "2026-2027-1",
      courseCode: "ECE3102",
      courseName: tChoice(locale, "信号与系统", "Signals & Systems"),
      classroom: tChoice(locale, "电信群楼 3-204", "SEIEE 3-204"),
      campus,
      weekday: 3,
      startPeriod: 1,
      endPeriod: 2,
      periodsText: tChoice(locale, "1-2节", "P1–2"),
      startTime: "08:00",
      endTime: "09:40",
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

  let profileOverrides: Sjtu7DayShowcaseDataset["profileOverrides"];
  let deadlines: DeadlineItem[];
  let dayConfigs: DayConfig[];
  let caffeineLogs: CaffeineLogEntry[];
  let experiments: SelfExperiment[] = [];
  let morningDaylightDates: string[] = [];

  if (preset === "rbp_night_owl") {
    profileOverrides = {
      demoPersona: "rbp_night_owl",
      targetBedtime: "00:15",
      wakeTimeTarget: "08:15",
      chronotype: "evening",
      morning8amDays: [1, 4],
      meTimeMinutes: 20,
    };

    deadlines = [
      {
        id: "demo_ddl_cs2309",
        uid: "sjtu-demo-cs2309-lab3",
        title: tChoice(locale, "软件工程：模块接口设计稿", "Software Eng: Module Interface Draft"),
        courseCode: "SE2321",
        courseName: tChoice(locale, "软件工程基础", "Software Engineering"),
        dueAt: plusHours(34),
        url: "https://oc.sjtu.edu.cn",
        description: tChoice(locale, "整理 API 接口草图与交互说明", "Organize API draft and interaction notes"),
        source: "canvas_demo",
        status: "parked",
        delaStatusLabel: tChoice(locale, "未完成", "Pending"),
        concreteNextStep: tChoice(
          locale,
          "明早 10:15 先画完 2 个核心页面流程图",
          "At 10:15 tomorrow, sketch the 2 core flow diagrams first",
        ),
        parkedSlot: tChoice(locale, "明早 10:15-11:15", "Tomorrow 10:15–11:15"),
        sealedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "demo_ddl_engl1204",
        uid: "sjtu-demo-engl1204-outline",
        title: tChoice(locale, "学术英语：Discussion 反思短文", "Academic English: Reflection Essay"),
        courseCode: "ENGL1204",
        courseName: tChoice(locale, "学术英语", "Academic English"),
        dueAt: plusHours(60),
        url: "https://oc.sjtu.edu.cn",
        source: "canvas_demo",
        status: "active",
        delaStatusLabel: tChoice(locale, "未完成", "Pending"),
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];

    caffeineLogs = [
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

    // Assign weekend late catch-ups to actual Saturday & Sunday mornings so Social Jetlag >= 135m any day of the week
    const weekdayTemplates: Array<Omit<DayConfig, "offset">> = [
      { delayMin: 55, totalSleepMin: 390, solMin: 24, sqsScore: 6.0, energy: 2, causeTag: "rbp", tags: ["screen_in_bed"] },
      { delayMin: 68, totalSleepMin: 378, solMin: 30, sqsScore: 5.5, energy: 2, causeTag: "phone", tags: ["screen_in_bed", "dorm_noise"] },
      {
        delayMin: 52,
        totalSleepMin: 402,
        solMin: 22,
        sqsScore: 6.5,
        energy: 3,
        causeTag: "rbp",
        tags: ["screen_in_bed"],
        watch: { deepMin: 82, coreMin: 220, remMin: 100, awakeMin: 14, hrv: 51, rhr: 58 },
      },
      { delayMin: 48, totalSleepMin: 408, solMin: 25, sqsScore: 6.5, energy: 3, causeTag: "phone", shutdown: true, tags: ["caffeine_late", "screen_in_bed"] },
      {
        delayMin: 40,
        totalSleepMin: 414,
        solMin: 28,
        sqsScore: 6.5,
        energy: 3,
        causeTag: "rbp",
        shutdown: true,
        tags: ["screen_in_bed"],
        watch: { deepMin: 88, coreMin: 224, remMin: 102, awakeMin: 14, hrv: 53, rhr: 58 },
      },
    ];
    let wkIdx = 0;
    dayConfigs = [];
    for (let offset = -6; offset <= 0; offset++) {
      const sleepDate = shiftDaysDateStr(now, offset);
      const { dayOfWeek } = getShanghaiHourMinute(new Date(`${sleepDate}T08:00:00+08:00`));
      if (dayOfWeek === 6) {
        // Sat morning: ~02:00 sleep -> ~11:45 wake (mid-sleep ~06:52)
        dayConfigs.push({
          offset,
          delayMin: 105,
          totalSleepMin: 565,
          solMin: 20,
          sqsScore: 7.5,
          energy: 4,
          causeTag: "rbp",
          tags: ["screen_in_bed"],
        });
      } else if (dayOfWeek === 0) {
        // Sun morning: ~01:50 sleep -> ~11:30 wake (mid-sleep ~06:40)
        dayConfigs.push({
          offset,
          delayMin: 95,
          totalSleepMin: 552,
          solMin: 28,
          sqsScore: 7.0,
          energy: 3,
          causeTag: "phone",
          tags: ["screen_in_bed"],
          watch: { deepMin: 102, coreMin: 310, remMin: 140, awakeMin: 16, hrv: 53, rhr: 58 },
        });
      } else {
        const tpl = weekdayTemplates[wkIdx % weekdayTemplates.length];
        wkIdx++;
        dayConfigs.push({ offset, ...tpl });
      }
    }
  } else if (preset === "steady_recovery") {
    profileOverrides = {
      demoPersona: "steady_recovery",
      targetBedtime: "23:30",
      wakeTimeTarget: "07:30",
      chronotype: "intermediate",
      morning8amDays: [1, 2, 4],
      meTimeMinutes: 15,
    };

    deadlines = [
      {
        id: "demo_ddl_math1205",
        uid: "sjtu-demo-math1205-hw8",
        title: tChoice(locale, "线性代数：第8周例题整理", "Linear Algebra: Week 8 Review"),
        courseCode: "MATH1205",
        courseName: tChoice(locale, "线性代数", "Linear Algebra"),
        dueAt: plusHours(46),
        url: "https://oc.sjtu.edu.cn",
        source: "canvas_demo",
        status: "parked",
        delaStatusLabel: tChoice(locale, "未完成", "Pending"),
        concreteNextStep: tChoice(
          locale,
          "明早 09:30 完成特征值第 2–3 题",
          "Finish eigenvalue problems 2–3 at 09:30 tomorrow",
        ),
        parkedSlot: tChoice(locale, "明早 09:30-10:15", "Tomorrow 09:30–10:15"),
        sealedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "demo_ddl_engl1204",
        uid: "sjtu-demo-engl1204-outline",
        title: tChoice(locale, "学术英语：Literature Review 提纲", "Academic English: Literature Review Outline"),
        courseCode: "ENGL1204",
        courseName: tChoice(locale, "学术英语", "Academic English"),
        dueAt: plusHours(-6),
        url: "https://oc.sjtu.edu.cn",
        source: "canvas_demo",
        status: "done",
        delaStatusLabel: tChoice(locale, "已提交", "Submitted"),
        completedAt: plusHours(-10),
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];

    caffeineLogs = [
      {
        id: "demo_caf_early_americano",
        date: todayStr,
        timeHHmm: "13:00",
        mg: 110,
        presetKey: "americano",
        labelZh: "手冲美式（15:00 前）",
        labelEn: "Americano (Before 15:00)",
        createdAt: buildShanghaiIso(todayStr, "13:00"),
      },
    ];

    dayConfigs = [
      { offset: -6, delayMin: 28, totalSleepMin: 444, solMin: 18, sqsScore: 6.8, energy: 3, causeTag: "rbp", tags: ["caffeine_late"] },
      { offset: -5, delayMin: 18, totalSleepMin: 450, solMin: 15, sqsScore: 7.2, energy: 4, causeTag: "ddl", shutdown: true, tags: ["caffeine_late"] },
      {
        offset: -4,
        delayMin: 6,
        totalSleepMin: 462,
        solMin: 12,
        sqsScore: 8.0,
        energy: 4,
        causeTag: "phone",
        shutdown: true,
        tags: ["afternoon_nap", "morning_daylight"],
        watch: { deepMin: 96, coreMin: 248, remMin: 110, awakeMin: 14, hrv: 54, rhr: 57 },
      },
      { offset: -3, delayMin: 2, totalSleepMin: 474, solMin: 11, sqsScore: 8.3, energy: 4, causeTag: "rbp", shutdown: true, tags: ["morning_daylight"] },
      {
        offset: -2,
        delayMin: 0,
        totalSleepMin: 480,
        solMin: 10,
        sqsScore: 8.6,
        energy: 5,
        causeTag: "ddl",
        shutdown: true,
        tags: ["afternoon_nap", "morning_daylight"],
        watch: { deepMin: 104, coreMin: 252, remMin: 112, awakeMin: 12, hrv: 58, rhr: 55 },
      },
      { offset: -1, delayMin: -4, totalSleepMin: 486, solMin: 9, sqsScore: 8.8, energy: 5, causeTag: "rbp", shutdown: true, tags: ["morning_daylight"] },
      {
        offset: 0,
        delayMin: -2,
        totalSleepMin: 480,
        solMin: 9,
        sqsScore: 9.0,
        energy: 5,
        causeTag: "phone",
        shutdown: true,
        tags: ["morning_daylight"],
        watch: { deepMin: 108, coreMin: 246, remMin: 114, awakeMin: 12, hrv: 61, rhr: 54 },
      },
    ];

    morningDaylightDates = [-4, -3, -2, -1, 0].map((offset) => shiftDaysDateStr(now, offset));

    experiments = [
      {
        id: "demo_exp_no_caffeine_15",
        presetKey: "no_caffeine_15",
        titleZh: "15:00 后不喝咖啡因",
        titleEn: "No Caffeine After 15:00",
        hypothesisZh: "把最后一口咖啡因提前到 15:00 前，观察入睡用时与夜里停泊推迟是否改善。",
        hypothesisEn: "Keep your last caffeinated drink before 15:00 and observe if falling asleep gets faster and earlier.",
        targetDays: 7,
        startDate: shiftDaysDateStr(now, -6),
        active: true,
        logs: [-6, -5, -4, -3, -2, -1, 0].map((offset) => ({
          date: shiftDaysDateStr(now, offset),
          adhered: offset >= -4,
        })),
      },
    ];
  } else {
    // Default: ddl_sprinter ("赶 DDL 工科肝帝" / "STEM DDL Sprinter")
    profileOverrides = {
      demoPersona: "ddl_sprinter",
      targetBedtime: "23:30",
      wakeTimeTarget: "07:30",
      chronotype: "intermediate",
      morning8amDays: [1, 3, 4, 5],
      meTimeMinutes: 15,
    };

    deadlines = [
      {
        id: "demo_ddl_cs2309",
        uid: "sjtu-demo-cs2309-lab3",
        title: tChoice(locale, "Lab 3: 并发内存分配器实验报告", "Lab 3: Concurrent Memory Allocator Report"),
        courseCode: "CS2309",
        courseName: tChoice(locale, "问题求解与实践", "Problem Solving & Practice"),
        dueAt: plusHours(20),
        url: "https://oc.sjtu.edu.cn",
        description: tChoice(locale, "提交实验源码压缩包与 PDF 基准报告", "Submit source archive and PDF benchmark report"),
        source: "canvas_demo",
        status: "active",
        delaStatusLabel: tChoice(locale, "未完成", "Pending"),
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "demo_ddl_ece3102",
        uid: "sjtu-demo-ece3102-fft",
        title: tChoice(locale, "信号与系统：FFT 谱分析仿真", "Signals & Systems: FFT Spectrum Lab"),
        courseCode: "ECE3102",
        courseName: tChoice(locale, "信号与系统", "Signals & Systems"),
        dueAt: plusHours(42),
        url: "https://oc.sjtu.edu.cn",
        description: tChoice(locale, "完成采样混叠对比图与分析", "Complete aliasing comparison plots and analysis"),
        source: "canvas_demo",
        status: "parked",
        delaStatusLabel: tChoice(locale, "未完成", "Pending"),
        concreteNextStep: tChoice(
          locale,
          "明早 10:00 先跑通 MATLAB 采样脚本",
          "At 10:00 tomorrow, run the MATLAB sampling script first",
        ),
        parkedSlot: tChoice(locale, "明早 10:00-11:00", "Tomorrow 10:00–11:00"),
        sealedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "demo_ddl_math2104",
        uid: "sjtu-demo-math2104-prob",
        title: tChoice(locale, "概率统计：第7章假设检验习题", "Probability: Ch. 7 Hypothesis Testing Set"),
        courseCode: "MATH2104",
        courseName: tChoice(locale, "概率与统计", "Probability & Statistics"),
        dueAt: buildShanghaiIso(shiftDaysDateStr(now, 4), "23:59"),
        url: "https://oc.sjtu.edu.cn",
        description: tChoice(locale, "完成第 1–6 题推导", "Finish derivations for problems 1–6"),
        source: "canvas_demo",
        status: "active",
        delaStatusLabel: tChoice(locale, "未完成", "Pending"),
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "demo_ddl_cs3312",
        uid: "sjtu-demo-cs3312-net",
        title: tChoice(locale, "计算机网络：可靠传输协议实验", "Computer Networks: Reliable Transport Lab"),
        courseCode: "CS3312",
        courseName: tChoice(locale, "计算机网络", "Computer Networks"),
        dueAt: buildShanghaiIso(shiftDaysDateStr(now, 4), "22:00"),
        url: "https://oc.sjtu.edu.cn",
        description: tChoice(locale, "提交滑动窗口抓包报告", "Submit sliding-window packet trace report"),
        source: "canvas_demo",
        status: "active",
        delaStatusLabel: tChoice(locale, "未完成", "Pending"),
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: "demo_ddl_engl1204",
        uid: "sjtu-demo-engl1204-outline",
        title: tChoice(locale, "学术英语：Literature Review 提纲", "Academic English: Literature Review Outline"),
        courseCode: "ENGL1204",
        courseName: tChoice(locale, "学术英语", "Academic English"),
        dueAt: plusHours(-6),
        url: "https://oc.sjtu.edu.cn",
        description: tChoice(locale, "已上传 Canvas 提纲文档", "Outline uploaded to Canvas"),
        source: "canvas_demo",
        status: "done",
        delaStatusLabel: tChoice(locale, "已提交", "Submitted"),
        completedAt: plusHours(-10),
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];

    // 140 + 65 = 205mg (aligns with Suite 12 & highlights afternoon caffeine impact)
    caffeineLogs = [
      {
        id: "demo_caf_americano",
        date: todayStr,
        timeHHmm: "10:15",
        mg: 140,
        presetKey: "americano",
        labelZh: "冰美式咖啡",
        labelEn: "Iced Americano",
        createdAt: buildShanghaiIso(todayStr, "10:15"),
      },
      {
        id: "demo_caf_milk_tea",
        date: todayStr,
        timeHHmm: "16:15",
        mg: 65,
        presetKey: "milk_tea",
        labelZh: "霸王茶姬 / 奶茶",
        labelEn: "Milk Tea",
        createdAt: buildShanghaiIso(todayStr, "16:15"),
      },
    ];

    dayConfigs = [
      {
        offset: -6,
        delayMin: 68,
        totalSleepMin: 330,
        solMin: 34,
        sqsScore: 4.5,
        energy: 2,
        causeTag: "ddl",
        tags: ["high_stress"],
        watch: { deepMin: 52, coreMin: 198, remMin: 60, awakeMin: 20, hrv: 48, rhr: 61 },
      },
      { offset: -5, delayMin: 82, totalSleepMin: 312, solMin: 38, sqsScore: 4.0, energy: 1, causeTag: "ddl", tags: ["high_stress", "caffeine_late"] },
      { offset: -4, delayMin: 55, totalSleepMin: 354, solMin: 28, sqsScore: 5.5, energy: 2, causeTag: "phone", tags: ["screen_in_bed"] },
      {
        offset: -3,
        delayMin: 70,
        totalSleepMin: 336,
        solMin: 30,
        sqsScore: 5.0,
        energy: 2,
        causeTag: "ddl",
        shutdown: true,
        tags: ["high_stress"],
        watch: { deepMin: 60, coreMin: 200, remMin: 60, awakeMin: 16, hrv: 42, rhr: 64 },
      },
      { offset: -2, delayMin: 42, totalSleepMin: 384, solMin: 22, sqsScore: 6.5, energy: 3, causeTag: "ddl", shutdown: true, tags: ["caffeine_late"] },
      { offset: -1, delayMin: 30, totalSleepMin: 420, solMin: 18, sqsScore: 7.0, energy: 3, causeTag: "rbp", tags: ["afternoon_nap"] },
      {
        offset: 0,
        delayMin: 25,
        totalSleepMin: 396,
        solMin: 16,
        sqsScore: 7.2,
        energy: 3,
        causeTag: "ddl",
        shutdown: true,
        tags: ["high_stress", "caffeine_late"],
        watch: { deepMin: 70, coreMin: 226, remMin: 82, awakeMin: 18, hrv: 38, rhr: 66 },
      },
    ];
  }

  const sleepSessions: NormalizedSleepSession[] = [];
  const eveningShutdowns: EveningShutdownLog[] = [];
  const morningCheckins: MorningCheckinLog[] = [];

  for (const cfg of dayConfigs) {
    const sleepDate = shiftDaysDateStr(now, cfg.offset);
    const eveDate = prevDateStr(sleepDate);
    const intendedIso = buildIntendedBedtimeIso(eveDate, sleepDate, profileOverrides.targetBedtime);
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
      const parkedDdl = deadlines.find((d) => d.status === "parked") ?? deadlines[0];
      eveningShutdowns.push({
        id: `demo_shd_${sleepDate}`,
        eveningDate: eveDate,
        sleepDate,
        meTimeBudgetMin: profileOverrides.meTimeMinutes,
        meTimeCompleted: true,
        parkedDeadlineIds: parkedDdl ? [parkedDdl.id] : [],
        concreteNextSteps: parkedDdl
          ? [
              {
                deadlineId: parkedDdl.id,
                taskTitle: parkedDdl.title,
                nextStep:
                  parkedDdl.concreteNextStep ??
                  tChoice(locale, "明早 09:30 先推进前 15 分钟", "Start with 15 min at 09:30 tomorrow"),
                tomorrowSlot:
                  parkedDdl.parkedSlot ??
                  tChoice(locale, "明早 09:30-10:15", "Tomorrow 09:30–10:15"),
              },
            ]
          : [],
        cardSealed: true,
        causeTag: cfg.causeTag,
        tags: cfg.tags,
        lateNightRecoveryUsed: false,
        mindfulPauseAbortedCount: cfg.causeTag === "phone" ? 2 : 1,
        bedtimeProxyAt: actualBedtime,
        createdAt: actualBedtime,
      });
    }

    const { dayOfWeek } = getShanghaiHourMinute(wakeTime);
    const has8am = profileOverrides.morning8amDays.includes(dayOfWeek);
    const firstClass =
      baseLessons.find((l) => l.weekday === (dayOfWeek === 0 ? 7 : dayOfWeek)) ?? null;

    morningCheckins.push({
      id: `demo_chk_${sleepDate}`,
      sleepDate,
      intendedBedtime: profileOverrides.targetBedtime,
      actualBedtime,
      wakeTime,
      sleepOnsetLatencyMin: cfg.solMin,
      totalSleepMin: cfg.totalSleepMin,
      sqsScore: cfg.sqsScore,
      morningEnergy: cfg.energy,
      causeTag: cfg.causeTag,
      tags: cfg.tags,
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

  return {
    preset,
    profileOverrides,
    deadlines,
    timetableLessons: baseLessons,
    sleepSessions: sleepSessions.sort((a, b) => b.sleepDate.localeCompare(a.sleepDate)),
    eveningShutdowns: eveningShutdowns.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    morningCheckins: morningCheckins.sort((a, b) => b.sleepDate.localeCompare(a.sleepDate)),
    caffeineLogs,
    experiments,
    morningDaylightDates,
    morning8amDays: profileOverrides.morning8amDays,
  };
}
