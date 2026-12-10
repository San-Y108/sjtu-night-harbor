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
  MicroSignalEventType,
  MorningEnergyLevel,
  NavScheme,
  NightCardArmId,
  ReviewImportPatch,
  SleepAppNotificationsBundle,
  SleepAppState,
  WearableSource,
} from "@/lib/sleep-app/types";
import { mergeCampusTodos } from "@/lib/sleep-app/campus-todos";
import { shanghaiDateKey } from "@/lib/sleep-app/early-classes";
import {
  syncNativeSystemBars,
  triggerTactileFeedback,
  type TactileFeedbackKind,
} from "@/lib/sleep-app/haptics";
import { getMorningEnergyLabel } from "@/lib/sleep-app/psychology-loop";
import { resolveCompanionStage } from "@/lib/sleep-app/validation";
import { AndroidInstallSheet } from "./AndroidInstallSheet";
import { DdlTodoView } from "./DdlTodoView";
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
  if (window.WananNative) return true;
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
const PAGE_NAV_ITEMS = [
  { idx: 0 as const, label: "今晚", icon: Moon },
  { idx: 1 as const, label: "日历", icon: Calendar },
  { idx: 2 as const, label: "待办", icon: CheckSquare },
] as const;

function isInteractiveTouchTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest("input, textarea, select, [contenteditable='true'], [data-no-page-swipe]"),
  );
}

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
  const [flowAutoStartBreathing, setFlowAutoStartBreathing] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsFocusSection, setSettingsFocusSection] = useState<"campus" | null>(null);
  const [androidInstallOpen, setAndroidInstallOpen] = useState(false);
  const [canPromptPwaInstall, setCanPromptPwaInstall] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingPage, setIsDraggingPage] = useState(false);
  const [shouldSnapBack, setShouldSnapBack] = useState(false);
  const [pageSlideDir, setPageSlideDir] = useState<"left" | "right" | null>(null);
  const [toastState, setToastState] = useState<{ id: number; text: string } | null>(null);

  const swipeRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    axis: "x" | "y" | null;
    active: boolean;
  }>({
    startX: 0,
    startY: 0,
    startTime: 0,
    axis: null,
    active: false,
  });
  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(0);
  const mutationSeqRef = useRef(0);
  const deferredInstallPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const didAutoOpenInstallRef = useRef(false);

  const isInstalledAndroidOrStandalone = useSyncExternalStore(
    subscribeInstalledState,
    getIsInstalledAndroidOrStandalone,
    () => false,
  );

  const isNight = state.profile.theme === "night";
  const anyOverlayOpen =
    androidInstallOpen || flowOpen || importOpen || settingsOpen || sidebarOpen;

  const goToPage = useCallback(
    (nextPage: 0 | 1 | 2, withHaptic = true) => {
      if (nextPage === activePage) return;
      setShouldSnapBack(false);
      setPageSlideDir(nextPage > activePage ? "left" : "right");
      setActivePage(nextPage);
      if (withHaptic) {
        triggerTactileFeedback("light");
      }
    },
    [activePage],
  );

  const showToast = useCallback((text: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = ++toastSeqRef.current;
    setToastState({ id, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToastState((cur) => (cur?.id === id ? null : cur));
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    syncNativeSystemBars(state.profile.theme);
  }, [state.profile.theme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__wananHandleBack = () => {
      if (androidInstallOpen) {
        triggerTactileFeedback("soft");
        setAndroidInstallOpen(false);
        return true;
      }
      if (flowOpen) {
        triggerTactileFeedback("soft");
        setFlowOpen(false);
        setFlowAutoStartBreathing(false);
        return true;
      }
      if (importOpen) {
        triggerTactileFeedback("soft");
        setImportOpen(false);
        return true;
      }
      if (settingsOpen) {
        triggerTactileFeedback("soft");
        setSettingsOpen(false);
        return true;
      }
      if (sidebarOpen) {
        triggerTactileFeedback("soft");
        setSidebarOpen(false);
        return true;
      }
      if (activePage !== 0) {
        triggerTactileFeedback("light");
        setShouldSnapBack(false);
        setPageSlideDir("right");
        setActivePage(0);
        return true;
      }
      return false;
    };
    return () => {
      delete window.__wananHandleBack;
    };
  }, [androidInstallOpen, flowOpen, importOpen, settingsOpen, sidebarOpen, activePage]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    let refreshSeq = 0;

    const handleRecordsChanged = () => {
      const currentRefreshSeq = ++refreshSeq;
      const capturedMutationSeq = mutationSeqRef.current;
      void fetch("/api/sleep-app/state", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok || cancelled) return;
          const data = (await res.json().catch(() => null)) as {
            ok?: boolean;
            state?: SleepAppState;
            notifications?: SleepAppNotificationsBundle;
          } | null;
          if (
            cancelled ||
            !data?.ok ||
            currentRefreshSeq !== refreshSeq ||
            capturedMutationSeq !== mutationSeqRef.current
          ) {
            return;
          }
          if (data.state) setState(data.state);
          if (data.notifications) setNotifications(data.notifications);
        })
        .catch(() => {
          // Silent fallback: keep current visible state if refresh fails
        });
    };

    window.addEventListener("wanan-records-changed", handleRecordsChanged);
    window.addEventListener("wanan:native-state-updated", handleRecordsChanged);
    return () => {
      cancelled = true;
      window.removeEventListener("wanan-records-changed", handleRecordsChanged);
      window.removeEventListener("wanan:native-state-updated", handleRecordsChanged);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const applyOpenPageTarget = (rawTarget: unknown) => {
      const target = typeof rawTarget === "string" ? rawTarget.trim().toLowerCase() : "";
      if (target !== "tonight" && target !== "ddl" && target !== "campus") {
        return;
      }
      setShowSplash(false);
      setAndroidInstallOpen(false);
      setFlowOpen(false);
      setFlowAutoStartBreathing(false);
      setImportOpen(false);
      setSidebarOpen(false);
      if (target === "tonight") {
        setSettingsOpen(false);
        setSettingsFocusSection(null);
        setShouldSnapBack(false);
        setPageSlideDir("right");
        setActivePage(0);
      } else if (target === "ddl") {
        setSettingsOpen(false);
        setSettingsFocusSection(null);
        setShouldSnapBack(false);
        setPageSlideDir("left");
        setActivePage(2);
      } else if (target === "campus") {
        setSettingsFocusSection("campus");
        setSettingsOpen(true);
      }
    };

    const consumePendingNativePage = () => {
      try {
        const pending = window.WananNative?.takeOpenPage?.();
        if (pending) {
          applyOpenPageTarget(pending);
        }
      } catch {
        // Ignore bridge read failures
      }
    };

    const onOpenPageEvent = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      applyOpenPageTarget(detail);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        consumePendingNativePage();
      }
    };

    const initTimer = window.setTimeout(consumePendingNativePage, 0);
    window.addEventListener("wanan:open-page", onOpenPageEvent);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener("wanan:open-page", onOpenPageEvent);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (window.WananNative?.loadState) return;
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
    const isEditableElement = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      return el.isContentEditable || Boolean(el.closest("[contenteditable='true']"));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (androidInstallOpen) {
          triggerTactileFeedback("soft");
          setAndroidInstallOpen(false);
        } else if (flowOpen) {
          triggerTactileFeedback("soft");
          setFlowOpen(false);
          setFlowAutoStartBreathing(false);
        } else if (importOpen) {
          triggerTactileFeedback("soft");
          setImportOpen(false);
        } else if (settingsOpen) {
          triggerTactileFeedback("soft");
          setSettingsOpen(false);
        } else if (sidebarOpen) {
          triggerTactileFeedback("soft");
          setSidebarOpen(false);
        }
        return;
      }

      if (showSplash || anyOverlayOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) return;

      if (e.key === "ArrowRight" && activePage < 2) {
        e.preventDefault();
        goToPage((activePage + 1) as 0 | 1 | 2);
      } else if (e.key === "ArrowLeft" && activePage > 0) {
        e.preventDefault();
        goToPage((activePage - 1) as 0 | 1 | 2);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activePage,
    androidInstallOpen,
    anyOverlayOpen,
    flowOpen,
    goToPage,
    importOpen,
    settingsOpen,
    showSplash,
    sidebarOpen,
  ]);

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

  const handleSelectTonightPlan = async (reasonId: string, actionId: string) => {
    const prevState = state;
    const prevNotifications = notifications;
    const seq = ++mutationSeqRef.current;

    const preset =
      state.reasonPresets.find((r) => r.id === reasonId) ?? state.reasonPresets[0];
    const chosenAction =
      preset?.actions.find((a) => a.id === actionId) ?? preset?.actions[0];

    if (preset && chosenAction) {
      const nowIso = new Date().toISOString();
      setState((cur) => ({
        ...cur,
        tonightPlan: {
          ...cur.tonightPlan,
          reasonId: preset.id,
          actionId: chosenAction.id,
          actionLabel: chosenAction.label,
          actionShortTag: chosenAction.shortTag,
          completed: false,
          completedAt: null,
          updatedAt: nowIso,
        },
        updatedAt: nowIso,
      }));
      setNotifications((cur) => ({
        ...cur,
        bedtimeCompanion: {
          ...cur.bedtimeCompanion,
          actionLabel: chosenAction.label,
          reasonLabel: preset.label,
        },
      }));
      triggerTactileFeedback("light");
      showToast(`已换为：${chosenAction.shortTag}`);
    }

    const data = await postJson("/api/sleep-app/plan", {
      mode: "select",
      reasonId,
      actionId,
    });
    if (data.ok) {
      if (seq === mutationSeqRef.current) {
        applyServerPayload(data);
      }
    } else if (seq === mutationSeqRef.current) {
      setState(prevState);
      setNotifications(prevNotifications);
    }
  };

  const handleAddCustomPresetAction = async (
    reasonId: string,
    label: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const seq = ++mutationSeqRef.current;
    const data = await postJson("/api/sleep-app/plan", {
      mode: "update_preset",
      reasonId,
      customActionLabel: label,
    });
    if (data.ok) {
      if (seq === mutationSeqRef.current) applyServerPayload(data);
      triggerTactileFeedback("success");
      showToast("已加入备选小动作");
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
    const seq = ++mutationSeqRef.current;
    const data = await postJson("/api/sleep-app/plan", {
      mode: "set_capsule",
      ...payload,
    });
    if (data.ok) {
      if (seq === mutationSeqRef.current) applyServerPayload(data);
      triggerTactileFeedback("success");
      showToast("已存好明早小确幸");
    }
    return {
      ok: Boolean(data.ok),
      message: typeof data.message === "string" ? data.message : undefined,
    };
  };

  const handleUnsealCapsule = async (target: "pending" | "tonight" = "pending") => {
    const seq = ++mutationSeqRef.current;
    const data = await postJson("/api/sleep-app/plan", {
      mode: "unseal_capsule",
      target,
    });
    if (data.ok) {
      if (seq === mutationSeqRef.current) applyServerPayload(data);
      triggerTactileFeedback("success");
      showToast("已拆开今早小确幸");
    }
    return {
      ok: Boolean(data.ok),
      message: typeof data.message === "string" ? data.message : undefined,
    };
  };

  const handleLogMicroSignal = useCallback(
    (event: MicroSignalEventType, arm?: NightCardArmId) => {
      const capturedSeq = mutationSeqRef.current;
      void fetch("/api/sleep-app/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "log_micro_signal",
          event,
          ...(arm ? { arm } : {}),
        }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            state?: SleepAppState;
            notifications?: SleepAppNotificationsBundle;
          };
          if (
            data.ok &&
            event === "breath_complete_15s" &&
            capturedSeq === mutationSeqRef.current
          ) {
            if (data.state) setState(data.state);
            if (data.notifications) setNotifications(data.notifications);
          }
        })
        .catch(() => {
          // Silent low-friction telemetry: never interrupt user wind-down
        });
    },
    [],
  );

  const handleParkDdl = async (ddlId?: string) => {
    const seq = ++mutationSeqRef.current;
    const data = await postJson("/api/sleep-app/plan", {
      mode: "park_ddl",
      ...(ddlId ? { ddlId } : {}),
    });
    if (data.ok) {
      if (seq === mutationSeqRef.current) applyServerPayload(data);
      triggerTactileFeedback("success");
      showToast("已先交给明早清醒的你");
    }
    return {
      ok: Boolean(data.ok),
      message: typeof data.message === "string" ? data.message : undefined,
    };
  };

  const handleRecordMorningFeel = async (energy: MorningEnergyLevel) => {
    const prevState = state;
    const seq = ++mutationSeqRef.current;

    const targetDate = state.calendarDays.some(
      (d) => d.date === state.latestWakeEvent.date,
    )
      ? state.latestWakeEvent.date
      : state.calendarDays[state.calendarDays.length - 1]?.date;

    setState((cur) => ({
      ...cur,
      calendarDays: targetDate
        ? cur.calendarDays.map((day) =>
            day.date === targetDate ? { ...day, morningEnergy: energy } : day,
          )
        : cur.calendarDays,
      latestWakeEvent: {
        ...cur.latestWakeEvent,
        morningEnergy: energy,
      },
    }));
    triggerTactileFeedback("success");
    showToast(`已记下今早体感：${getMorningEnergyLabel(energy)}`);

    const data = await postJson("/api/sleep-app/plan", {
      mode: "record_morning_feel",
      energy,
    });
    if (data.ok) {
      if (seq === mutationSeqRef.current) applyServerPayload(data);
    } else if (seq === mutationSeqRef.current) {
      setState(prevState);
    }
  };

  const handleCompleteWinddown = async (payload: {
    action: "complete" | "experience" | "snooze_10m" | "guilt_free_20m";
    experienceBlocker?: ExperienceBlockerId;
  }) => {
    const seq = ++mutationSeqRef.current;
    const data = await postJson("/api/sleep-app/winddown", payload);
    if (data.ok && seq === mutationSeqRef.current) {
      applyServerPayload(data);
    }
    if (data.ok) {
      if (payload.action === "complete") {
        showToast("今晚收尾已完成，安心休息吧");
      } else if (payload.action === "guilt_free_20m") {
        showToast("已留出 20 分钟纯玩留白");
      } else if (payload.action === "snooze_10m") {
        showToast("已留出 10 分钟缓冲");
      } else {
        showToast("我们又积累了一次经验");
      }
    }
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
    const seq = ++mutationSeqRef.current;
    const data = await postJson("/api/sleep-app/wearables/ingest", payload);
    if (data.ok && seq === mutationSeqRef.current) {
      applyServerPayload(data);
    }
  };

  const handleDdlMutation = async (payload: {
    action:
      | "add"
      | "toggle"
      | "delete"
      | "clear_completed"
      | "schedule_today"
      | "review_import"
      | "set_due"
      | "hide_campus";
    id?: string;
    title?: string;
    dueAt?: string;
    startsAt?: string;
    endsAt?: string;
    clearDue?: boolean;
    location?: string;
    courseOrGroup?: string;
    scheduled?: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    const prevState = state;
    const prevNotifications = notifications;
    const seq = ++mutationSeqRef.current;
    const now = new Date();
    const nowIso = now.toISOString();
    const todayKey = shanghaiDateKey(now);

    let isOptimistic = false;
    let feedbackKind: TactileFeedbackKind | null = null;
    let toastMsg: string | null = null;

    if (payload.action === "toggle" && payload.id) {
      const target =
        state.ddlItems.find((item) => item.id === payload.id) ??
        state.campusEvents?.find((ev) => ev.id === payload.id);
      if (target) {
        isOptimistic = true;
        const nextCompleted = !target.completed;
        const isCampusTarget = Boolean(
          target.campusItem || state.campusEvents?.some((ev) => ev.id === payload.id),
        );
        const shouldRemove = nextCompleted && state.profile.ddlDeleteOnComplete && !isCampusTarget;
        setState((cur) => ({
          ...cur,
          ddlItems: shouldRemove
            ? cur.ddlItems.filter((item) => item.id !== payload.id)
            : cur.ddlItems.map((item) =>
                item.id === payload.id
                  ? {
                      ...item,
                      completed: nextCompleted,
                      completedAt: nextCompleted ? nowIso : null,
                      ...(nextCompleted && cur.profile.ddlDeleteOnComplete && item.campusItem
                        ? { hidden: true }
                        : {}),
                    }
                  : item,
              ),
          ...(cur.campusEvents
            ? {
                campusEvents: cur.campusEvents.map((ev) =>
                  ev.id === payload.id
                    ? {
                        ...ev,
                        completed: nextCompleted,
                        completedAt: nextCompleted ? nowIso : null,
                        ...(nextCompleted && cur.profile.ddlDeleteOnComplete
                          ? { hidden: true }
                          : {}),
                      }
                    : ev,
                ),
              }
            : {}),
          updatedAt: nowIso,
        }));
        feedbackKind = nextCompleted ? "success" : "soft";
        toastMsg = shouldRemove
          ? "已完成并自动移除"
          : nextCompleted
            ? "已划掉这项待办"
            : "已恢复为待办";
      }
    } else if (payload.action === "schedule_today" && payload.id) {
      isOptimistic = true;
      const nextScheduled = payload.scheduled !== false;
      const nextDate = nextScheduled ? todayKey : undefined;
      setState((cur) => ({
        ...cur,
        ddlItems: cur.ddlItems.map((item) =>
          item.id === payload.id
            ? { ...item, scheduledToday: nextScheduled, scheduledForDate: nextDate }
            : item,
        ),
        ...(cur.campusEvents
          ? {
              campusEvents: cur.campusEvents.map((ev) =>
                ev.id === payload.id
                  ? { ...ev, scheduledToday: nextScheduled, scheduledForDate: nextDate }
                  : ev,
              ),
            }
          : {}),
        updatedAt: nowIso,
      }));
      if (nextScheduled && notifications.ddlNudge.ddlId === payload.id) {
        setNotifications((cur) => ({
          ...cur,
          ddlNudge: { ...cur.ddlNudge, hasUrgent: false },
        }));
      }
      feedbackKind = "light";
      toastMsg = nextScheduled ? "已安排进今天先做" : "已取消今日安排";
    } else if ((payload.action === "delete" || payload.action === "hide_campus") && payload.id) {
      isOptimistic = true;
      setState((cur) => ({
        ...cur,
        ddlItems:
          payload.action === "hide_campus"
            ? cur.ddlItems.map((item) =>
                item.id === payload.id ? { ...item, hidden: true } : item,
              )
            : cur.ddlItems.reduce<typeof cur.ddlItems>((acc, item) => {
                if (item.id !== payload.id) {
                  acc.push(item);
                } else if (item.campusItem) {
                  acc.push({ ...item, hidden: true });
                }
                return acc;
              }, []),
        ...(cur.campusEvents
          ? {
              campusEvents: cur.campusEvents.map((ev) =>
                ev.id === payload.id ? { ...ev, hidden: true } : ev,
              ),
            }
          : {}),
        updatedAt: nowIso,
      }));
      feedbackKind = "soft";
      toastMsg = payload.action === "hide_campus" ? "已忽略并隐藏该导入项" : "已删除这项待办";
    } else if (payload.action === "clear_completed") {
      isOptimistic = true;
      setState((cur) => ({
        ...cur,
        ddlItems: cur.ddlItems.reduce<typeof cur.ddlItems>((acc, item) => {
          if (!item.completed) {
            acc.push(item);
          } else if (item.campusItem) {
            acc.push({ ...item, hidden: true });
          }
          return acc;
        }, []),
        ...(cur.campusEvents
          ? {
              campusEvents: cur.campusEvents.map((ev) =>
                ev.completed ? { ...ev, hidden: true } : ev,
              ),
            }
          : {}),
        updatedAt: nowIso,
      }));
      feedbackKind = "soft";
      toastMsg = "已清除已划掉的待办";
    }

    if (feedbackKind) triggerTactileFeedback(feedbackKind);
    if (toastMsg) showToast(toastMsg);

    const data = await postJson("/api/sleep-app/ddl", payload);
    if (data.ok) {
      if (seq === mutationSeqRef.current) applyServerPayload(data);
      if (payload.action === "add") {
        triggerTactileFeedback("success");
        showToast("已添加一条新待办");
      } else if (payload.action === "review_import") {
        triggerTactileFeedback("success");
        showToast("已核对确认并加入日程");
      }
      return { ok: true };
    } else if (isOptimistic && seq === mutationSeqRef.current) {
      setState(prevState);
      setNotifications(prevNotifications);
    }
    return {
      ok: false,
      error: typeof data.error === "string" && data.error ? data.error : "待办操作失败",
    };
  };

  const handleReviewImport = async (
    id: string,
    patch: ReviewImportPatch,
  ): Promise<{ ok: boolean; error?: string }> => {
    return handleDdlMutation({
      action: "review_import",
      id,
      ...patch,
    });
  };

  const handleImportDdl = async (payload: {
    source: "canvas_token" | "canvas_ics" | "apple" | "xiaomi" | "huawei";
    token?: string;
    icsUrl?: string;
    rawIcsText?: string;
    text?: string;
    dryRun?: boolean;
  }) => {
    const seq = ++mutationSeqRef.current;
    const extraHeaders = payload.token ? { "x-canvas-token": payload.token } : undefined;
    const data = await postJson(
      "/api/sleep-app/ddl/import",
      { ...payload, token: undefined },
      extraHeaders,
    );
    if (data.ok) {
      if (seq === mutationSeqRef.current) applyServerPayload(data);
      triggerTactileFeedback("success");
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
    const prevState = state;
    const seq = ++mutationSeqRef.current;

    const hasOptimisticProfileChange =
      !patch.resetDemo &&
      !patch.startFresh &&
      (patch.theme !== undefined ||
        patch.navScheme !== undefined ||
        patch.ddlDeleteOnComplete !== undefined ||
        patch.wearableBrand !== undefined);

    if (hasOptimisticProfileChange) {
      setState((cur) => ({
        ...cur,
        profile: {
          ...cur.profile,
          ...(patch.theme !== undefined ? { theme: patch.theme } : {}),
          ...(patch.navScheme !== undefined ? { navScheme: patch.navScheme } : {}),
          ...(patch.ddlDeleteOnComplete !== undefined
            ? { ddlDeleteOnComplete: patch.ddlDeleteOnComplete }
            : {}),
          ...(patch.wearableBrand !== undefined
            ? { wearableBrand: patch.wearableBrand }
            : {}),
        },
      }));

      if (patch.theme !== undefined) {
        syncNativeSystemBars(patch.theme);
        triggerTactileFeedback("light");
        showToast(patch.theme === "night" ? "已切到夜间柔黑" : "已切到暖纸白");
      } else if (patch.navScheme !== undefined) {
        triggerTactileFeedback("light");
        showToast(
          patch.navScheme === "dots" ? "已切到方案 A 底部胶囊" : "已切到方案 B 左侧栏",
        );
      } else if (patch.ddlDeleteOnComplete !== undefined) {
        triggerTactileFeedback("light");
        showToast(
          patch.ddlDeleteOnComplete ? "划掉后自动删除已开启" : "已改为先划掉保留",
        );
      } else if (patch.wearableBrand !== undefined) {
        triggerTactileFeedback("light");
        showToast("已切换常用设备");
      }
    }

    const data = await postJson("/api/sleep-app/settings", patch);
    if (data.ok) {
      if (seq === mutationSeqRef.current) applyServerPayload(data);
      if (patch.startFresh) {
        triggerTactileFeedback("soft");
        showToast("已清空示例，今晚就是你的第一晚");
      } else if (patch.resetDemo) {
        triggerTactileFeedback("soft");
        showToast("已恢复默认示例数据");
      }
      return { ok: true, state: data.state as SleepAppState | undefined };
    }

    if (hasOptimisticProfileChange && seq === mutationSeqRef.current) {
      setState(prevState);
      if (patch.theme !== undefined) {
        syncNativeSystemBars(prevState.profile.theme);
      }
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
    if (
      state.profile.navScheme !== "dots" ||
      anyOverlayOpen ||
      showSplash ||
      e.touches.length !== 1 ||
      isInteractiveTouchTarget(e.target)
    ) {
      swipeRef.current.active = false;
      swipeRef.current.axis = null;
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    swipeRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: Date.now(),
      axis: null,
      active: true,
    };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const swipe = swipeRef.current;
    if (!swipe.active || state.profile.navScheme !== "dots" || anyOverlayOpen) return;
    const touch = e.touches[0];
    if (!touch) return;

    const dx = touch.clientX - swipe.startX;
    const dy = touch.clientY - swipe.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (swipe.axis === null) {
      if (Math.max(absX, absY) < 10) return;
      if (absY >= absX) {
        swipe.axis = "y";
        return;
      }
      if (absX > absY * 1.25) {
        swipe.axis = "x";
        setShouldSnapBack(false);
        setIsDraggingPage(true);
      } else {
        return;
      }
    }

    if (swipe.axis === "x") {
      const atEdge = (activePage === 0 && dx > 0) || (activePage === 2 && dx < 0);
      const damped = atEdge
        ? Math.max(-64, Math.min(64, dx * 0.28))
        : Math.max(-180, Math.min(180, dx * 0.85));
      setDragOffsetX(damped);
    }
  };

  const finishTouchSwipe = (e: React.TouchEvent, cancelled: boolean) => {
    const swipe = swipeRef.current;
    if (!swipe.active) return;

    const { startX, startTime, axis } = swipe;
    swipe.active = false;
    swipe.axis = null;

    if (axis !== "x") {
      setIsDraggingPage(false);
      setDragOffsetX(0);
      return;
    }

    let didNavigate = false;
    if (!cancelled && state.profile.navScheme === "dots") {
      const endX = e.changedTouches[0]?.clientX ?? startX;
      const dx = endX - startX;
      const dt = Math.max(1, Date.now() - startTime);
      const velocity = Math.abs(dx) / dt;

      if (Math.abs(dx) > 52 || velocity > 0.35) {
        if (dx < 0 && activePage < 2) {
          didNavigate = true;
          goToPage((activePage + 1) as 0 | 1 | 2);
        } else if (dx > 0 && activePage > 0) {
          didNavigate = true;
          goToPage((activePage - 1) as 0 | 1 | 2);
        }
      }
    }

    setShouldSnapBack(!didNavigate);
    setIsDraggingPage(false);
    setDragOffsetX(0);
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
        onTouchMove={handleTouchMove}
        onTouchEnd={(e) => finishTouchSwipe(e, false)}
        onTouchCancel={(e) => finishTouchSwipe(e, true)}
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
                onClick={() => {
                  triggerTactileFeedback("light");
                  setSidebarOpen(true);
                }}
                aria-label="打开左侧导航"
                data-testid="open-sidebar-btn"
                className={`sleep-press shrink-0 rounded-xl border p-1.5 ${
                  isNight ? "border-[#2D323C] hover:bg-[#1E222A]" : "border-[#E3DFD6] hover:bg-white"
                }`}
              >
                <Menu className="h-4 w-4" />
              </button>
            )}
            <div className="shrink-0">
              <h1 className="whitespace-nowrap text-sm font-semibold tracking-tight">晚安小记</h1>
              <p className={`whitespace-nowrap text-[11px] ${isNight ? "text-[#9D9890]" : "text-[#6E6A63]"}`}>
                {PAGE_LABELS[activePage]}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {!isInstalledAndroidOrStandalone && (
              <button
                type="button"
                onClick={() => {
                  triggerTactileFeedback("light");
                  setAndroidInstallOpen(true);
                }}
                data-testid="open-android-install-btn"
                className={`sleep-press inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-medium ${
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
                triggerTactileFeedback("light");
                setFlowAutoStartBreathing(false);
                setFlowInitialStage(resolveCompanionStage(new Date()));
                setFlowOpen(true);
              }}
              data-testid="open-notification-flow-btn"
              className={`sleep-press inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] sm:px-2.5 sm:text-xs ${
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
              className={`sleep-press shrink-0 rounded-full border p-1.5 ${
                isNight ? "border-[#2D323C] bg-[#1B1E24]" : "border-[#E3DFD6] bg-white"
              }`}
            >
              {isNight ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                triggerTactileFeedback("light");
                setSettingsOpen(true);
              }}
              aria-label="打开设置"
              data-testid="open-settings-btn"
              className={`sleep-press shrink-0 rounded-full border p-1.5 ${
                isNight ? "border-[#2D323C] bg-[#1B1E24]" : "border-[#E3DFD6] bg-white"
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Active Core Page Content */}
        <main
          className="min-w-0 flex-1 px-4 pt-4 pb-24"
          style={{
            transform: dragOffsetX !== 0 ? `translate3d(${dragOffsetX}px, 0, 0)` : undefined,
            transition:
              isDraggingPage || !shouldSnapBack
                ? "none"
                : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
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
                onClick={() => {
                  triggerTactileFeedback("soft");
                  setErrorBanner(null);
                }}
                aria-label="关闭提示"
                className="sleep-press p-0.5 opacity-80"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <div
            key={activePage}
            className={
              pageSlideDir === "left"
                ? "sleep-page-slide-left"
                : pageSlideDir === "right"
                  ? "sleep-page-slide-right"
                  : ""
            }
          >
            {activePage === 0 && (
              <TonightHomeView
                theme={state.profile.theme}
                profile={state.profile}
                reasonPresets={state.reasonPresets}
                tonightPlan={state.tonightPlan}
                calendarDays={state.calendarDays}
                campusEvents={state.campusEvents}
                campusTerm={state.campusTerm}
                tonightCapsule={state.tonightCapsule ?? null}
                pendingMorningCapsule={state.pendingMorningCapsule ?? null}
                latestWakeEvent={state.latestWakeEvent}
                ddlNudge={notifications.ddlNudge}
                psychRouting={notifications.psychRouting}
                parkedDdlTitle={
                  mergeCampusTodos(state).find(
                    (item) =>
                      item.id === state.tonightPlan.parkedDdlId &&
                      !item.completed &&
                      item.parkedFromCycleDate === state.tonightPlan.date,
                  )?.title ?? null
                }
                onSelectTonightPlan={handleSelectTonightPlan}
                onSetCapsule={handleSetCapsule}
                onUnsealCapsule={handleUnsealCapsule}
                onRecordMorningFeel={handleRecordMorningFeel}
                onOpenBedtimeModal={() => {
                  setFlowAutoStartBreathing(false);
                  setFlowInitialStage(4);
                  setFlowOpen(true);
                }}
                onScheduleUrgentDdl={async (id) => {
                  await handleDdlMutation({ action: "schedule_today", id });
                }}
                onParkDdl={handleParkDdl}
                onTriggerGuiltFree20m={async () => {
                  await handleCompleteWinddown({ action: "guilt_free_20m" });
                }}
                onStartBreathingFromHome={() => {
                  setFlowInitialStage(4);
                  setFlowAutoStartBreathing(true);
                  setFlowOpen(true);
                }}
                onLogMicroSignal={handleLogMicroSignal}
                onGoToDdlPage={() => goToPage(2)}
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
                ddlItems={state.ddlItems}
                campusEvents={state.campusEvents}
                tonightCycleDate={state.tonightPlan.date}
                deleteOnComplete={state.profile.ddlDeleteOnComplete}
                onToggleDeleteOnComplete={async (nextVal) => {
                  await handleSaveSettings({ ddlDeleteOnComplete: nextVal });
                }}
                onAddDdl={async (payload) => {
                  await handleDdlMutation({ action: "add", ...payload });
                }}
                onToggleDdl={async (id) => {
                  await handleDdlMutation({ action: "toggle", id });
                }}
                onDeleteDdl={async (id) => {
                  await handleDdlMutation({ action: "delete", id });
                }}
                onClearCompleted={async () => {
                  await handleDdlMutation({ action: "clear_completed" });
                }}
                onScheduleToday={async (id, scheduled) => {
                  await handleDdlMutation({ action: "schedule_today", id, scheduled });
                }}
                onReviewImport={handleReviewImport}
                onHideCampus={async (id) => {
                  await handleDdlMutation({ action: "hide_campus", id });
                }}
                onOpenImport={() => setImportOpen(true)}
              />
            )}
          </div>
        </main>

        {/* Action Toast Feedback */}
        {toastState && (
          <div
            key={toastState.id}
            role="status"
            aria-live="polite"
            data-testid="sleep-action-toast"
            style={{ bottom: "calc(5rem + env(safe-area-inset-bottom, 0px))" }}
            className={`sleep-toast-enter pointer-events-none fixed bottom-20 left-1/2 z-[60] max-w-[calc(100vw-2rem)] -translate-x-1/2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-center text-xs font-medium shadow-md backdrop-blur-md ${
              isNight
                ? "border-[#365C43] bg-[#182920]/95 text-[#CBEFD7]"
                : "border-[#2D5A3D] bg-[#21452E]/95 text-[#F6FAF7]"
            }`}
          >
            {toastState.text}
          </div>
        )}

        {/* Scheme A: Thumb-Friendly Bottom 3-Segment Capsule Dock + Swipe Navigation */}
        {state.profile.navScheme === "dots" && (
          <nav
            aria-label="底部三圆点导航"
            data-testid="nav-scheme-dots"
            style={{ bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
            className={`fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border p-1 shadow-md backdrop-blur-md ${
              isNight
                ? "border-[#2D323C] bg-[#1B1E24]/95"
                : "border-[#E3DFD6] bg-white/95"
            }`}
          >
            {PAGE_NAV_ITEMS.map(({ idx, label, icon: Icon }) => {
              const isCurrent = activePage === idx;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => goToPage(idx)}
                  aria-label={label}
                  aria-current={isCurrent ? "page" : undefined}
                  data-testid={`dot-nav-${idx}`}
                  className={`sleep-press inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs ${
                    isCurrent
                      ? isNight
                        ? "bg-[#1F3D2D] font-semibold text-[#C8F3D6] shadow-xs ring-1 ring-[#3D6E4F]"
                        : "bg-[#2F5E40] font-semibold text-white shadow-xs"
                      : isNight
                        ? "text-[#A7A299] hover:bg-[#242832] hover:text-[#EFECE6]"
                        : "text-[#5C574E] hover:bg-[#F3EFE6] hover:text-[#1C1B18]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Scheme B: Left Slide-Out Sidebar Drawer */}
        {state.profile.navScheme === "sidebar" && sidebarOpen && (
          <div
            className="sleep-sheet-backdrop fixed inset-0 z-40 flex bg-black/40"
            data-testid="nav-scheme-sidebar-drawer"
          >
            <aside
              className={`sleep-sidebar-panel flex h-full w-64 flex-col justify-between border-r p-4 shadow-xl ${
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
                    onClick={() => {
                      triggerTactileFeedback("soft");
                      setSidebarOpen(false);
                    }}
                    aria-label="关闭侧边栏"
                    className="sleep-press rounded-lg p-1 opacity-70"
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
                          goToPage(item.idx);
                          setSidebarOpen(false);
                        }}
                        data-testid={`sidebar-nav-${item.idx}`}
                        className={`sleep-press-subtle flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm ${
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
                className={`sleep-press rounded-xl border px-3 py-2 text-left text-xs ${
                  isNight ? "border-[#2D323C]" : "border-[#E3DFD6] bg-white"
                }`}
              >
                切回方案 A（底部三圆点左滑）
              </button>
            </aside>
            <div
              className="flex-1"
              onClick={() => {
                triggerTactileFeedback("soft");
                setSidebarOpen(false);
              }}
            />
          </div>
        )}

        {/* Drawers & Modals */}
        {flowOpen && (
          <NotificationFlowDrawer
            open={flowOpen}
            initialStage={flowInitialStage}
            autoStartBreathing={flowAutoStartBreathing}
            theme={state.profile.theme}
            profile={state.profile}
            tonightPlan={state.tonightPlan}
            tonightCapsule={state.tonightCapsule ?? null}
            latestWakeTime={state.latestWakeEvent.wakeTime}
            notifications={notifications}
            onClose={() => {
              setFlowOpen(false);
              setFlowAutoStartBreathing(false);
            }}
            onLogMicroSignal={handleLogMicroSignal}
            onSimulateWake={handleSimulateWake}
            onSelectTonightPlan={handleSelectTonightPlan}
            onScheduleDdlToday={async (id) => {
              await handleDdlMutation({ action: "schedule_today", id });
            }}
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
            focusSection={settingsFocusSection}
            profile={state.profile}
            reasonPresets={state.reasonPresets}
            onClose={() => {
              setSettingsOpen(false);
              setSettingsFocusSection(null);
            }}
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
