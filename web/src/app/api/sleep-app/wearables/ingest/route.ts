import { NextRequest, NextResponse } from "next/server";
import { normalizeWearableWakeInput } from "@/lib/sleep-app/connectors";
import {
  buildAllDailyNotifications,
  buildCalendarCellStatus,
  buildWakeSummaryFromRecord,
} from "@/lib/sleep-app/copy-engine";
import {
  computeAdaptiveSleepWindow,
  extractZeroTypingFeatures,
  isBedtimeInGentleWindow,
} from "@/lib/sleep-app/psychology-loop";
import { updateSleepAppState } from "@/lib/sleep-app/store";
import type {
  MorningEnergyLevel,
  SleepDayRecord,
  WearableSource,
} from "@/lib/sleep-app/types";
import {
  isValidHHmm,
  isValidIsoDate,
  isValidMorningEnergy,
  isValidWearableSource,
} from "@/lib/sleep-app/validation";
import type { AppleShortcutIngestPayload } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext, sanitizeVisitorId } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  const rawUid = request.nextUrl.searchParams.get("uid");
  if (rawUid !== null && !sanitizeVisitorId(rawUid)) {
    return NextResponse.json({ ok: false, error: "无效的 uid 参数" }, { status: 400 });
  }
  const visitor = resolveVisitorContext(request, { webhookDefaultUser: true });
  const body = (await request.json().catch(() => ({}))) as {
    brand?: WearableSource;
    date?: string;
    bedtime?: string;
    wakeTime?: string;
    totalSleepMin?: number;
    perceivedQuality?: "good" | "suboptimal";
    yesterdayActionCompleted?: boolean;
    morningEnergy?: MorningEnergyLevel;
    appleShortcutPayload?: AppleShortcutIngestPayload;
  };

  const now = new Date();

  if (body.date !== undefined && !isValidIsoDate(body.date)) {
    return NextResponse.json({ ok: false, error: "无效的日期格式，请使用 YYYY-MM-DD" }, { status: 400 });
  }
  if (body.bedtime !== undefined && !isValidHHmm(body.bedtime)) {
    return NextResponse.json({ ok: false, error: "无效的入睡时间格式，请使用 00:00-23:59" }, { status: 400 });
  }
  if (body.wakeTime !== undefined && !isValidHHmm(body.wakeTime)) {
    return NextResponse.json({ ok: false, error: "无效的起床时间格式，请使用 00:00-23:59" }, { status: 400 });
  }
  if (body.morningEnergy !== undefined && !isValidMorningEnergy(body.morningEnergy)) {
    return NextResponse.json(
      { ok: false, error: "无效的晨起体感选项，请使用 fresh / okay / groggy" },
      { status: 400 },
    );
  }

  try {
    const nextState = await updateSleepAppState(
      visitor.userId,
      (current) => {
        const normalized = normalizeWearableWakeInput(
          {
            brand: isValidWearableSource(body.brand)
              ? body.brand
              : current.profile.wearableBrand,
            date: body.date,
            bedtime: body.bedtime,
            wakeTime: body.wakeTime,
            totalSleepMin: body.totalSleepMin,
            perceivedQuality:
              body.perceivedQuality === "good" || body.perceivedQuality === "suboptimal"
                ? body.perceivedQuality
                : undefined,
            appleShortcutPayload: body.appleShortcutPayload,
          },
          current.profile.targetBedtime,
          now,
        );

        const existingDay = current.calendarDays.find((d) => d.date === normalized.date);
        const actionCompleted =
          typeof body.yesterdayActionCompleted === "boolean"
            ? body.yesterdayActionCompleted
            : existingDay
              ? existingDay.actionCompleted
              : normalized.date === current.tonightPlan.date
                ? current.tonightPlan.completed
                : false;

        const actionLabel = existingDay?.actionLabel || current.tonightPlan.actionLabel;
        const actionShortTag = existingDay?.actionShortTag || current.tonightPlan.actionShortTag;
        const actionId = existingDay?.actionId || current.tonightPlan.actionId;
        const reasonId = existingDay?.reasonId || current.tonightPlan.reasonId;

        const priorDays = current.calendarDays.filter((d) => d.date < normalized.date);
        const cycleEvalDate = new Date(`${normalized.date}T22:00:00+08:00`);
        const evalNow = Number.isFinite(cycleEvalDate.getTime()) ? cycleEvalDate : now;
        const examCount = extractZeroTypingFeatures(current, evalNow).verifiedExamDue7dCnt;
        const adaptive = computeAdaptiveSleepWindow(priorDays, current.profile.targetBedtime, {
          verifiedExamDue7dCnt: examCount,
        });
        const isGentleShiftWin =
          existingDay?.isGentleShiftWin ??
          (actionCompleted &&
            adaptive.isSteppingStone &&
            isBedtimeInGentleWindow(normalized.bedtime, adaptive.gentleWindowTime));

        const updatedRecord: SleepDayRecord = {
          date: normalized.date,
          bedtime: normalized.bedtime,
          wakeTime: normalized.wakeTime,
          isEarlySleep: normalized.isEarlySleep,
          sleepQuality: normalized.sleepQuality,
          wearableSource: normalized.wearableSource,
          reasonId,
          actionId,
          actionLabel,
          actionShortTag,
          actionCompleted,
          experienceBlocker: existingDay?.experienceBlocker ?? null,
          morningEnergy:
            body.morningEnergy !== undefined
              ? body.morningEnergy
              : existingDay?.morningEnergy ?? null,
          isGentleShiftWin,
          statusNote: buildCalendarCellStatus({ actionCompleted }),
        };

        const calendarDays = [
          ...current.calendarDays.filter((d) => d.date !== normalized.date),
          updatedRecord,
        ].sort((a, b) => a.date.localeCompare(b.date));

        return {
          ...current,
          profile: {
            ...current.profile,
            wearableBrand: normalized.wearableSource,
          },
          calendarDays,
          latestWakeEvent: buildWakeSummaryFromRecord(updatedRecord),
        };
      },
      now,
    );

    const notifications = buildAllDailyNotifications(nextState, now);
    const response = NextResponse.json({
      ok: true,
      wakeEvent: nextState.latestWakeEvent,
      morningWakeNotification: notifications.morningWake,
      morningPlanPrompt: notifications.morningPlanPrompt,
      state: nextState,
      notifications,
    });
    return attachVisitorCookie(response, visitor);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "穿戴设备起床数据解析失败" },
      { status: 400 },
    );
  }
}
