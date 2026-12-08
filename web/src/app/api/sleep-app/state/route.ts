import { NextRequest, NextResponse } from "next/server";
import { buildAllDailyNotifications } from "@/lib/sleep-app/copy-engine";
import { getSleepAppState } from "@/lib/sleep-app/store";
import { parseOptionalIsoDate } from "@/lib/sleep-app/validation";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const effectiveNow = parseOptionalIsoDate(request.nextUrl.searchParams.get("now")) ?? new Date();
  const state = await getSleepAppState(visitor.userId, effectiveNow);
  const notifications = buildAllDailyNotifications(state, effectiveNow);

  const response = NextResponse.json({
    ok: true,
    state,
    notifications,
  });
  return attachVisitorCookie(response, visitor);
}
