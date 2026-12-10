"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Bell,
  Calendar,
  CheckSquare,
  Menu,
  Moon,
  Settings,
  Smartphone,
  Sun,
  X,
} from "lucide-react";
import type {
  AppTheme,
  ExperienceBlockerId,
  MorningEnergyLevel,
  NavScheme,
  SleepAppNotificationsBundle,
  SleepAppState,
  WearableSource,
} from "@/lib/sleep-app/types";
import { resolveCompanionStage } from "@/lib/sleep-app/validation";
import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import { AndroidInstallSheet } from "./AndroidInstallSheet";
import { DdlTodoView } from "./DdlTodoView";
import { displayTodos } from "@/lib/sleep-app/campus-todos";
import { tomorrowEarlyClass } from "@/lib/sleep-app/early-classes";
import { ImportDdlModal } from "./ImportDdlModal";
import { NotificationFlowDrawer } from "./NotificationFlowDrawer";
import { SettingsSheet } from "./SettingsSheet";
import { SleepCalendarView } from "./SleepCalendarView";
import { SplashCalendarGate } from "./SplashCalendarGate";
import { TonightHomeView } from "./TonightHomeView";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function getIsInstalledAndroidOrStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (ua.includes("WananXiaojiAndroid")) return true;
  if (window.matchMedia?.("(display-mode: standalone)").matches) return true;
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
  if (document.referrer.startsWith("android-app://")) return true;
  return false;
}

function subscribeInstalledState(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia?.("(display-mode: standalone)");
  mq?.addEventListener?.("change", onStoreChange);
  window.addEventListener("appinstalled", onStoreChange);
  return () => {
    mq?.removeEventListener?.("change", onStoreChange);
    window.removeEventListener("appinstalled", onStoreChange);
  };
}

interface SleepAppShellProps {
  initialState: SleepAppState;
  initialNotifications: SleepAppNotificationsBundle;
  initialShowSplash?: boolean;
  initialInstallPrompt?: boolean;
}

const PAGE_LABELS = ["今晚", "日历", "待办"] as const;

export function SleepAppShell({
  initialState,
  initialNotifications,
  initialShowSplash = true,
  initialInstallPrompt = false,
}: SleepAppShellProps) {
  const [state, setState] = useState<SleepAppState>(initialState);
  const [notifications, setNotifications] =
    useState<SleepAppNotificationsBundle>(initialNotifications);
  const [showSplash, setShowSplash] = useState(initialShowSplash);
  const [activePage, setActivePage] = useState<0 | 1 | 2>(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [flowOpen, setFlowOpen] = useState(false);
  const [flowInitialStage, setFlowInitialStage] = useState<1 | 2 | 3 | 4>(4);
  const [importOpen, setImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [androidInstallOpen, setAndroidInstallOpen] = useState(false);
  const [canPromptPwaInstall, setCanPromptPwaInstall] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const touchStartX = useRef<number | null>(null);
  useEffect(() => {
    const open = () => {
      const page = (window as any).WananNative?.takeOpenPage?.();
      if (page === "ddl" || page === "tonight" || page === "campus") { setActivePage(page === "tonight" ? 0 : 2); setShowSplash(false); }
    };
    (window as any).WananOpenPage = open; open();
    return () => { delete (window as any).WananOpenPage; };
  }, []);
  const deferredInstallPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const didAutoOpenInstallRef = useRef(false);

  const isInstalledAndroidOrStandalone = useSyncExternalStore(
    subscribeInstalledState,
    getIsInstalledAndroidOrStandalone,
    () => false,
  );

  const isNight = state.profile.theme === "night";

  useEffect(() => {
    if ((window as any).WananNative || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      ?.register("/sleep-sw.js", { scope: "/sleep" })
      .catch(() => {
        // Silent fallback in restricted WebViews or unsupported environments
      });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredInstallPromptRef.current = event as BeforeInstallPromptEvent;
      setCanPromptPwaInstall(true);
    };
    const onAppInstalled = () => {
      deferredInstallPromptRef.current = null;
      setCanPromptPwaInstall(false);
      setAndroidInstallOpen(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || didAutoOpenInstallRef.current) return;
    const wantsInstall =
      initialInstallPrompt ||
      new URLSearchParams(window.location.search).get("install") === "android";
    if (!wantsInstall || getIsInstalledAndroidOrStandalone()) return;
    const timer = window.setTimeout(() => {
      if (didAutoOpenInstallRef.current) return;
      didAutoOpenInstallRef.current = true;
      setAndroidInstallOpen(true);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [initialInstallPrompt]);

  const handleTriggerPwaInstall = useCallback(async () => {
    const promptEvent = deferredInstallPromptRef.current;
    if (!promptEvent) return "unavailable" as const;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      deferredInstallPromptRef.current = null;
      setCanPromptPwaInstall(false);
      return choice.outcome === "accepted" ? ("accepted" as const) : ("dismissed" as const);
    } catch {
      deferredInstallPromptRef.current = null;
      setCanPromptPwaInstall(false);
      return "unavailable" as const;
    }
  }, []);

  const handleFinishSplash = useCallback(() => {
    try {
      document.cookie = `sleep_app_splash_date=${state.tonightPlan.date}; path=/; max-age=86400; samesite=lax`;
    } catch {
      // Ignore cookie write failures
    }
    setShowSplash(false);
  }, [state.tonightPlan.date]);

  const flashError = useCallback((msg: string) => {
    setErrorBanner(msg);
    window.setTimeout(() => {
      setErrorBanner((cur) => (cur === msg ? null : cur));
    }, 4500);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (androidInstallOpen) setAndroidInstallOpen(false);
      else if (flowOpen) setFlowOpen(false);
      else if (importOpen) setImportOpen(false);
      else if (settingsOpen) setSettingsOpen(false);
      else if (sidebarOpen) setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [androidInstallOpen, flowOpen, importOpen, settingsOpen, sidebarOpen]);

  const applyServerPayload = (data: {
    state?: SleepAppState;
    notifications?: SleepAppNotificationsBundle;
  }) => {
    if (data.state) setState(data.state);
    if (data.notifications) setNotifications(data.notifications);
  };

  const postJson = async (
    url: string,
    payload: unknown,
    extraHeaders?: Record<string, string>,
  ): Promise<Record<string, unknown>> => {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(extraHeaders || {}) },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || data.ok === false) {
        const errMsg =
          typeof data.error === "string" && data.error
            ? data.error
            : "网络或服务暂时不可用，请稍后再试";
        flashError(errMsg);
        return { ok: false, error: errMsg };
      }
      setErrorBanner(null);
      return data;
    } catch {
      const errMsg = "网络连接失败，当前内容未丢失，请稍后再试";
      flashError(errMsg);
      return { ok: false, error: errMsg };
    }
  };

  useEffect(() => {
    let knownDay = state.tonightPlan.date;
    const refresh = async () => {
      const result=await fetch("/api/sleep-app/state");
      if(result.ok)applyServerPayload(await result.json());
    };
    const checkDay = () => {
      const day = getShanghaiDateStr(new Date());
      if (day !== knownDay) { knownDay = day; void refresh(); }
    };
    const timer = window.setInterval(checkDay, 60_000);
    window.addEventListener("wanan-records-changed", refresh);
    document.addEventListener("visibilitychange", checkDay);
    return () => { window.clearInterval(timer); window.removeEventListener("wanan-records-changed", refresh); document.removeEventListener("visibilitychange", checkDay); };
  }, []);

  const handleSelectTonightPlan = async (reasonId: string, actionId: string) => {
    const data = await postJson("/api/sleep-app/plan", {
      mode: "select",
      reasonId,
      actionId,
    });
    if (data.ok) applyServerPayload(data);
  };

  const handleAddCustomPresetAction = async (
    reasonId: string,
    label: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const data = await postJson("/api/sleep-app/plan", {
      mode: "update_preset",
      reasonId,
      customActionLabel: label,
    });
    if (data.ok) {
      applyServerPayload(data);
      return { ok: true };
    }
    return {
      ok: false,
      error: typeof data.error === "string" && data.error ? data.error : "添加预设动作失败",
    };
  };

  const handleSetCapsule = async (payload: {
    capsuleId?: string;
    label?: string;
    shortTag?: string;
  }) => {
    const data = await postJson("/api/sleep-app/plan", {
      mode: "set_capsule",
      ...payload,
    });
    if (data.ok) applyServerPayload(data);
    return {
      ok: Boolean(data.ok),
      message: typeof data.message === "string" ? data.message : undefined,
    };
  };

  const handleUnsealCapsule = async (target: "pending" | "tonight" = "pending") => {
    const data = await postJson("/api/sleep-app/plan", {
      mode: "unseal_capsule",
      target,
    });
    if (data.ok) applyServerPayload(data);
    return {
      ok: Boolean(data.ok),
      message: typeof data.message === "string" ? data.message : undefined,
    };
  };

  const handleRecordMorningFeel = async (energy: MorningEnergyLevel) => {
    const data = await postJson("/api/sleep-app/plan", {
      mode: "record_morning_feel",
      energy,
    });
    if (data.ok) applyServerPayload(data);
  };

  const handleCompleteWinddown = async (payload: {
    action: "complete" | "experience" | "snooze_10m" | "guilt_free_20m";
    experienceBlocker?: ExperienceBlockerId;
  }) => {
    const data = await postJson("/api/sleep-app/winddown", payload);
    if (data.ok) applyServerPayload(data);
    return {
      message:
        typeof data.message === "string"
          ? data.message
          : typeof data.error === "string"
            ? data.error
            : undefined,
      isGentleShiftWin:
        typeof data.isGentleShiftWin === "boolean" ? data.isGentleShiftWin : undefined,
      leisureAllowanceUntil:
        typeof data.leisureAllowanceUntil === "string"
          ? data.leisureAllowanceUntil
          : undefined,
    };
  };

  const handleSimulateWake = async (payload: {
    brand: WearableSource;
    perceivedQuality: "good" | "suboptimal";
    yesterdayActionCompleted: boolean;
  }) => {
    const data = await postJson("/api/sleep-app/wearables/ingest", payload);
    if (data.ok) applyServerPayload(data);
  };

  const handleDdlMutation = async (payload: {
    action: "add" | "toggle" | "delete" | "clear_completed" | "schedule_today" | "set_due";
    id?: string;
    title?: string;
    dueAt?: string;
    courseOrGroup?: string;
  }) => {
    const native = (window as any).WananNative;
    const campusItem = payload.id && displayTodos(state).find(item=>item.id===payload.id)?.campusItem;
    if(campusItem || payload.action === "clear_completed" && native?.changeCampusItem){
      if(native?.changeCampusItem?.(payload.id||"*", payload.action)!==true){flashError("这次没有保存，请再试一次。");return;}
      if(campusItem){
        const refreshed=await fetch("/api/sleep-app/state");
        if(refreshed.ok)applyServerPayload(await refreshed.json());
        return;
      }
    }
    const data = await postJson("/api/sleep-app/ddl", payload);
    if (data.ok) applyServerPayload(data);
  };

  const handleReviewImported = async (id:string,details:import('@/lib/sleep-app/types').ReviewDetails) => {
    const native=(window as any).WananNative;
    if(!native?.reviewImportedItem)return {ok:false,error:"请使用新版安卓安装包核对记录。"};
    const error=native.reviewImportedItem(id,JSON.stringify(details));
    if(error)return {ok:false,error:String(error)};
    const response=await fetch("/api/sleep-app/state");if(response.ok)applyServerPayload(await response.json());
    return {ok:true};
  };

  const handleImportDdl = async (payload: {
    source: "canvas_token" | "canvas_ics" | "apple" | "xiaomi" | "huawei";
    token?: string;
    icsUrl?: string;
    rawIcsText?: string;
    text?: string;
    dryRun?: boolean;
  }) => {
    const extraHeaders = payload.token ? { "x-canvas-token": payload.token } : undefined;
    const data = await postJson(
      "/api/sleep-app/ddl/import",
      { ...payload, token: undefined },
      extraHeaders,
    );
    if (data.ok) {
      applyServerPayload(data);
      return { ok: true, message: data.message as string };
    }
    return { ok: false, error: (data.error as string) || "导入失败" };
  };

  const handleSaveSettings = async (patch: {
    windDownTime?: string;
    targetBedtime?: string;
    wearableBrand?: WearableSource;
    navScheme?: NavScheme;
    theme?: AppTheme;
    ddlDeleteOnComplete?: boolean;
    pushChannels?: {
      webPushEnabled?: boolean;
      barkUrl?: string;
      ntfyTopic?: string;
    };
    resetDemo?: boolean;
    startFresh?: boolean;
  }) => {
    const data = await postJson("/api/sleep-app/settings", patch);
    if (data.ok) {
      applyServerPayload(data);
      return { ok: true, state: data.state as SleepAppState | undefined };
    }
    return { ok: false, error: (data.error as string) || "保存失败" };
  };

  const handleSendRealPush = async (
    moment: "morning_wake" | "morning_plan" | "ddl_nudge" | "bedtime",
  ) => {
    const data = await postJson("/api/sleep-app/push/test", {
      moment,
      sendExternal: true,
    });
    return {
      delivered: Array.isArray(data.delivered)
        ? (data.delivered as Array<{
            channel: string;
            ok: boolean;
            detail: string;
          }>)
        : [
            {
              channel: "browser_pwa",
              ok: false,
              detail: (data.error as string) || "推送请求未完成",
            },
          ],
    };
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (state.profile.navScheme !== "dots") return;
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (state.profile.navScheme !== "dots" || touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (dx < -48 && activePage < 2) {
      setActivePage((p) => (p + 1) as 0 | 1 | 2);
    } else if (dx > 48 && activePage > 0) {
      setActivePage((p) => (p - 1) as 0 | 1 | 2);
    }
  };

  if (showSplash) {
    return (
      <div
        className={`min-h-[100dvh] w-full overflow-x-clip ${
          isNight ? "bg-[#0D0F13]" : "bg-[#EFECE4]"
        }`}
      >
        <div className="mx-auto w-full max-w-[430px] overflow-x-clip shadow-sm">
          <SplashCalendarGate
            calendarDays={state.calendarDays}
            theme={state.profile.theme}
            onFinish={handleFinishSplash}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="sleep-app-shell"
      className={`min-h-[100dvh] w-full overflow-x-clip transition-colors ${
        isNight ? "bg-[#0D0F13]" : "bg-[#EFECE4]"
      }`}
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col overflow-x-clip ${
          isNight ? "bg-[#131519] text-[#EFECE6]" : "bg-[#FAF9F5] text-[#1C1B18]"
        }`}
      >
        {/* Minimalist Top Bar */}
        <header
          className={`sticky top-0 z-20 flex items-center justify-between gap-1.5 border-b px-3 py-3 backdrop-blur-sm sm:px-4 ${
            isNight
              ? "border-[#242832] bg-[#131519]/90"
              : "border-[#EAE6DD] bg-[#FAF9F5]/90"
          }`}
        >
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {state.profile.navScheme === "sidebar" && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="打开左侧导航"
                data-testid="open-sidebar-btn"
                className={`shrink-0 rounded-xl border p-1.5 transition ${
                  isNight ? "border-[#2D323C] hover:bg-[#1E222A]" : "border-[#E3DFD6] hover:bg-white"
                }`}
              >
                <Menu className="h-4 w-4" />
              </button>
            )}
            <div className="shrink-0">
              <div><h1 className="whitespace-nowrap text-sm font-semibold tracking-tight">晚安小记</h1>
              {(window as any).WananNative && <button className="block max-w-[155px] truncate text-left text-[10px] opacity-70" onClick={()=>(window as any).WananNative.openSystemFeatures?.()}>1.6.3-cn · {(window as any).WananNative.cloudSummary()}</button>}</div>
              <p className={`whitespace-nowrap text-[11px] ${isNight ? "text-[#9D9890]" : "text-[#6E6A63]"}`}>
                {PAGE_LABELS[activePage]}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {!isInstalledAndroidOrStandalone && (
              <button
                type="button"
                onClick={() => setAndroidInstallOpen(true)}
                data-testid="open-android-install-btn"
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-medium transition ${
                  isNight
                    ? "border-[#365C43] bg-[#172B1F] text-[#B7E6C7] hover:bg-[#1E3728]"
                    : "border-[#C6DACB] bg-[#EEF6F0] text-[#265035] hover:bg-[#E2EFE6]"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
                <span>安卓版</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setFlowInitialStage(resolveCompanionStage(new Date()));
                setFlowOpen(true);
              }}
              data-testid="open-notification-flow-btn"
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] transition sm:px-2.5 sm:text-xs ${
                isNight
                  ? "border-[#2D323C] bg-[#1B1E24] text-[#DFDCD4] hover:bg-[#242830]"
                  : "border-[#E3DFD6] bg-white text-[#4A463F] hover:bg-[#F3EFE6]"
              }`}
            >
              <Bell className="h-3.5 w-3.5 shrink-0" />
              <span>消息预览</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSaveSettings({
                  theme: state.profile.theme === "warm" ? "night" : "warm",
                })
              }
              aria-label="切换日夜色调"
              className={`shrink-0 rounded-full border p-1.5 transition ${
                isNight ? "border-[#2D323C] bg-[#1B1E24]" : "border-[#E3DFD6] bg-white"
              }`}
            >
              {isNight ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="打开设置"
              data-testid="open-settings-btn"
              className={`shrink-0 rounded-full border p-1.5 transition ${
                isNight ? "border-[#2D323C] bg-[#1B1E24]" : "border-[#E3DFD6] bg-white"
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Active Core Page Content */}
        <main className="min-w-0 flex-1 px-4 pt-4 pb-24">
          {errorBanner && (
            <div
              role="alert"
              data-testid="sleep-app-error-banner"
              className={`mb-3 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                isNight
                  ? "border-[#5A342B] bg-[#2B1B18] text-[#F3C6BA]"
                  : "border-[#E5B8A8] bg-[#FDF3EF] text-[#8C3B28]"
              }`}
            >
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                aria-label="关闭提示"
                className="p-0.5 opacity-80"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {activePage === 0 && (
            <TonightHomeView
              theme={state.profile.theme}
              profile={state.profile}
              reasonPresets={state.reasonPresets}
              tonightPlan={state.tonightPlan}
              calendarDays={state.calendarDays}
              tonightCapsule={state.tonightCapsule ?? null}
              pendingMorningCapsule={state.pendingMorningCapsule ?? null}
              latestWakeEvent={state.latestWakeEvent}
              ddlNudge={notifications.ddlNudge}
              earlyClass={tomorrowEarlyClass(state)}
              onSelectTonightPlan={handleSelectTonightPlan}
              onSetCapsule={handleSetCapsule}
              onUnsealCapsule={handleUnsealCapsule}
              onRecordMorningFeel={handleRecordMorningFeel}
              onOpenBedtimeModal={() => {
                setFlowInitialStage(4);
                setFlowOpen(true);
              }}
              onScheduleUrgentDdl={(id) =>
                handleDdlMutation({ action: "schedule_today", id })
              }
              onGoToDdlPage={() => setActivePage(2)}
              onStartFresh={async () => {
                await handleSaveSettings({ startFresh: true });
              }}
            />
          )}

          {activePage === 1 && (
            <SleepCalendarView
              theme={state.profile.theme}
              calendarDays={state.calendarDays}
            />
          )}

          {activePage === 2 && (
            <DdlTodoView
              theme={state.profile.theme}
              ddlItems={displayTodos(state)}
              deleteOnComplete={state.profile.ddlDeleteOnComplete}
              onToggleDeleteOnComplete={async (nextVal) => {
                await handleSaveSettings({ ddlDeleteOnComplete: nextVal });
              }}
              onAddDdl={(payload) =>
                handleDdlMutation({ action: "add", ...payload })
              }
              onToggleDdl={(id) => handleDdlMutation({ action: "toggle", id })}
              onDeleteDdl={(id) => handleDdlMutation({ action: "delete", id })}
              onClearCompleted={() =>
                handleDdlMutation({ action: "clear_completed" })
              }
              onScheduleToday={(id) =>
                handleDdlMutation({ action: "schedule_today", id })
              }
              onReviewImported={handleReviewImported}
              onSetDue={(id,dueAt)=>handleDdlMutation({action:"set_due",id,dueAt})}
              onOpenImport={() => setImportOpen(true)}
            />
          )}
        </main>

        {/* Scheme A: Bottom 3 Dots + Swipe Navigation */}
        {state.profile.navScheme === "dots" && (
          <nav
            aria-label="底部三圆点导航"
            data-testid="nav-scheme-dots"
            className={`fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-2 shadow-sm backdrop-blur-md ${
              isNight
                ? "border-[#2D323C] bg-[#1B1E24]/95"
                : "border-[#E3DFD6] bg-white/95"
            }`}
          >
            {PAGE_LABELS.map((label, idx) => {
              const pageIdx = idx as 0 | 1 | 2;
              const isCurrent = activePage === pageIdx;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setActivePage(pageIdx)}
                  aria-label={label}
                  data-testid={`dot-nav-${pageIdx}`}
                  className="group flex min-h-[36px] items-center gap-1.5 px-1.5"
                >
                  <span
                    className={`block h-2.5 rounded-full transition-all ${
                      isCurrent
                        ? isNight
                          ? "w-6 bg-[#7EA98C]"
                          : "w-6 bg-[#2F5E40]"
                        : isNight
                          ? "w-2.5 bg-[#464C58] group-hover:bg-[#6A7180]"
                          : "w-2.5 bg-[#D4CFC5] group-hover:bg-[#AFA89C]"
                    }`}
                  />
                  {isCurrent && (
                    <span className="text-[11px] font-medium">{label}</span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Scheme B: Left Slide-Out Sidebar Drawer */}
        {state.profile.navScheme === "sidebar" && sidebarOpen && (
          <div
            className="fixed inset-0 z-40 flex bg-black/40"
            data-testid="nav-scheme-sidebar-drawer"
          >
            <aside
              className={`flex h-full w-64 flex-col justify-between border-r p-4 shadow-xl ${
                isNight
                  ? "border-[#2A2E38] bg-[#181B21] text-[#EFECE6]"
                  : "border-[#E5E1D8] bg-[#FAF9F5] text-[#1C1B18]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between border-b pb-3 border-current/10">
                  <span className="text-sm font-semibold">页面切换</span>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    aria-label="关闭侧边栏"
                    className="p-1 opacity-70"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 space-y-1.5">
                  {[
                    { idx: 0 as const, title: "今晚与昨晚反馈", icon: Moon },
                    { idx: 1 as const, title: "睡眠习惯日历", icon: Calendar },
                    { idx: 2 as const, title: "近期 DDL 待办", icon: CheckSquare },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = activePage === item.idx;
                    return (
                      <button
                        key={item.idx}
                        type="button"
                        onClick={() => {
                          setActivePage(item.idx);
                          setSidebarOpen(false);
                        }}
                        data-testid={`sidebar-nav-${item.idx}`}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition ${
                          active
                            ? isNight
                              ? "bg-[#1A3528] text-[#BBF7D0] font-medium"
                              : "bg-[#E8F4EB] text-[#1C472A] font-medium"
                            : "opacity-80 hover:bg-black/5"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await handleSaveSettings({ navScheme: "dots" });
                  setSidebarOpen(false);
                }}
                data-testid="sidebar-switch-to-dots-btn"
                className={`rounded-xl border px-3 py-2 text-left text-xs ${
                  isNight ? "border-[#2D323C]" : "border-[#E3DFD6] bg-white"
                }`}
              >
                切回方案 A（底部三圆点左滑）
              </button>
            </aside>
            <div className="flex-1" onClick={() => setSidebarOpen(false)} />
          </div>
        )}

        {/* Drawers & Modals */}
        {flowOpen && (
          <NotificationFlowDrawer
            open={flowOpen}
            initialStage={flowInitialStage}
            theme={state.profile.theme}
            profile={state.profile}
            tonightPlan={state.tonightPlan}
            tonightCapsule={state.tonightCapsule ?? null}
            latestWakeTime={state.latestWakeEvent.wakeTime}
            notifications={notifications}
            onClose={() => setFlowOpen(false)}
            onSimulateWake={handleSimulateWake}
            onSelectTonightPlan={handleSelectTonightPlan}
            onScheduleDdlToday={(id) =>
              handleDdlMutation({ action: "schedule_today", id })
            }
            onCompleteWinddown={handleCompleteWinddown}
            onSendRealPush={handleSendRealPush}
          />
        )}

        {importOpen && (
          <ImportDdlModal
            open={importOpen}
            theme={state.profile.theme}
            onClose={() => setImportOpen(false)}
            onImport={handleImportDdl}
          />
        )}

        {settingsOpen && (
          <SettingsSheet
            open={settingsOpen}
            profile={state.profile}
            reasonPresets={state.reasonPresets}
            onClose={() => setSettingsOpen(false)}
            onSaveSettings={handleSaveSettings}
            onAddCustomPresetAction={handleAddCustomPresetAction}
            onOpenAndroidInstall={() => setAndroidInstallOpen(true)}
            onReplaySplash={() => setShowSplash(true)}
          />
        )}

        {androidInstallOpen && (
          <AndroidInstallSheet
            open={androidInstallOpen}
            theme={state.profile.theme}
            canPromptPwaInstall={canPromptPwaInstall}
            isStandaloneOrApk={isInstalledAndroidOrStandalone}
            onTriggerPwaInstall={handleTriggerPwaInstall}
            onClose={() => setAndroidInstallOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
