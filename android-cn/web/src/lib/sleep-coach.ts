import {
  formatMinToHHmm,
  getShanghaiHourMinute,
  parseHHmmHours,
} from "./sleep-metrics";
import type {
  CoachAnswer,
  CoachQuestionId,
  InsightsAnalytics,
  SleepStoreSnapshot,
  TomorrowClassAdvice,
} from "./types";

export type { CoachAnswer, CoachQuestionId };

const VALID_QUESTION_IDS = new Set<CoachQuestionId>([
  "can_i_drink_coffee",
  "early_class_ddl_unfinished",
  "weekend_sleep_in",
  "tired_despite_sleep",
  "cant_fall_asleep_now",
  "finals_damage_control",
]);

export function isValidCoachQuestionId(raw: unknown): raw is CoachQuestionId {
  return typeof raw === "string" && VALID_QUESTION_IDS.has(raw as CoachQuestionId);
}

/**
 * Deterministic bilingual keyword classifier for free-form student questions.
 */
export function classifyCoachIntent(customText?: string): CoachQuestionId {
  const text = (customText || "").trim().toLowerCase();
  if (!text) return "tired_despite_sleep";

  if (/咖啡|奶茶|拿铁|美式|浓缩|抹茶|coffee|latte|caffeine|espresso|matcha|tea/.test(text)) {
    return "can_i_drink_coffee";
  }
  if (/期末|考试|通宵|复习|赶考|exam|finals|midterm|all-nighter/.test(text)) {
    return "finals_damage_control";
  }
  if (/早八|早课|ddl|作业|没写完|赶工|deadline|homework|assignment|early class/.test(text)) {
    return "early_class_ddl_unfinished";
  }
  if (/周末|补觉|十二点|睡懒觉|weekend|saturday|sunday|catch up|sleep in/.test(text)) {
    return "weekend_sleep_in";
  }
  if (/睡不着|失眠|睡不踏实|脑子|清醒|insomnia|can't sleep|cant sleep|racing|wide awake/.test(text)) {
    return "cant_fall_asleep_now";
  }
  if (/累|困|疲惫|头晕|没精神|tired|fatigue|groggy|exhausted|sleepy/.test(text)) {
    return "tired_despite_sleep";
  }
  return "tired_despite_sleep";
}

function estimateSingleCupResidualAtBed(
  nowHourFloat: number,
  targetBedtime: string,
  cupMg = 110,
): { residualMg: number; cutoffHHmm: string } {
  const bedH = parseHHmmHours(targetBedtime, 23.5);
  const effectiveBedH = bedH < 12 ? bedH + 24 : bedH;
  const effectiveNowH = nowHourFloat < 6 && bedH < 12 ? nowHourFloat + 24 : nowHourFloat;
  const hoursUntilBed = Math.max(0, effectiveBedH - effectiveNowH);
  const residualMg = Math.round(cupMg * Math.pow(0.5, hoursUntilBed / 5));
  const cutoffHHmm = formatMinToHHmm((effectiveBedH - 8.5) * 60);
  return { residualMg, cutoffHHmm };
}

/**
 * Zero-API-key deterministic Personal Sleep Coach synthesizing live user sleep debt,
 * 5h caffeine decay, overnight recovery signals, weekend drift, finals anchor, and SJTU classes.
 */
export function answerCoachQuestion(input: {
  snapshot: SleepStoreSnapshot;
  insights: InsightsAnalytics;
  tomorrowClassAdvice: TomorrowClassAdvice | null;
  questionId?: CoachQuestionId;
  customText?: string;
  now?: Date;
}): CoachAnswer {
  const { snapshot, insights, tomorrowClassAdvice } = input;
  const now = input.now ?? new Date();
  const intent: CoachQuestionId = isValidCoachQuestionId(input.questionId)
    ? input.questionId
    : classifyCoachIntent(input.customText);

  const { hour, minute } = getShanghaiHourMinute(now);
  const nowHHmm = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const nowHourFloat = hour + minute / 60;
  const openDeadlines = snapshot.deadlines.filter((d) => d.status !== "done");
  const topDdl = openDeadlines[0] ?? null;

  if (intent === "can_i_drink_coffee") {
    const { todayTotalMg, bedtimeResidualMg, predictedDelayMin } = insights.caffeineImpact;
    const { residualMg: extraCupResidual, cutoffHHmm } = estimateSingleCupResidualAtBed(
      nowHourFloat,
      snapshot.profile.targetBedtime,
      110,
    );
    const totalIfAnother = Math.round(bedtimeResidualMg + extraCupResidual);
    const isLateOrHigh = extraCupResidual >= 28 || totalIfAnother >= 45 || hour >= 16 || hour < 5;

    return {
      intent,
      answerTitleZh: isLateOrHigh
        ? `现在 (${nowHHmm}) 不太建议再补咖啡因了`
        : `现在 (${nowHHmm}) 还可以来一小杯，但留意总量`,
      answerTitleEn: isLateOrHigh
        ? `Hold off on caffeine right now (${nowHHmm})`
        : `A light cup is fine right now (${nowHHmm})—just keep it early`,
      answerBodyZh: isLateOrHigh
        ? `今天已记录 ${todayTotalMg} mg，按 5 小时半衰期估算，到 ${snapshot.profile.targetBedtime} 预计还留约 ${bedtimeResidualMg} mg（可能推迟入睡约 ${predictedDelayMin} 分钟）。若现在再喝 110 mg，睡前残留会升到约 ${totalIfAnother} mg。建议改喝无因饮品，或用 20 分钟闭眼小睡提神（安全截止线约 ${cutoffHHmm}）。`
        : `今天已记录 ${todayTotalMg} mg，按 ${snapshot.profile.targetBedtime} 目标入睡推算，你在 ${cutoffHHmm} 前摄入的话睡前残留预计仅约 ${totalIfAnother} mg，对今晚入睡节奏影响较小。`,
      answerBodyEn: isLateOrHigh
        ? `You've logged ${todayTotalMg} mg today, leaving ~${bedtimeResidualMg} mg at ${snapshot.profile.targetBedtime} (~${predictedDelayMin} min delay). Another 110 mg now would push bedtime residual to ~${totalIfAnother} mg. Try decaf/water or a 20-min power nap instead (cutoff around ${cutoffHHmm}).`
        : `With ${todayTotalMg} mg logged today and a ${cutoffHHmm} cutoff for ${snapshot.profile.targetBedtime}, adding a small cup now leaves ~${totalIfAnother} mg by bedtime—still gentle on tonight's sleep.`,
      dataPointsUsed: [
        `now: ${nowHHmm}`,
        `todayTotalMg: ${todayTotalMg} mg`,
        `bedtimeResidualMg: ${bedtimeResidualMg} mg`,
        `targetBedtime: ${snapshot.profile.targetBedtime}`,
      ],
      suggestedAction: isLateOrHigh
        ? { type: "open_nap", labelZh: "查看 20 分钟小睡建议", labelEn: "See 20m Power Nap" }
        : { type: "open_caffeine", labelZh: "查看咖啡因曲线", labelEn: "View Caffeine Curve" },
    };
  }

  if (intent === "early_class_ddl_unfinished") {
    const hasEarly = Boolean(tomorrowClassAdvice?.hasEarlyClass);
    const classTitle = tomorrowClassAdvice?.firstClass
      ? `${tomorrowClassAdvice.firstClass.startTime}「${tomorrowClassAdvice.firstClass.courseName}」`
      : snapshot.profile.wakeTimeTarget;
    const ddlTitle = topDdl ? `「${topDdl.title}」` : "手头任务";
    const cycle3 = insights.cycleOptions[0];
    const cycle4 = insights.cycleOptions[1];

    return {
      intent,
      answerTitleZh: hasEarly
        ? `明早 ${tomorrowClassAdvice?.firstClass?.startTime ?? "08:00"} 有早课，先把下一步停泊下来`
        : openDeadlines.length === 0
          ? "目前没有未停靠的 DDL，今晚可以更从容"
          : `共 ${openDeadlines.length} 件待办，别用熬夜硬扛完它`,
      answerTitleEn: hasEarly
        ? `Early ${tomorrowClassAdvice?.firstClass?.startTime ?? "08:00"} class tomorrow—park your first step now`
        : openDeadlines.length === 0
          ? "No pending deadlines right now—enjoy an unhurried wind-down"
          : `${openDeadlines.length} open task(s)—protect tonight's sleep instead of grinding late`,
      answerBodyZh:
        openDeadlines.length === 0 && !hasEarly
          ? `当前暂未导入未完成 DDL（可随时在「连接」同步 SJTU Canvas 作业或课表）；今晚只管顺着睡前 3 步流程放松，保住 ${cycle4?.wakeHHmm ?? "07:30"}（6.0h）或完整夜睡。`
          : `明天首节安排为 ${classTitle}，当前还有 ${openDeadlines.length} 件未完成 DDL（最优先：${ddlTitle}）。与其熬到凌晨两三点效率下滑，不如花 30 秒把明天上午的第一步写进停泊卡、封存收工，把整段工作交给明天精力高峰窗口。若确实要晚睡，尽量保住 ${cycle4?.wakeHHmm ?? "07:30"}（6.0h）或 ${cycle3?.wakeHHmm ?? "06:30"}（4.5h）完整周期醒来。`,
      answerBodyEn:
        openDeadlines.length === 0 && !hasEarly
          ? `No open deadlines logged right now (you can sync SJTU Canvas or your timetable anytime in Connect). Enjoy your 3-step wind-down and aim for full rest toward ${cycle4?.wakeHHmm ?? "07:30"}.`
          : `Tomorrow starts around ${classTitle}, and you have ${openDeadlines.length} open task(s) (top: ${topDdl?.title || "current work"}). Instead of grinding past midnight with fading focus, take 30s to park tomorrow's concrete first step and move the heavy block to tomorrow's peak window. If tonight runs late, aim for a full cycle wake at ${cycle4?.wakeHHmm ?? "07:30"} (6.0h) or ${cycle3?.wakeHHmm ?? "06:30"} (4.5h).`,
      dataPointsUsed: [
        `openDeadlines: ${openDeadlines.length}`,
        `hasEarlyClassTomorrow: ${hasEarly}`,
        `sleepDebtHours: ${insights.sleepDebtHours}h`,
        `recommendedBedtime: ${tomorrowClassAdvice?.recommendedBedtime ?? snapshot.profile.targetBedtime}`,
      ],
      suggestedAction: {
        type: "open_ritual",
        labelZh: "立即停泊明早第一步",
        labelEn: "Park Tomorrow's First Step",
      },
    };
  }

  if (intent === "weekend_sleep_in") {
    const jetlagMin = insights.socialJetlag.jetlagMin;
    const weekdayMid = insights.socialJetlag.weekdayMidSleepHHmm ?? "03:30";
    const weekendMid = insights.socialJetlag.weekendMidSleepHHmm ?? "05:30";
    const hasLogs = snapshot.morningCheckins.length > 0;

    return {
      intent,
      answerTitleZh: "可以补觉，但别一口气睡到中午 12 点",
      answerTitleEn: "Catch up gently—just don't sleep straight to noon",
      answerBodyZh: hasLogs
        ? `你近 7 天累计少睡 ${insights.sleepDebtHours} 小时${jetlagMin !== null ? `，工作日与周末睡眠中点相差约 ${jetlagMin} 分钟（${weekdayMid} vs ${weekendMid}）` : ""}。一次睡到 12:00 会把周日晚上的困意推迟 2 小时，容易导致周日失眠。最稳的做法是：周末最晚 09:00 起床晒 10 分钟自然光，下午 13:30 再补一个 90 分钟完整周期小睡。`
        : "周末想多睡一会儿很正常——完成几次晨间轻记录后，这里会帮你算出工作日与周末的节律漂移。周末最稳的做法是：最晚 09:00 起床晒 10 分钟自然光，下午 13:30 再补一个 90 分钟完整周期小睡，周日晚照样好入睡。",
      answerBodyEn: hasLogs
        ? `You have ${insights.sleepDebtHours}h of 7-day sleep debt${jetlagMin !== null ? ` and a ${jetlagMin} min weekday/weekend sleep midpoint shift (${weekdayMid} vs ${weekendMid})` : ""}. Sleeping until 12:00 pushes Sunday night's natural sleepiness back. Wake by 09:00 for 10 min of daylight, then take a 90-min recovery nap at 13:30.`
        : "Weekend catch-up is normal—once you log a few mornings, your weekday/weekend drift appears here. Aim to wake by 09:00 for 10 min of daylight, then take a 90-min nap at 13:30 so Sunday night stays effortless.",
      dataPointsUsed: [
        `sleepDebtHours: ${insights.sleepDebtHours}h`,
        `jetlagMin: ${jetlagMin !== null ? `${jetlagMin} min` : "pending"}`,
        `weekendAnchor: 09:00 + 13:30 90m nap`,
      ],
      suggestedAction: {
        type: "open_nap",
        labelZh: "查看午后小睡窗口",
        labelEn: "View Afternoon Nap Plan",
      },
    };
  }

  if (intent === "cant_fall_asleep_now") {
    const residual = insights.caffeineImpact.bedtimeResidualMg;
    const c3 = insights.cycleOptions[0];
    const c4 = insights.cycleOptions[1];

    return {
      intent,
      answerTitleZh: "先别盯着时间焦虑，换个让大脑下线的方式",
      answerTitleEn: "Stop clock-watching—switch to an effortless brain off-ramp",
      answerBodyZh: `当前时间 ${nowHHmm}，今晚目标入睡前预计仍有约 ${residual} mg 咖啡因残留${insights.zeitgeber.dimLightWindowActive ? "，正处于晚间调暗缓冲窗" : ""}。躺在床上越想“怎么还没睡着”大脑越清醒：建议切换到「极简模式」，用 60 秒双吸慢呼呼吸或「思维随机洗牌」打断思绪回放；即使现在入睡，到 ${c3?.wakeHHmm ?? "06:45"}（4.5h）或 ${c4?.wakeHHmm ?? "08:15"}（6.0h）醒来依然是完整周期。`,
      answerBodyEn: `It's ${nowHHmm} with ~${residual} mg caffeine remaining around target bedtime. Staring at the clock wakes your mind further—switch to Bedtime Zen for a 60s double-inhale sigh or Mind Shuffle to interrupt racing thoughts. Sleeping soon still lines up cleanly with full cycles at ${c3?.wakeHHmm ?? "06:45"} (4.5h) or ${c4?.wakeHHmm ?? "08:15"} (6.0h).`,
      dataPointsUsed: [
        `now: ${nowHHmm}`,
        `bedtimeResidualMg: ${residual} mg`,
        `cycle3Wake: ${c3?.wakeHHmm ?? "06:45"}`,
        `dimLightCue: ${insights.zeitgeber.dimLightCueHHmm}`,
      ],
      suggestedAction: {
        type: "open_zen",
        labelZh: "进入极简停泊模式",
        labelEn: "Enter Bedtime Zen",
      },
    };
  }

  if (intent === "finals_damage_control") {
    const anchor = insights.finalsAnchor;
    const nap = insights.napPlan;

    return {
      intent,
      answerTitleZh: `期末保底线：最晚 ${anchor.latestLightsOutHHmm} 停笔，保住 ${anchor.anchorHours} 小时完整周期`,
      answerTitleEn: `Finals damage control: lights out by ${anchor.latestLightsOutHHmm} for ${anchor.anchorHours}h core sleep`,
      answerBodyZh: `通宵不会帮你记住，反而会大幅拉低第二天考场提取与算题准确率。按你 ${anchor.wakeTargetHHmm} 的起床目标，今晚把底线设在 ${anchor.latestLightsOutHHmm} 关灯，至少保住 ${anchor.anchorHours} 小时连续睡眠；白天可在 ${nap.windowStart}–${nap.windowEnd}（${nap.durationMin > 0 ? `${nap.durationMin} 分钟` : "午后空档"}）安排战略小睡巩固记忆，同时明天核心复习放进上午黄金窗。`,
      answerBodyEn: `Pulling an all-nighter hurts next-day memory retrieval and exam accuracy. Based on your ${anchor.wakeTargetHHmm} wake target, set a firm lights-out line at ${anchor.latestLightsOutHHmm} to lock in ${anchor.anchorHours}h of continuous sleep, pair it with a strategic midday nap (${nap.windowStart}–${nap.windowEnd}), and put hard review in tomorrow's morning peak.`,
      dataPointsUsed: [
        `finalsMode: ${anchor.enabled}`,
        `latestLightsOutHHmm: ${anchor.latestLightsOutHHmm}`,
        `anchorHours: ${anchor.anchorHours}h`,
        `openDeadlines: ${openDeadlines.length}`,
      ],
      suggestedAction: anchor.enabled
        ? { type: "open_planner", labelZh: "查看明日精力排期", labelEn: "Open Tomorrow's Plan" }
        : { type: "enable_finals", labelZh: "开启期末护航模式", labelEn: "Enable Finals Shield" },
    };
  }

  // tired_despite_sleep (also default general coaching overview)
  const hasMorningLogs = snapshot.morningCheckins.length > 0;
  const latestSleepH = hasMorningLogs
    ? (snapshot.morningCheckins[0].totalSleepMin / 60).toFixed(1)
    : "7.0";
  const hrv = insights.wearableInsights.hrvSdnnMs;
  const hrvDelta = insights.wearableInsights.hrvTrendDeltaMs;
  const nap = insights.napPlan;

  return {
    intent: "tired_despite_sleep",
    answerTitleZh: !hasMorningLogs
      ? "刚开启夜泊？先记一次晨间状态，再看昼夜节奏"
      : insights.symptomRadar.level === "gentle_rest"
        ? "昨晚睡了但今天仍累？身体正在慢慢还前几天的账"
        : "为什么睡够了还是犯困？看看近 7 天节律与恢复",
    answerTitleEn: !hasMorningLogs
      ? "Just getting started? Log one morning check-in to personalize recovery"
      : insights.symptomRadar.level === "gentle_rest"
        ? "Still tired after sleeping? Your body is clearing multi-day strain"
        : "Why you still feel tired today—7-day debt & recovery view",
    answerBodyZh: !hasMorningLogs
      ? `暂未记录晨间睡眠（目前按 ${latestSleepH} 小时温和基线估算），可以先花 10 秒记一次今早醒来状态，${nap.durationMin > 0 ? `或在 ${nap.windowStart}–${nap.windowEnd} 安排一个 ${nap.durationMin} 分钟小睡` : "并在白天多晒 10 分钟自然光"}，帮你更快找回清醒感。`
      : `昨晚记录睡眠约 ${latestSleepH} 小时，但近 7 天累计少睡 ${insights.sleepDebtHours} 小时${hrv !== null ? `，夜间恢复指标为 ${hrv} ms${hrvDelta !== null ? `（较前夜 ${hrvDelta >= 0 ? "+" : ""}${hrvDelta} ms）` : ""}` : ""}，加上睡前残留约 ${insights.caffeineImpact.bedtimeResidualMg} mg 咖啡因可能让深睡变浅。今天不必强行拉满状态，${nap.durationMin > 0 ? `在 ${nap.windowStart}–${nap.windowEnd} 安排一个 ${nap.durationMin} 分钟小睡` : "今晚提前 20 分钟开始减速"}会恢复得更快。`,
    answerBodyEn: !hasMorningLogs
      ? `No morning check-in logged yet (currently using a gentle ${latestSleepH}h baseline). Log a quick 10-sec check-in, and ${nap.durationMin > 0 ? `fit in a ${nap.durationMin}-min nap at ${nap.windowStart}–${nap.windowEnd}` : "step outside for 10m of morning daylight"} to lift daytime energy.`
      : `Last night logged ~${latestSleepH}h, yet your 7-day sleep debt sits at ${insights.sleepDebtHours}h${hrv !== null ? ` with overnight recovery at ${hrv} ms${hrvDelta !== null ? ` (${hrvDelta >= 0 ? "+" : ""}${hrvDelta} ms vs prior night)` : ""}` : ""}, and ~${insights.caffeineImpact.bedtimeResidualMg} mg bedtime caffeine can lighten deep rest. Don't force full speed today—${nap.durationMin > 0 ? `fit in a ${nap.durationMin}-min nap at ${nap.windowStart}–${nap.windowEnd}` : "start winding down 20 min earlier tonight"}.`,
    dataPointsUsed: [
      hasMorningLogs ? `latestSleepHours: ${latestSleepH}h` : `morningLogs: 0 (baseline ${latestSleepH}h)`,
      `sleepDebtHours: ${insights.sleepDebtHours}h`,
      `symptomRadar: ${insights.symptomRadar.level}`,
      `bedtimeResidualMg: ${insights.caffeineImpact.bedtimeResidualMg} mg`,
    ],
    suggestedAction: {
      type: "open_nap",
      labelZh: "查看今日恢复小睡",
      labelEn: "See Today's Recovery Nap",
    },
  };
}
