import { NextRequest, NextResponse } from "next/server";
import {
  buildAllDailyNotifications,
  buildCalendarCellStatus,
} from "@/lib/sleep-app/copy-engine";
import { updateSleepAppState } from "@/lib/sleep-app/store";
import type { SleepDayRecord } from "@/lib/sleep-app/types";
import { isBedtimeOnTime, isValidHHmm } from "@/lib/sleep-app/validation";
import { getShanghaiDateStr, getShanghaiHourMinute } from "@/lib/sleep-metrics";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const body = (await request.json().catch(() => ({}))) as {
    completed?: boolean;
    simulatedBedtime?: string;
    noteOnly?: boolean;
  };

  const now = new Date();
  const { hour, minute } = getShanghaiHourMinute(now);
  const currentHHmm = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  if (body.simulatedBedtime !== undefined && !isValidHHmm(body.simulatedBedtime)) {
    return NextResponse.json(
      { ok: false, error: "模拟入睡时间格式无效，请使用 00:00-23:59" },
      { status: 400 },
    );
  }
  const bedtime = isValidHHmm(body.simulatedBedtime)
    ? body.simulatedBedtime
    : currentHHmm;
  const todayStr = getShanghaiDateStr(now);

  const nextState = await updateSleepAppState(
    visitor.userId,
    (current) => {
      const completed = body.completed !== false;
      const isEarlySleep = isBedtimeOnTime(bedtime, current.profile.targetBedtime);
      const record: SleepDayRecord = {
        date: todayStr,
        bedtime,
        wakeTime: current.profile.wakeTimeTarget,
        isEarlySleep,
        sleepQuality: isEarlySleep ? "good" : "suboptimal",
        wearableSource: current.profile.wearableBrand,
        reasonId: current.tonightPlan.reasonId,
        actionId: current.tonightPlan.actionId,
        actionLabel: current.tonightPlan.actionLabel,
        actionShortTag: current.tonightPlan.actionShortTag,
        actionCompleted: completed,
        statusNote: buildCalendarCellStatus({ actionCompleted: completed }),
      };

      const others = current.calendarDays.filter((d) => d.date !== todayStr);
      const calendarDays = [...others, record].sort((a, b) => a.date.localeCompare(b.date));

      return {
        ...current,
        tonightPlan: {
          ...current.tonightPlan,
          completed,
          completedAt: completed ? now.toISOString() : null,
          updatedAt: now.toISOString(),
        },
        calendarDays,
      };
    },
    now,
  );

  const todayRecord = nextState.calendarDays.find((d) => d.date === todayStr);
  const message = todayRecord?.actionCompleted
    ? `真棒，你已经完成了「${todayRecord.actionLabel}」。放下手机安心睡吧。`
    : "没关系，今晚先照顾好自己，我们又积累了一次经验。";

  const response = NextResponse.json({
    ok: true,
    message,
    state: nextState,
    notifications: buildAllDailyNotifications(nextState, now),
  });
  return attachVisitorCookie(response, visitor);
}
