import { createRoot } from "react-dom/client";
import { SleepAppShell } from "@/components/sleep-app/SleepAppShell";
import { buildAllDailyNotifications } from "@/lib/sleep-app/copy-engine";
import { syncNativeSystemBars } from "@/lib/sleep-app/haptics";
import {
  getSleepAppState,
  installNativeCampusBridge,
  invalidateBrowserStoreCache,
} from "./browser-store";
import { getOrCreateDeviceVisitorId } from "./browser-visitor";
import { installLocalFetch } from "./local-fetch";

function readCookieValue(name: string): string {
  if (typeof document === "undefined" || !document.cookie) return "";
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length));
      } catch {
        return trimmed.slice(prefix.length);
      }
    }
  }
  return "";
}

function renderBootError(rootEl: HTMLElement): void {
  rootEl.textContent = "";
  const wrap = document.createElement("div");
  wrap.style.minHeight = "100dvh";
  wrap.style.display = "flex";
  wrap.style.alignItems = "center";
  wrap.style.justifyContent = "center";
  wrap.style.padding = "24px";
  wrap.style.background = "#FAF9F5";
  wrap.style.color = "#2B2924";
  wrap.style.fontFamily = "-apple-system, BlinkMacSystemFont, sans-serif";
  wrap.style.fontSize = "14px";
  wrap.style.textAlign = "center";
  wrap.textContent = "晚安小记初始化遇到一点小问题，请退出后重新打开应用。";
  rootEl.appendChild(wrap);
}

async function bootstrap(): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  installLocalFetch();
  installNativeCampusBridge();

  window.WananRecordsChanged = () => {
    invalidateBrowserStoreCache();
    window.dispatchEvent(new Event("wanan-records-changed"));
  };

  document.documentElement.lang = "zh-CN";
  document.documentElement.setAttribute("translate", "no");
  document.documentElement.classList.add("h-full", "antialiased", "notranslate");
  document.body.classList.add("min-h-full", "notranslate");

  const rootEl = document.getElementById("app");
  if (!rootEl) return;

  try {
    const now = new Date();
    const userId = getOrCreateDeviceVisitorId();
    const state = await getSleepAppState(userId, now);
    const notifications = buildAllDailyNotifications(state, now);

    syncNativeSystemBars(state.profile.theme);

    const params = new URLSearchParams(window.location.search);
    const openAndroidInstall = params.get("install") === "android";
    const skipSplashParam = params.get("splash") === "0";
    const splashDateCookie = readCookieValue("sleep_app_splash_date");
    const initialShowSplash =
      openAndroidInstall || skipSplashParam
        ? false
        : splashDateCookie !== state.tonightPlan.date;

    createRoot(rootEl).render(
      <SleepAppShell
        initialState={state}
        initialNotifications={notifications}
        initialShowSplash={initialShowSplash}
        initialInstallPrompt={openAndroidInstall}
      />,
    );
  } catch {
    renderBootError(rootEl);
  }
}

void bootstrap();
