import { NextRequest, NextResponse } from "next/server";
import { buildAllDailyNotifications } from "@/lib/sleep-app/copy-engine";
import { getSleepAppState } from "@/lib/sleep-app/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const now = new Date();
  const state = await getSleepAppState(visitor.userId, now);
  const notifications = buildAllDailyNotifications(state, now);

  const response = NextResponse.json({
    ok: true,
    state,
    notifications,
  });
  return attachVisitorCookie(response, visitor);
}
