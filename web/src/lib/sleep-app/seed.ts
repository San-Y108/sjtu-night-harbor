import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import { buildCalendarCellStatus, buildWakeSummaryFromRecord } from "./copy-engine";
import type { AppDdlItem, ReasonPreset, SleepAppState, SleepDayRecord } from "./types";

export function createDefaultReasonPresets(): ReasonPreset[] {
  return [
    {
      id: "ddl_rush",
      label: "赶 DDL 不得不熬夜",
      shortLabel: "赶 DDL",
      regretHint: "之前赶工通宵后第二天上课基本都在补觉，今晚写到收尾线就先保存去睡好吗？",
      actions: [
        {
          id: "ddl_save_mark",
          label: "23:00 保存文件，便利贴写明早第一步就合电脑",
          shortTag: "写明早第一步",
        },
        {
          id: "ddl_chunk_30m",
          label: "只收尾手头这一小段，绝不开启下一个章节",
          shortTag: "收尾当前段",
        },
        {
          id: "ddl_dawn_swap",
          label: "留一半明天早上 7:30 做，先上床保护精神",
          shortTag: "留明早再做",
        },
      ],
    },
    {
      id: "busy_phone",
      label: "太忙导致睡前想刷手机",
      shortLabel: "睡前刷手机",
      regretHint: "之前躺着越刷越清醒，闭眼已经凌晨一点多了，今晚把手机放远一点好吗？",
      actions: [
        {
          id: "phone_desk_charge",
          label: "上床前把手机放到书桌充电，只留闹钟",
          shortTag: "手机放书桌",
        },
        {
          id: "phone_10m_timer",
          label: "定 10 分钟桌面倒计时，响铃就息屏放下",
          shortTag: "10分钟息屏",
        },
        {
          id: "phone_grayscale",
          label: "把屏幕切到黑白灰度模式，减少继续点开的冲动",
          shortTag: "切灰度模式",
        },
      ],
    },
    {
      id: "low_mood",
      label: "心情不好",
      shortLabel: "心情低落",
      regretHint: "晚上越想事情情绪越容易往下走，睡一觉起来看，很多烦恼其实会小很多。",
      actions: [
        {
          id: "mood_write_close",
          label: "在备忘录写两句今天烦的事，写完合上交给明天",
          shortTag: "写两句合上",
        },
        {
          id: "mood_warm_wash",
          label: "去洗个热水脸或泡杯温水，慢慢钻进被窝",
          shortTag: "热水洗漱睡",
        },
        {
          id: "mood_audio_rest",
          label: "关灯听一段舒缓电台或雨声，不刷社交动态",
          shortTag: "关灯听轻音",
        },
      ],
    },
    {
      id: "depleted_revenge",
      label: "坚持太久心理资源不足的报复性熬夜",
      shortLabel: "报复性熬夜",
      regretHint: "之前报复性熬夜后第二天早上都会后悔，现在要不要早点收尾休息？",
      actions: [
        {
          id: "rep_hide_phone",
          label: "把手机收进抽屉或包里，给自己留 15 分钟发呆自由",
          shortTag: "收手机发呆",
        },
        {
          id: "rep_paper_book",
          label: "关大灯留床头小灯，翻三页轻松的纸质书就闭眼",
          shortTag: "翻三页纸书",
        },
        {
          id: "rep_permission",
          label: "告诉自己今天辛苦了，早睡 1 小时才是真正的回血奖励",
          shortTag: "早睡算奖励",
        },
      ],
    },
  ];
}

function shiftDate(dateStr: string, offsetDays: number): string {
  const ms = Date.parse(`${dateStr}T12:00:00+08:00`) + offsetDays * 24 * 3600 * 1000;
  return getShanghaiDateStr(new Date(ms));
}

function createMonthSeedDays(todayStr: string, presets: ReasonPreset[]): SleepDayRecord[] {
  const dayNum = Math.max(1, Number(todayStr.slice(8, 10)) || 6);
  const monthPrefix = todayStr.slice(0, 8);
  const records: SleepDayRecord[] = [];

  // Realistic campus sleep rhythm patterns across days prior to today
  const patterns: Array<{
    isEarlySleep: boolean;
    sleepQuality: "good" | "suboptimal";
    actionCompleted: boolean;
    reasonIdx: number;
    actionIdx: number;
    bedtime: string;
    wakeTime: string;
    wearable: SleepDayRecord["wearableSource"];
  }> = [
    { isEarlySleep: true, sleepQuality: "good", actionCompleted: true, reasonIdx: 1, actionIdx: 0, bedtime: "23:18", wakeTime: "07:25", wearable: "xiaomi_band" },
    { isEarlySleep: false, sleepQuality: "suboptimal", actionCompleted: true, reasonIdx: 0, actionIdx: 0, bedtime: "00:35", wakeTime: "07:48", wearable: "xiaomi_band" },
    { isEarlySleep: false, sleepQuality: "suboptimal", actionCompleted: false, reasonIdx: 3, actionIdx: 0, bedtime: "01:40", wakeTime: "08:15", wearable: "xiaomi_band" },
    { isEarlySleep: true, sleepQuality: "good", actionCompleted: true, reasonIdx: 1, actionIdx: 1, bedtime: "23:10", wakeTime: "07:20", wearable: "apple_watch" },
    { isEarlySleep: false, sleepQuality: "suboptimal", actionCompleted: true, reasonIdx: 3, actionIdx: 0, bedtime: "00:48", wakeTime: "07:55", wearable: "xiaomi_band" },
    { isEarlySleep: true, sleepQuality: "good", actionCompleted: true, reasonIdx: 2, actionIdx: 1, bedtime: "23:25", wakeTime: "07:32", wearable: "huawei_band" },
  ];

  // Fill from the 1st of current month up to yesterday (plus up to 5 prior-month days if early in month)
  const totalBack = Math.max(dayNum - 1, 6);
  for (let i = totalBack; i >= 1; i--) {
    const date = i < dayNum ? `${monthPrefix}${String(dayNum - i).padStart(2, "0")}` : shiftDate(todayStr, -i);
    const p = patterns[(totalBack - i) % patterns.length];
    const preset = presets[p.reasonIdx % presets.length];
    const action = preset.actions[p.actionIdx % preset.actions.length];
    const rec: SleepDayRecord = {
      date,
      bedtime: p.bedtime,
      wakeTime: p.wakeTime,
      isEarlySleep: p.isEarlySleep,
      sleepQuality: p.sleepQuality,
      wearableSource: p.wearable,
      reasonId: preset.id,
      actionId: action.id,
      actionLabel: action.label,
      actionShortTag: action.shortTag,
      actionCompleted: p.actionCompleted,
      statusNote: "",
    };
    rec.statusNote = buildCalendarCellStatus(rec);
    records.push(rec);
  }

  return records.sort((a, b) => a.date.localeCompare(b.date));
}

function createSeedDdls(now = new Date()): AppDdlItem[] {
  const baseMs = now.getTime();
  const makeDue = (daysAhead: number, hhmm: string) => {
    const dStr = getShanghaiDateStr(new Date(baseMs + daysAhead * 24 * 3600 * 1000));
    return new Date(`${dStr}T${hhmm}:00+08:00`).toISOString();
  };

  return [
    {
      id: "ddl_seed_1",
      uid: "canvas-seed-1",
      title: "CS3308 机器学习第 4 次编程实验",
      courseOrGroup: "CS3308 | Canvas",
      dueAt: makeDue(0, "23:59"),
      source: "canvas",
      completed: false,
      completedAt: null,
      scheduledToday: true,
    },
    {
      id: "ddl_seed_2",
      uid: "canvas-seed-2",
      title: "ICE2604 信号与系统习题集 07",
      courseOrGroup: "ICE2604 | Canvas",
      dueAt: makeDue(1, "20:00"),
      source: "canvas",
      completed: false,
      completedAt: null,
      scheduledToday: false,
    },
    {
      id: "ddl_seed_3",
      uid: "xiaomi-seed-3",
      title: "小组 Pre 大纲与分工核对",
      courseOrGroup: "小米待办",
      dueAt: makeDue(2, "18:00"),
      source: "xiaomi",
      completed: false,
      completedAt: null,
      scheduledToday: false,
    },
    {
      id: "ddl_seed_4",
      uid: "apple-seed-4",
      title: "包玉刚图书馆预约续借参考书",
      courseOrGroup: "苹果提醒事项",
      dueAt: makeDue(4, "21:30"),
      source: "apple",
      completed: false,
      completedAt: null,
      scheduledToday: false,
    },
    {
      id: "ddl_seed_5",
      uid: "canvas-seed-5",
      title: "工程伦理案例简报草稿",
      courseOrGroup: "MAR1002 | Canvas",
      dueAt: makeDue(6, "22:00"),
      source: "canvas",
      completed: false,
      completedAt: null,
      scheduledToday: false,
    },
  ];
}

export function createInitialSleepAppState(userId: string, now = new Date()): SleepAppState {
  const todayStr = getShanghaiDateStr(now);
  const presets = createDefaultReasonPresets();
  const calendarDays = createMonthSeedDays(todayStr, presets);
  const latestDay = calendarDays[calendarDays.length - 1];

  // Ensure latestDay demonstrates "sleep wasn't deep/early, but micro-action succeeded" empathy flow cleanly
  if (latestDay) {
    latestDay.isEarlySleep = false;
    latestDay.sleepQuality = "suboptimal";
    latestDay.wearableSource = "xiaomi_band";
    latestDay.actionId = "rep_hide_phone";
    latestDay.actionLabel = "把手机收进抽屉或包里，给自己留 15 分钟发呆自由";
    latestDay.actionShortTag = "把手机收起来";
    latestDay.actionCompleted = true;
    latestDay.statusNote = buildCalendarCellStatus(latestDay);
  }

  const defaultPreset = presets[3]; // 报复性熬夜
  const defaultAction = defaultPreset.actions[0];

  const state: SleepAppState = {
    userId,
    profile: {
      displayName: "交大同学",
      windDownTime: "23:00",
      targetBedtime: "23:30",
      wakeTimeTarget: "07:30",
      wearableBrand: "xiaomi_band",
      navScheme: "dots",
      theme: "warm",
      ddlDeleteOnComplete: false,
      isDemoData: true,
      pushChannels: {
        webPushEnabled: true,
        barkUrl: "",
        ntfyTopic: "",
      },
    },
    reasonPresets: presets,
    tonightPlan: {
      date: todayStr,
      reasonId: defaultPreset.id,
      actionId: defaultAction.id,
      actionLabel: defaultAction.label,
      actionShortTag: defaultAction.shortTag,
      completed: false,
      updatedAt: now.toISOString(),
      completedAt: null,
      snoozedUntil: null,
    },
    calendarDays,
    ddlItems: createSeedDdls(now),
    latestWakeEvent: buildWakeSummaryFromRecord(latestDay),
    updatedAt: now.toISOString(),
  };

  return state;
}

export function createFreshSleepAppState(
  userId: string,
  now = new Date(),
  preserveFrom?: SleepAppState,
): SleepAppState {
  const todayStr = getShanghaiDateStr(now);
  const presets = preserveFrom?.reasonPresets?.length
    ? preserveFrom.reasonPresets
    : createDefaultReasonPresets();
  const baseProfile = preserveFrom?.profile;
  const defaultPreset = presets[3] ?? presets[0];
  const defaultAction = defaultPreset.actions[0];

  return {
    userId,
    profile: {
      displayName: baseProfile?.displayName || "交大同学",
      windDownTime: baseProfile?.windDownTime || "23:00",
      targetBedtime: baseProfile?.targetBedtime || "23:30",
      wakeTimeTarget: baseProfile?.wakeTimeTarget || "07:30",
      wearableBrand: baseProfile?.wearableBrand || "xiaomi_band",
      navScheme: baseProfile?.navScheme || "dots",
      theme: baseProfile?.theme || "warm",
      ddlDeleteOnComplete: baseProfile?.ddlDeleteOnComplete ?? false,
      isDemoData: false,
      pushChannels: {
        webPushEnabled: baseProfile?.pushChannels?.webPushEnabled ?? true,
        barkUrl: baseProfile?.pushChannels?.barkUrl || "",
        ntfyTopic: baseProfile?.pushChannels?.ntfyTopic || "",
      },
    },
    reasonPresets: presets,
    tonightPlan: {
      date: todayStr,
      reasonId: defaultPreset.id,
      actionId: defaultAction.id,
      actionLabel: defaultAction.label,
      actionShortTag: defaultAction.shortTag,
      completed: false,
      updatedAt: now.toISOString(),
      completedAt: null,
      snoozedUntil: null,
    },
    calendarDays: [],
    ddlItems: [],
    latestWakeEvent: {
      date: todayStr,
      wakeTime: baseProfile?.wakeTimeTarget || "07:30",
      bedtime: baseProfile?.targetBedtime || "23:30",
      isEarlySleep: true,
      sleepQuality: "good",
      wearableSource: baseProfile?.wearableBrand || "xiaomi_band",
      sourceDeviceLabel: "准备就绪",
      yesterdayActionLabel: defaultAction.label,
      yesterdayActionCompleted: true,
      headline: "第一晚先做一件轻松小事就够了",
      supportingCopy:
        "不用急着填完所有设置，今晚只选好一个你能顺利完成的小动作，明早醒来我会记住你的这一次努力。",
      achievementTag: "准备开始",
    },
    updatedAt: now.toISOString(),
  };
}
