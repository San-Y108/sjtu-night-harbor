import { NextRequest, NextResponse } from "next/server";
import { dispatchCrossPlatformPush } from "@/lib/sleep-app/connectors";
import { buildAllDailyNotifications } from "@/lib/sleep-app/copy-engine";
import { getSleepAppState } from "@/lib/sleep-app/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const body = (await request.json().catch(() => ({}))) as {
    moment?: "morning_wake" | "morning_plan" | "ddl_nudge" | "bedtime";
    sendExternal?: boolean;
  };

  const now = new Date();
  const state = await getSleepAppState(visitor.userId, now);
  const bundle = buildAllDailyNotifications(state, now);

  let title = bundle.bedtimeCompanion.title;
  let text = `${bundle.bedtimeCompanion.actionLabel} - ${bundle.bedtimeCompanion.wishLine}`;

  if (body.moment === "morning_wake") {
    title = bundle.morningWake.title;
    text = bundle.morningWake.body;
  } else if (body.moment === "morning_plan") {
    title = bundle.morningPlanPrompt.title;
    text = bundle.morningPlanPrompt.body;
  } else if (body.moment === "ddl_nudge") {
    title = bundle.ddlNudge.title;
    text = bundle.ddlNudge.body;
  }

  const dispatchResult = body.sendExternal
    ? await dispatchCrossPlatformPush({
        title,
        body: text,
        barkUrl: state.profile.pushChannels.barkUrl,
        ntfyTopic: state.profile.pushChannels.ntfyTopic,
      })
    : {
        delivered: [
          {
            channel: "preview",
            ok: true,
            detail: "站内卡片与系统通知预览已生成",
          },
        ],
      };

  const response = NextResponse.json({
    ok: true,
    moment: body.moment || "bedtime",
    title,
    body: text,
    delivered: dispatchResult.delivered,
    notifications: bundle,
  });
  return attachVisitorCookie(response, visitor);
}
