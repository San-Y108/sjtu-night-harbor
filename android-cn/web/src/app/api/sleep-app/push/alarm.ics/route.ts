import { NextRequest, NextResponse } from "next/server";
import { buildBedtimeAlarmIcs } from "@/lib/sleep-app/connectors";
import { getSleepAppState } from "@/lib/sleep-app/store";
import { resolveVisitorContext } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const now = new Date();
  const state = await getSleepAppState(visitor.userId, now);
  const matchedPreset =
    state.reasonPresets.find((p) => p.id === state.tonightPlan.reasonId) ??
    state.reasonPresets[0];

  const icsContent = buildBedtimeAlarmIcs({
    windDownTime: state.profile.windDownTime,
    actionLabel: state.tonightPlan.actionLabel,
    reasonLabel: matchedPreset?.label || "今晚计划",
    now,
  });

  return new NextResponse(icsContent, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="sleep-bedtime-reminder.ics"',
      "Cache-Control": "no-store",
    },
  });
}
