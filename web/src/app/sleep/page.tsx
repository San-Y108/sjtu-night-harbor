import "./tactile.css";
import type { Metadata, Viewport } from "next";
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
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "晚安小记",
  },
  icons: {
    icon: [
      { url: "/sleep/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/sleep/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/sleep/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF9F5",
};

interface SleepAppPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SleepAppPage({ searchParams }: SleepAppPageProps) {
  const cookieStore = await cookies();
  const resolvedParams = searchParams ? await searchParams : {};
  const installParam = Array.isArray(resolvedParams.install)
    ? resolvedParams.install[0]
    : resolvedParams.install;
  const openAndroidInstall = installParam === "android";

  const cookieUid = sanitizeVisitorId(cookieStore.get(VISITOR_COOKIE_NAME)?.value);
  const splashDateCookie = cookieStore.get("sleep_app_splash_date")?.value || "";
  const now = new Date();

  const state =
    isVercelRuntime() && !cookieUid
      ? createInitialSleepAppState(DEFAULT_USER_ID, now)
      : await getSleepAppState(cookieUid || DEFAULT_USER_ID, now);

  const notifications = buildAllDailyNotifications(state, now);
  const initialShowSplash = openAndroidInstall
    ? false
    : splashDateCookie !== state.tonightPlan.date;

  return (
    <SleepAppShell
      initialState={state}
      initialNotifications={notifications}
      initialShowSplash={initialShowSplash}
      initialInstallPrompt={openAndroidInstall}
    />
  );
}
