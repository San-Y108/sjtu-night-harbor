import { getShanghaiDateStr, getShanghaiHourMinute } from "@/lib/sleep-metrics";
import { isCourse, mergeCampusTodos } from "./campus-todos";
import { needsReview } from "./import-review";
import {
  computeAdaptiveSleepWindow,
  computePersonalBodyFeelProof,
  evaluateMicroPsychRouting,
  getSleepCycleDateStr,
} from "./psychology-loop";
import type {
  AppDdlItem,
  BedtimeCompanionNotification,
  DdlNudgeNotification,
  ExperienceBlockerId,
  MorningPlanPromptNotification,
  MorningWakeNotification,
  PersonalBodyFeelProof,
  ReasonPreset,
  SleepAppNotificationsBundle,
  SleepAppState,
  SleepDayRecord,
  StayUpReasonId,
  TonightPlan,
  WakeEventSummary,
  WearableSource,
} from "./types";

export const BLOCKER_TO_REASON_MAP: Record<ExperienceBlockerId, StayUpReasonId> = {
  ddl_sudden: "ddl_rush",
  phone_hook: "busy_phone",
  dorm_or_mood: "low_mood",
  revenge_play: "depleted_revenge",
};

export const BLOCKER_LABELS: Record<ExperienceBlockerId, string> = {
  ddl_sudden: "突发 DDL 赶工",
  phone_hook: "手机停不下来",
  dorm_or_mood: "心情或宿舍影响",
  revenge_play: "就想再多玩一会儿",
};

export const WEARABLE_LABELS: Record<WearableSource, string> = {
  apple_watch: "Apple Watch",
  xiaomi_band: "小米手环",
  huawei_band: "华为手环",
  phone_wakeup: "手机起床感知",
};

export function formatWearableLabel(source: WearableSource): string {
  return WEARABLE_LABELS[source] || "手表手环";
}

const PUSH_CHANNEL_LABELS: Record<string, string> = {
  browser_pwa: "当前设备弹窗",
  bark: "苹果 Bark",
  ntfy: "全端 ntfy",
  preview: "站内预览",
  silent_backoff: "静默退避保护",
};

export function formatPushChannelLabel(channel: string): string {
  return PUSH_CHANNEL_LABELS[channel] || "设备提醒";
}

export function buildCalendarCellStatus(record: Pick<SleepDayRecord, "actionCompleted">): string {
  return record.actionCompleted ? "已完成" : "我们又积累了一次经验";
}

export function buildCalendarCellShortStatus(
  record: Pick<SleepDayRecord, "actionCompleted">,
): string {
  return record.actionCompleted ? "已完成" : "经验";
}

export function buildMorningWakeMessage(record: SleepDayRecord): MorningWakeNotification {
  const sourceLabel = formatWearableLabel(record.wearableSource);

  if (record.sleepQuality === "good") {
    const extraEffort = record.actionCompleted
      ? `昨晚也顺利做到了「${record.actionLabel}」，`
      : "";
    return {
      title: `早安，昨晚睡得很好`,
      body: `昨晚睡得很好，给你点个赞。${extraEffort}今天按自己的节奏来就好。`,
      badgeText: "我已经做到了",
      sourceLabel,
      tone: "praise_sleep",
    };
  }

  if (record.actionCompleted) {
    return {
      title: `恭喜你，昨晚做到了`,
      body: `恭喜你昨晚完成了「${record.actionLabel}」的小动作。虽然昨晚睡得偏晚或不够沉，但你愿意在睡前为自己收个尾，已经很棒了。`,
      badgeText: "我已经做到了",
      sourceLabel,
      tone: "praise_effort",
    };
  }

  return {
    title: `早安，今天也继续加油`,
    body: `昨晚睡得比较晚，没关系，我们又积累了一次经验。昨晚尝试过准备睡前动作也是我自己的努力，今天不着急。`,
    badgeText: "经验 +1",
    sourceLabel,
    tone: "experience",
  };
}

export function buildWakeSummaryFromRecord(record: SleepDayRecord): WakeEventSummary {
  const msg = buildMorningWakeMessage(record);
  return {
    date: record.date,
    wakeTime: record.wakeTime,
    bedtime: record.bedtime,
    isEarlySleep: record.isEarlySleep,
    sleepQuality: record.sleepQuality,
    wearableSource: record.wearableSource,
    sourceDeviceLabel: formatWearableLabel(record.wearableSource),
    yesterdayActionLabel: record.actionLabel,
    yesterdayActionCompleted: record.actionCompleted,
    headline: msg.title,
    supportingCopy: msg.body,
    achievementTag: msg.badgeText,
    morningEnergy: record.morningEnergy ?? null,
  };
}

export function formatDueRelativeLabel(dueAtIso: string, now = new Date()): string {
  const dueMs = Date.parse(dueAtIso);
  if (!Number.isFinite(dueMs)) return "近期";
  const nowDate = getShanghaiDateStr(now);
  const dueDate = getShanghaiDateStr(new Date(dueMs));
  const { hour, minute } = getShanghaiHourMinute(new Date(dueMs));
  const hhmm = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  const dayDiff = Math.round(
    (Date.parse(`${dueDate}T00:00:00+08:00`) - Date.parse(`${nowDate}T00:00:00+08:00`)) /
      (24 * 3600 * 1000),
  );
  if (dayDiff <= 0) return `今天 ${hhmm}`;
  if (dayDiff === 1) return `明天 ${hhmm}`;
  if (dayDiff === 2) return `后天 ${hhmm}`;
  return `${dueDate.slice(5)} ${hhmm}`;
}

export function buildDdlProactivePrompt(
  ddlItems: AppDdlItem[],
  now = new Date(),
): DdlNudgeNotification {
  const nowMs = now.getTime();
  const horizonMs = nowMs + 7 * 24 * 3600 * 1000;
  const cycleDate = getSleepCycleDateStr(now);

  const eligibleItems = ddlItems.filter(
    (item) => !item.hidden && item.sourceMissing !== true && !isCourse(item) && !needsReview(item),
  );

  // Gently wake up any unfinished item that the user parked for this morning
  const morningParked = eligibleItems
    .filter(
      (item) =>
        !item.completed &&
        item.parkedForMorningDate === cycleDate &&
        item.parkedFromCycleDate !== cycleDate,
    )
    .map((item) => {
      const parsed = Date.parse(item.dueAt || item.startsAt || "");
      return { item, dueMs: Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER };
    })
    .sort((a, b) => a.dueMs - b.dueMs);

  if (morningParked.length > 0) {
    const parked = morningParked[0].item;
    const dueLabel = formatDueRelativeLabel(parked.dueAt || parked.startsAt || "", now);
    return {
      hasUrgent: true,
      title: "昨晚留到今早的待办，今天顺手推进一点",
      body: `昨晚留到今早的「${parked.title}」，今天白天顺手推进一点就好（${dueLabel} 截止）。`,
      ddlId: parked.id,
      ddlTitle: parked.title,
      dueLabel,
      isMorningParkedReminder: true,
    };
  }

  // Exclude items already parked tonight so the user can wind down without nagging
  const urgentUnscheduled = eligibleItems
    .filter(
      (item) =>
        !item.completed &&
        !item.scheduledToday &&
        item.parkedFromCycleDate !== cycleDate,
    )
    .map((item) => ({ item, dueMs: Date.parse(item.dueAt || item.startsAt || "") }))
    .filter(({ dueMs }) => Number.isFinite(dueMs) && dueMs >= nowMs - 6 * 3600 * 1000 && dueMs <= horizonMs)
    .sort((a, b) => a.dueMs - b.dueMs);

  if (urgentUnscheduled.length === 0) {
    return {
      hasUrgent: false,
      title: "近期 DDL 节奏挺稳",
      body: "这两天没有漏排期的紧急 DDL，今天可以放心照着自己的步调走。",
      ddlId: null,
      ddlTitle: null,
      dueLabel: null,
      isMorningParkedReminder: false,
    };
  }

  const nearest = urgentUnscheduled[0].item;
  const dueLabel = formatDueRelativeLabel(nearest.dueAt, now);

  return {
    hasUrgent: true,
    title: "DDL 快到了，要不要先安排做这个事情？",
    body: `「${nearest.title}」在 ${dueLabel} 截止。现在先抽出半小时开个头，今晚就不用硬熬着赶工了。`,
    ddlId: nearest.id,
    ddlTitle: nearest.title,
    dueLabel,
    isMorningParkedReminder: false,
  };
}

export function buildBedtimeCompanionCopy(
  tonightPlan: TonightPlan,
  presets: ReasonPreset[],
  windDownTime: string,
  channelsSummary: string,
  hasRecentLateNight = true,
  personalProof?: PersonalBodyFeelProof,
): BedtimeCompanionNotification {
  const matchedPreset = presets.find((p) => p.id === tonightPlan.reasonId) ?? presets[0];
  const reasonLabel = matchedPreset ? matchedPreset.label : "晚上容易晚睡的情况";
  const baseRegretLine = hasRecentLateNight
    ? matchedPreset?.regretHint ||
      "今晚状态变了也没关系，先留 20 分钟放松、做完小动作，或者先积累经验都由你决定。"
    : "这几天作息稳住了不少，现在放下手头的事，明天早上会轻松很多。";

  const personalProofEcho =
    personalProof?.hasEnoughData === true &&
    personalProof.goodHabitFreshPct !== null &&
    personalProof.baselineFreshPct !== null &&
    personalProof.goodHabitFreshPct > personalProof.baselineFreshPct
      ? `你记下的体感里，早收尾次日 ${personalProof.goodHabitFreshPct}% 清爽，未收尾晚睡次日 ${personalProof.baselineFreshPct}% 清爽。`
      : null;

  const regretLine = personalProofEcho
    ? `${baseRegretLine} ${personalProofEcho}`
    : baseRegretLine;

  return {
    title: "我们一起来完成今晚最后的收尾动作吧",
    actionLabel: tonightPlan.actionLabel,
    reasonLabel,
    wishLine: `你早上希望今晚可以做到「${tonightPlan.actionLabel}」，要不要帮自己完成这个心愿？`,
    regretLine,
    personalProofEcho,
    windDownTime,
    channelsSummary,
  };
}

export function buildAllDailyNotifications(
  state: SleepAppState,
  now = new Date(),
): SleepAppNotificationsBundle {
  const morningSourceRecord: SleepDayRecord = {
    date: state.latestWakeEvent.date,
    bedtime: state.latestWakeEvent.bedtime,
    wakeTime: state.latestWakeEvent.wakeTime,
    isEarlySleep: state.latestWakeEvent.isEarlySleep,
    sleepQuality: state.latestWakeEvent.sleepQuality,
    wearableSource: state.latestWakeEvent.wearableSource,
    reasonId: state.tonightPlan.reasonId,
    actionId: state.tonightPlan.actionId,
    actionLabel: state.latestWakeEvent.yesterdayActionLabel,
    actionShortTag: state.latestWakeEvent.yesterdayActionLabel.slice(0, 6),
    actionCompleted: state.latestWakeEvent.yesterdayActionCompleted,
    statusNote: "",
  };

  const morningWake = buildMorningWakeMessage(morningSourceRecord);

  const recentRecords = state.calendarDays.slice(-5);
  const latestBlocker = [...recentRecords]
    .reverse()
    .find((d) => !d.actionCompleted && d.experienceBlocker)?.experienceBlocker;
  const adaptedFromBlockerLabel = latestBlocker ? BLOCKER_LABELS[latestBlocker] : null;
  const hasRecentLateNight =
    recentRecords.length === 0 || recentRecords.some((d) => !d.isEarlySleep);

  const morningPlanPrompt: MorningPlanPromptNotification = {
    title: "早上好，花 5 秒点一下今晚的防熬夜小动作",
    body: adaptedFromBlockerLabel
      ? `根据上次记下的「${adaptedFromBlockerLabel}」，已把对应小动作放在最前面，不用打字直接点一个就行。`
      : "不用打字，按你最近常遇到的情况点一个选项就行，下午变化了也能随时进 App 改。",
    adaptedFromBlockerLabel,
    reasons: state.reasonPresets,
  };

  const ddlNudge = buildDdlProactivePrompt(mergeCampusTodos(state), now);

  const activeChannels: string[] = ["手机/电脑浏览器弹窗"];
  if (typeof state.profile.pushChannels?.barkUrl === "string" && state.profile.pushChannels.barkUrl.trim()) {
    activeChannels.push("iPhone/iPad/Mac Bark");
  }
  if (typeof state.profile.pushChannels?.ntfyTopic === "string" && state.profile.pushChannels.ntfyTopic.trim()) {
    activeChannels.push("小米/华为/电脑 ntfy");
  }
  const channelsSummary = activeChannels.join(" / ");

  const psychRouting = evaluateMicroPsychRouting(state, now);
  const adaptiveWindow = computeAdaptiveSleepWindow(
    state.calendarDays,
    state.profile.targetBedtime,
    { verifiedExamDue7dCnt: psychRouting.features.verifiedExamDue7dCnt },
  );
  const personalProof = computePersonalBodyFeelProof(state.calendarDays);

  const bedtimeCompanion = buildBedtimeCompanionCopy(
    state.tonightPlan,
    state.reasonPresets,
    state.profile.windDownTime,
    channelsSummary,
    hasRecentLateNight,
    personalProof,
  );

  return {
    morningWake,
    morningPlanPrompt,
    ddlNudge,
    bedtimeCompanion,
    adaptiveWindow,
    personalProof,
    psychRouting,
  };
}
