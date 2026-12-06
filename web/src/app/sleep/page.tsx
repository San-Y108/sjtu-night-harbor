import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SleepAppShell } from "@/components/sleep-app/SleepAppShell";
import { buildAllDailyNotifications } from "@/lib/sleep-app/copy-engine";
import { createInitialSleepAppState } from "@/lib/sleep-app/seed";
import { getSleepAppState } from "@/lib/sleep-app/store";
import {
  DEFAULT_USER_ID,
  VISITOR_COOKIE_NAME,
  isVercelRuntime,
  sanitizeVisitorId,
} from "@/lib/visitor";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "晚安小记 - 极简睡眠支持 App",
  description:
    "晨起手环情绪支持、零输入预设睡前小动作、交大 Canvas 与手机待办 DDL 同步、全端睡前收尾陪伴。",
  manifest: "/sleep/manifest.webmanifest",
};

export default async function SleepAppPage() {
  const cookieStore = await cookies();
  const cookieUid = sanitizeVisitorId(cookieStore.get(VISITOR_COOKIE_NAME)?.value);
  const splashDateCookie = cookieStore.get("sleep_app_splash_date")?.value || "";
  const now = new Date();

  const state =
    isVercelRuntime() && !cookieUid
      ? createInitialSleepAppState(DEFAULT_USER_ID, now)
      : await getSleepAppState(cookieUid || DEFAULT_USER_ID, now);

  const notifications = buildAllDailyNotifications(state, now);
  const initialShowSplash = splashDateCookie !== state.tonightPlan.date;

  return (
    <SleepAppShell
      initialState={state}
      initialNotifications={notifications}
      initialShowSplash={initialShowSplash}
    />
  );
}
