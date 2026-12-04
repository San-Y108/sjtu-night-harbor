"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, Compass, Moon, SlidersHorizontal, Sparkles, Sun } from "lucide-react";
import type {
  BedtimeStepKey,
  CaffeineLogEntry,
  CaffeinePresetKey,
  CoachSuggestedActionType,
  DeadlineItem,
  DelaStatusResponse,
  DemoPersonaKey,
  DensityMode,
  EveningShutdownLog,
  InsightsAnalytics,
  Locale,
  MorningCheckinLog,
  NormalizedSleepSession,
  PilotMetricsSummary,
  SelfExperiment,
  ThemeMode,
  TimeBlockRecommendation,
  UserProfile,
} from "@/lib/types";
import {
  CaffeineSheet,
  MeTimeSheet,
  MorningSheet,
  RecoverySheet,
} from "./ActionSheets";
import { BedtimeZenView } from "./BedtimeZenView";
import { BrowserGates } from "./BrowserGates";
import { ChronotypeQuizSheet } from "./ChronotypeQuizSheet";
import { CoachSheet } from "./CoachSheet";
import { ConnectView } from "./ConnectView";
import { DormPactSheet } from "./DormPactSheet";
import { InsightsView } from "./InsightsView";
import { NapTimerSheet } from "./NapTimerSheet";
import { PilotBatterySheet } from "./PilotBatterySheet";
import { RitualSheet } from "./RitualSheet";
import { SanctuaryBackdrop } from "./SanctuaryBackdrop";
import { TodayView } from "./TodayView";
import { TomorrowPlannerSheet } from "./TomorrowPlannerSheet";
import { ShareAppSheet } from "./ShareAppSheet";
import { TonightDockedCard } from "./TonightDockedCard";
import { ToolkitSheet } from "./ToolkitSheet";
import { WelcomeGuideSheet } from "./WelcomeGuideSheet";
import {
  MorningPrefill,
  V4Tab,
  getShanghaiPartsFromIso,
  getStoredCanvasTokenSnapshot,
  t,
} from "./types-ui";
import { useSafeReducedMotion } from "./useSafeReducedMotion";

export interface NightHarborAppProps {
  initialProfile: UserProfile;
  initialDeadlines: DeadlineItem[];
  initialLatestSession: NormalizedSleepSession | null;
  initialLatestShutdown: EveningShutdownLog | null;
  initialTodayCheckin: MorningCheckinLog | null;
  initialPrefill: MorningPrefill;
  initialSummary: PilotMetricsSummary;
  initialInsights: InsightsAnalytics;
  initialDelaStatus: DelaStatusResponse;
  initialCaffeineLogs?: CaffeineLogEntry[];
  initialPlannerBlocks?: TimeBlockRecommendation[];
  initialExperiments?: SelfExperiment[];
  initialDensityMode?: DensityMode;
  serverNowIso: string;
  isCloudDeploy: boolean;
  ambientPeersCount: number;
  initialLocale: Locale;
  initialTheme: ThemeMode;
}

const subscribeNoop = () => () => {};
const getPilotQuerySnapshot = () =>
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("pilot") === "1";

export function NightHarborApp({
  initialProfile,
  initialDeadlines,
  initialLatestSession,
  initialLatestShutdown,
  initialTodayCheckin,
  initialPrefill,
  initialSummary,
  initialInsights,
  initialDelaStatus,
  initialCaffeineLogs,
  initialPlannerBlocks,
  initialExperiments,
  initialDensityMode,
  serverNowIso,
  isCloudDeploy,
  ambientPeersCount: initialPeersCount,
  initialLocale,
  initialTheme,
}: NightHarborAppProps) {
  const prefersReducedMotion = useSafeReducedMotion();

  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);
  const [densityMode, setDensityMode] = useState<DensityMode>(
    initialDensityMode ?? initialProfile.densityMode ?? "auto",
  );
  const [clockNowIso, setClockNowIso] = useState(serverNowIso);

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>(initialDeadlines);
  const [caffeineLogs, setCaffeineLogs] = useState<CaffeineLogEntry[]>(
    initialCaffeineLogs ?? [],
  );
  const [plannerBlocks, setPlannerBlocks] = useState<TimeBlockRecommendation[]>(
    initialPlannerBlocks ?? [],
  );
  const [experiments, setExperiments] = useState<SelfExperiment[]>(
    initialExperiments ?? [],
  );
  const [latestSession, setLatestSession] =
    useState<NormalizedSleepSession | null>(initialLatestSession);
  const [, setLatestShutdown] = useState<EveningShutdownLog | null>(
    initialLatestShutdown,
  );
  const [todayCheckin, setTodayCheckin] = useState<MorningCheckinLog | null>(
    initialTodayCheckin,
  );
  const [prefill, setPrefill] = useState<MorningPrefill>(initialPrefill);
  const [summary, setSummary] = useState<PilotMetricsSummary>(initialSummary);
  const [insights, setInsights] = useState<InsightsAnalytics>(initialInsights);
  const [delaStatus, setDelaStatus] =
    useState<DelaStatusResponse>(initialDelaStatus);
  const [ambientPeersCount, setAmbientPeersCount] = useState<number>(
    initialPeersCount,
  );

  const [activeTab, setActiveTab] = useState<V4Tab>("today");

  // Focused action sheets
  const [meTimeSheetOpen, setMeTimeSheetOpen] = useState(false);
  const [ddlSheetOpen, setDdlSheetOpen] = useState(false);
  const [morningSheetOpen, setMorningSheetOpen] = useState(false);
  const [recoverySheetOpen, setRecoverySheetOpen] = useState(false);
  const [caffeineSheetOpen, setCaffeineSheetOpen] = useState(false);
  const [plannerSheetOpen, setPlannerSheetOpen] = useState(false);
  const [plannerBusy, setPlannerBusy] = useState(false);
  const [dormPactSheetOpen, setDormPactSheetOpen] = useState(false);
  const [coachSheetOpen, setCoachSheetOpen] = useState(false);
  const [pilotBatteryOpen, setPilotBatteryOpen] = useState(false);
  const [chronotypeQuizOpen, setChronotypeQuizOpen] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState<"breath" | "shuffle">("breath");
  const [refreshingCanvas, setRefreshingCanvas] = useState(false);
  const [napSheetOpen, setNapSheetOpen] = useState(false);
  const [dockedCardOpen, setDockedCardOpen] = useState(false);
  const [toolkitSheetOpen, setToolkitSheetOpen] = useState(false);
  const [welcomeGuideOpen, setWelcomeGuideOpen] = useState(false);
  const [shareAppOpen, setShareAppOpen] = useState(false);

  const [manualPilotControls, setManualPilotControls] = useState(false);
  const pilotFromQuery = useSyncExternalStore(
    subscribeNoop,
    getPilotQuerySnapshot,
    () => false,
  );
  const showPilotControls = manualPilotControls || pilotFromQuery;

  const [clearingDemo, setClearingDemo] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Me-Time countdown state
  const [meTimeActive, setMeTimeActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(
    (initialProfile.meTimeMinutes || 15) * 60,
  );
  const [timerRunning, setTimerRunning] = useState(false);
  const [meTimeCompleted, setMeTimeCompleted] = useState(false);
  const [breakpointBookmark, setBreakpointBookmark] = useState(
    initialLatestShutdown?.breakpointBookmark || "",
  );

  const serverNowMs = Date.parse(serverNowIso) || 0;

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockNowIso(new Date().toISOString());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  const shanghaiParts = getShanghaiPartsFromIso(clockNowIso);
  const isAutoNightWindow =
    (shanghaiParts.hour === 22 && shanghaiParts.minute >= 30) ||
    shanghaiParts.hour >= 23 ||
    shanghaiParts.hour < 5;
  const isZenActive =
    densityMode === "zen" || (densityMode === "auto" && isAutoNightWindow);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = theme;
      document.documentElement.lang = locale === "en" ? "en" : "zh-CN";
    }
  }, [theme, locale]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setMeTimeCompleted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 4500);
  }, []);

  const refreshState = useCallback(async (overrideLocale?: Locale) => {
    const locQuery = overrideLocale ? `?locale=${overrideLocale}` : "";
    try {
      const [morningRes, delaRes, profileRes, cafRes, plannerRes, expRes] = await Promise.all([
        fetch(`/api/morning/checkin${locQuery}`, { cache: "no-store" }),
        fetch(`/api/dela/status${locQuery}`, { cache: "no-store" }),
        fetch(`/api/profile${locQuery}`, { cache: "no-store" }),
        fetch(`/api/caffeine${locQuery}`, { cache: "no-store" }),
        fetch(`/api/planner/blocks${locQuery}`, { cache: "no-store" }),
        fetch(`/api/experiments${locQuery}`, { cache: "no-store" }),
      ]);
      if (morningRes.ok) {
        const data = await morningRes.json();
        if (data.todayCheckin !== undefined) setTodayCheckin(data.todayCheckin);
        if (data.latestSession !== undefined) setLatestSession(data.latestSession);
        if (data.latestShutdown !== undefined) setLatestShutdown(data.latestShutdown);
        if (data.prefill) setPrefill(data.prefill);
        if (data.summary) setSummary(data.summary);
        if (data.insights) setInsights(data.insights);
        if (Array.isArray(data.caffeineLogs)) setCaffeineLogs(data.caffeineLogs);
        if (Array.isArray(data.plannerBlocks)) setPlannerBlocks(data.plannerBlocks);
        if (typeof data.ambientPeersCount === "number") {
          setAmbientPeersCount(data.ambientPeersCount);
        }
      }
      if (delaRes.ok) {
        const dData = (await delaRes.json()) as DelaStatusResponse;
        setDelaStatus(dData);
      }
      if (profileRes.ok) {
        const pData = await profileRes.json();
        if (pData.profile) setProfile(pData.profile);
        if (pData.insights) setInsights(pData.insights);
        if (Array.isArray(pData.caffeineLogs)) setCaffeineLogs(pData.caffeineLogs);
        if (Array.isArray(pData.plannerBlocks)) setPlannerBlocks(pData.plannerBlocks);
        if (Array.isArray(pData.experiments)) setExperiments(pData.experiments);
        if (typeof pData.ambientPeersCount === "number") {
          setAmbientPeersCount(pData.ambientPeersCount);
        }
      }
      if (cafRes.ok) {
        const cData = await cafRes.json();
        if (Array.isArray(cData.todayLogs)) setCaffeineLogs(cData.todayLogs);
        if (cData.insights) setInsights(cData.insights);
      }
      if (plannerRes.ok) {
        const plData = await plannerRes.json();
        if (Array.isArray(plData.blocks)) setPlannerBlocks(plData.blocks);
        if (plData.insights) setInsights(plData.insights);
      }
      if (expRes.ok) {
        const exData = await expRes.json();
        if (Array.isArray(exData.experiments)) setExperiments(exData.experiments);
        if (exData.insights) setInsights(exData.insights);
      }
    } catch {
      // silent offline fallback
    }
  }, []);

  const handleAddCaffeine = async (payload: {
    timeHHmm: string;
    mg: number;
    presetKey: CaffeinePresetKey;
    labelZh: string;
    labelEn: string;
  }) => {
    const res = await fetch("/api/caffeine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok) {
      if (Array.isArray(data.todayLogs)) setCaffeineLogs(data.todayLogs);
      if (data.insights) setInsights(data.insights);
      showToast(
        t(
          locale,
          `已记下 ${payload.timeHHmm} ${payload.labelZh} (${payload.mg}mg)`,
          `Logged ${payload.labelEn} (${payload.mg}mg) at ${payload.timeHHmm}`,
        ),
      );
    }
  };

  const handleDeleteCaffeine = async (id: string) => {
    const res = await fetch(`/api/caffeine?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok) {
      if (Array.isArray(data.todayLogs)) setCaffeineLogs(data.todayLogs);
      if (data.insights) setInsights(data.insights);
    }
  };

  const handlePlannerAction = async (
    action: "accept_all" | "toggle_block" | "regenerate",
    blockId?: string,
  ) => {
    setPlannerBusy(true);
    try {
      const res = await fetch("/api/planner/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          blockId,
          blocks: action === "accept_all" ? plannerBlocks : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (Array.isArray(data.blocks)) setPlannerBlocks(data.blocks);
        if (Array.isArray(data.deadlines)) setDeadlines(data.deadlines);
        if (data.insights) setInsights(data.insights);
        if (action === "accept_all") {
          setPlannerSheetOpen(false);
          showToast(
            t(
              locale,
              "已采纳明日精力排期，并同步停靠对应 DDL 时段",
              "Applied tomorrow's plan & synced DDL parking slots",
            ),
          );
        } else if (action === "regenerate") {
          showToast(
            t(
              locale,
              "已按明日课表与精力波峰重新匹配",
              "Regenerated tomorrow's energy-matched blocks",
            ),
          );
        }
      }
    } finally {
      setPlannerBusy(false);
    }
  };

  const handleExperimentAction = async (payload: {
    action: "start_preset" | "log_today" | "stop";
    presetKey?: string;
    experimentId?: string;
    adhered?: boolean;
  }) => {
    const res = await fetch("/api/experiments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok) {
      if (Array.isArray(data.experiments)) setExperiments(data.experiments);
      if (data.insights) setInsights(data.insights);
      if (payload.action === "log_today") {
        showToast(
          payload.adhered
            ? t(locale, "已记下今日坚持，继续保持这份节奏", "Logged today's habit win")
            : t(locale, "已温柔记录，明天再试一次就行", "Logged gently—we can try again tomorrow"),
        );
      } else if (payload.action === "start_preset") {
        showToast(t(locale, "已开启 7 天睡眠小实验", "Started 7-day habit experiment"));
      }
    }
  };

  const handleSelectDensity = useCallback(async (nextMode: DensityMode) => {
    setDensityMode(nextMode);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ densityMode: nextMode }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.profile) setProfile(data.profile);
      }
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;

      if (e.key === "1") {
        setActiveTab("today");
        if (isZenActive) {
          void handleSelectDensity("studio");
        }
      } else if (e.key === "2") {
        setActiveTab("insights");
        if (isZenActive) {
          void handleSelectDensity("studio");
        }
      } else if (e.key === "3") {
        setActiveTab("connect");
        if (isZenActive) {
          void handleSelectDensity("studio");
        }
      } else if (e.key === "z" || e.key === "Z") {
        void handleSelectDensity(isZenActive ? "studio" : "zen");
      } else if (e.key === "t" || e.key === "T") {
        setToolkitSheetOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isZenActive, handleSelectDensity]);

  const handleProfilePatch = async (patch: {
    finalsMode?: boolean;
    finalsAnchorHours?: 4.5 | 6.0;
    dormQuietMode?: boolean;
    toggleMorningDaylightToday?: boolean;
    chronotypeQuizAnswers?: number[];
    syncTargetBedtime?: boolean;
    bedtimeFlowSteps?: BedtimeStepKey[];
  }) => {
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t(locale, "更新失败", "Update failed"));
      }
      if (data.profile) setProfile(data.profile);
      if (data.insights) setInsights(data.insights);
      if (Array.isArray(data.plannerBlocks)) setPlannerBlocks(data.plannerBlocks);
      if (patch.bedtimeFlowSteps) {
        showToast(
          t(locale, "已保存睡前 3 步流程并同步至极简模式", "Saved 3-step bedtime flow to Zen Mode"),
        );
      } else if (patch.chronotypeQuizAnswers) {
        showToast(
          t(
            locale,
            "已根据 5 题校准你的 24 小时生物钟与建议窗",
            "Calibrated your 24h body clock & timing windows",
          ),
        );
      } else if (patch.toggleMorningDaylightToday) {
        showToast(
          data.morningDaylightDoneToday
            ? t(locale, "已记下今日自然光采光，昼夜节律更稳了", "Logged today's outdoor daylight")
            : t(locale, "已取消今日自然光标记", "Unchecked today's outdoor daylight"),
        );
      } else if (patch.finalsMode !== undefined) {
        showToast(
          patch.finalsMode
            ? t(locale, "已开启期末周底线护航模式", "Finals survival mode enabled")
            : t(locale, "已切回日常作息节律模式", "Switched back to regular schedule mode"),
        );
      } else if (patch.dormQuietMode !== undefined) {
        showToast(
          patch.dormQuietMode
            ? t(locale, "已开启寝室静音护眠模式", "Dorm Quiet Mode enabled")
            : t(locale, "已关闭寝室静音护眠模式", "Dorm Quiet Mode turned off"),
        );
      }
    } catch (err) {
      if (patch.chronotypeQuizAnswers) {
        throw err;
      }
      // ignore offline for quiet toggles
    }
  };

  const handleToggleTheme = async () => {
    const nextTheme: ThemeMode = theme === "dark" ? "warm-light" : "dark";
    setTheme(nextTheme);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = nextTheme;
    }
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: nextTheme }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.profile) setProfile(data.profile);
      }
    } catch {
      // ignore offline
    }
  };

  const handleToggleLocale = async () => {
    const nextLocale: Locale = locale === "zh" ? "en" : "zh";
    setLocale(nextLocale);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: nextLocale }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.profile) setProfile(data.profile);
        if (data.deadlines) setDeadlines(data.deadlines);
        if (data.insights) setInsights(data.insights);
        if (data.delaStatus) setDelaStatus(data.delaStatus);
        if (Array.isArray(data.caffeineLogs)) setCaffeineLogs(data.caffeineLogs);
        if (Array.isArray(data.plannerBlocks)) setPlannerBlocks(data.plannerBlocks);
        if (Array.isArray(data.experiments)) setExperiments(data.experiments);
      }
      await refreshState(nextLocale);
    } catch {
      // ignore offline
    }
  };

  const handleDemoSwitch = async (
    action: "load" | "clear",
    preset?: DemoPersonaKey,
  ) => {
    setClearingDemo(true);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, preset }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      if (data.profile) setProfile(data.profile);
      if (data.deadlines) setDeadlines(data.deadlines);
      if (Array.isArray(data.caffeineLogs)) setCaffeineLogs(data.caffeineLogs);
      if (Array.isArray(data.plannerBlocks)) setPlannerBlocks(data.plannerBlocks);
      if (Array.isArray(data.experiments)) setExperiments(data.experiments);
      if (data.todayCheckin !== undefined) setTodayCheckin(data.todayCheckin);
      if (data.latestSession !== undefined) setLatestSession(data.latestSession);
      if (data.latestShutdown !== undefined) setLatestShutdown(data.latestShutdown);
      if (data.prefill) setPrefill(data.prefill);
      if (data.summary) setSummary(data.summary);
      if (data.insights) setInsights(data.insights);
      if (data.delaStatus) setDelaStatus(data.delaStatus);
      if (typeof data.ambientPeersCount === "number") {
        setAmbientPeersCount(data.ambientPeersCount);
      }
      showToast(
        action === "clear"
          ? t(locale, "已清空示例数据，现在只记录你自己的作息", "Sample cleared. Now tracking your own nights")
          : t(locale, "已加载 7 天交大示例视角", "Loaded 7-day SJTU showcase"),
      );
    } catch {
      showToast(t(locale, "切换示例状态失败，请稍后重试", "Could not switch demo state"));
    } finally {
      setClearingDemo(false);
    }
  };

  const handleCoachAction = (actionType: CoachSuggestedActionType) => {
    if (actionType === "open_nap") {
      if (isZenActive) {
        setPlannerSheetOpen(true);
      } else {
        document
          .getElementById("smart-nap-strip")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } else if (actionType === "open_ritual") {
      setDdlSheetOpen(true);
    } else if (actionType === "open_zen") {
      handleSelectDensity("zen");
    } else if (actionType === "enable_finals") {
      handleProfilePatch({ finalsMode: true });
    } else if (actionType === "open_caffeine") {
      setCaffeineSheetOpen(true);
    } else if (actionType === "open_planner") {
      setPlannerSheetOpen(true);
    }
  };

  const handleRefreshCanvas = async () => {
    const token = getStoredCanvasTokenSnapshot().trim();
    const icsUrl = profile.canvasIcsUrl;
    if (!token && !icsUrl) return;
    setRefreshingCanvas(true);
    try {
      const res = await fetch("/api/canvas/sync", {
        method: "POST",
        headers: token
          ? { "Content-Type": "application/json", "x-canvas-token": token }
          : { "Content-Type": "application/json" },
        body: JSON.stringify(token ? { mode: "canvas_api" } : { icsUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t(locale, "Canvas 刷新失败", "Canvas refresh failed"));
      }
      if (Array.isArray(data.deadlines)) setDeadlines(data.deadlines);
      if (data.profile) setProfile(data.profile);
      if (data.insights) setInsights(data.insights);
      if (Array.isArray(data.plannerBlocks)) setPlannerBlocks(data.plannerBlocks);
      showToast(
        t(
          locale,
          `已刷新 Canvas：当前 ${data.openCount ?? 0} 项待处理任务`,
          `Canvas refreshed: ${data.openCount ?? 0} open task(s)`,
        ),
      );
      refreshState();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t(locale, "Canvas 刷新失败", "Canvas refresh failed"),
      );
    } finally {
      setRefreshingCanvas(false);
    }
  };

  const handleToggleMeTimeRun = () => {
    if (!meTimeActive) {
      setMeTimeActive(true);
      setSecondsLeft((profile.meTimeMinutes || 15) * 60);
      setMeTimeCompleted(false);
      setTimerRunning(true);
      return;
    }
    setMeTimeCompleted(false);
    setTimerRunning((r) => !r);
  };

  const handleProfileUpdated = (updated: UserProfile) => {
    setProfile(updated);
    if (!timerRunning) {
      setSecondsLeft((updated.meTimeMinutes || 15) * 60);
    }
    refreshState();
  };

  const tabs: Array<{
    id: V4Tab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "today", label: t(locale, "今日", "Today"), icon: Compass },
    { id: "insights", label: t(locale, "洞察", "Insights"), icon: BarChart3 },
    { id: "connect", label: t(locale, "连接", "Connect"), icon: SlidersHorizontal },
  ];

  return (
    <div
      data-theme={theme}
      className="relative min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200"
    >
      <SanctuaryBackdrop />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 md:px-8">
        <BrowserGates locale={locale} />

        {/* Top Header: Single-Row Compact Utility Bar (fits 390px mobile) */}
        <header className="flex items-center justify-between gap-1.5 pt-4 pb-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber-soft)]">
              <span className="h-2 w-2 rounded-full bg-[var(--accent-amber)]" />
            </span>
            <span className="font-sanctuary truncate text-sm font-semibold tracking-wide text-[var(--text-primary)] sm:text-base">
              <span className="sm:hidden">{t(locale, "夜泊", "Harbor")}</span>
              <span className="hidden sm:inline">
                {t(locale, "夜泊 Night Harbor", "Night Harbor")}
              </span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {profile.isDemoMode && (
              <button
                type="button"
                disabled={clearingDemo}
                onClick={() => handleDemoSwitch("clear")}
                className="hidden min-h-[32px] items-center gap-1.5 rounded-full bg-[var(--accent-amber-soft)] px-2.5 text-[11px] text-[var(--accent-amber)] ring-1 ring-[var(--accent-amber)]/25 transition-colors hover:opacity-85 disabled:opacity-60 sm:inline-flex"
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>
                  {clearingDemo
                    ? t(locale, "清空中...", "Clearing...")
                    : t(locale, "清空示例", "Clear Demo")}
                </span>
              </button>
            )}

            {/* Compact Dual-Density Switcher (Auto / Studio / Zen) */}
            <div
              role="group"
              aria-label={t(locale, "界面密度模式", "Interface density mode")}
              className="inline-flex items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5"
            >
              {(
                [
                  { id: "auto", zh: "自动", en: "Auto" },
                  { id: "studio", zh: "探索", en: "Studio" },
                  { id: "zen", zh: "极简", en: "Zen" },
                ] as const
              ).map((opt) => {
                const selected = densityMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectDensity(opt.id)}
                    className={`min-h-[26px] rounded-full px-2 text-[10px] font-medium transition-colors ${
                      selected
                        ? "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {locale === "en" ? opt.en : opt.zh}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={t(locale, "切换暗夜或暖白主题", "Toggle dark or warm light theme")}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:px-2.5 sm:text-[11px]"
            >
              {theme === "dark" ? (
                <>
                  <Moon className="h-3 w-3 text-[var(--accent-amber)]" />
                  <span>{t(locale, "暗夜", "Night")}</span>
                </>
              ) : (
                <>
                  <Sun className="h-3 w-3 text-[var(--accent-amber)]" />
                  <span>{t(locale, "暖白", "Warm")}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleLocale}
              aria-label={t(locale, "切换中英文", "Switch Chinese / English")}
              className="inline-flex min-h-[32px] items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[10px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] sm:text-[11px]"
            >
              {locale === "zh" ? "中/EN" : "EN/中"}
            </button>

            <button
              type="button"
              aria-label={t(locale, "进入深夜护航", "Open Late-Night Calm")}
              onClick={() => setRecoverySheetOpen(true)}
              className="flex h-[32px] w-[32px] items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-amber)] hover:bg-[var(--bg-subtle)]"
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {toastMessage && (
          <div className="mb-3 flex justify-center">
            <span className="rounded-full bg-[var(--accent-sage-soft)] px-4 py-1.5 text-xs text-[var(--accent-sage)] ring-1 ring-[var(--accent-sage)]/25">
              {toastMessage}
            </span>
          </div>
        )}

        {/* Active View: Bedtime Zen Sanctuary vs Full Studio Tabs */}
        <main className={`flex-1 pt-2 ${isZenActive ? "pb-10" : "pb-28"}`}>
          <AnimatePresence mode="wait">
            {isZenActive ? (
              <motion.div
                key={`zen-${locale}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              >
                <BedtimeZenView
                  locale={locale}
                  targetBedtime={profile.targetBedtime}
                  tomorrowClassAdvice={delaStatus.tomorrowClassAdvice}
                  ambientPeersCount={ambientPeersCount}
                  dormQuietMode={Boolean(profile.dormQuietMode)}
                  bedtimeFlowSteps={profile.bedtimeFlowSteps}
                  onOpenDdlSheet={() => setDdlSheetOpen(true)}
                  onOpenMeTime={() => setMeTimeSheetOpen(true)}
                  onOpenRecoverySheet={(mode) => {
                    setRecoveryMode(mode ?? "breath");
                    setRecoverySheetOpen(true);
                  }}
                  onOpenDockedCard={() => setDockedCardOpen(true)}
                  onSwitchToStudio={() => handleSelectDensity("studio")}
                />
              </motion.div>
            ) : (
            <motion.div
              key={`${activeTab}-${locale}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === "today" && (
                <TodayView
                  profile={profile}
                  deadlines={deadlines}
                  insights={insights}
                  caffeineLogs={caffeineLogs}
                  plannerBlocks={plannerBlocks}
                  tomorrowClassAdvice={delaStatus.tomorrowClassAdvice}
                  todayCheckin={todayCheckin}
                  ambientPeersCount={ambientPeersCount}
                  serverNowIso={serverNowIso}
                  serverNowMs={serverNowMs}
                  locale={locale}
                  meTimeActive={meTimeActive}
                  secondsLeft={secondsLeft}
                  timerRunning={timerRunning}
                  demoPersonaSwitching={clearingDemo}
                  onDemoPersonaSwitch={(preset) => handleDemoSwitch("load", preset)}
                  onProfilePatch={handleProfilePatch}
                  onOpenCoachSheet={() => setCoachSheetOpen(true)}
                  onOpenToolkitSheet={() => setToolkitSheetOpen(true)}
                  onOpenChronotypeQuiz={() => setChronotypeQuizOpen(true)}
                  onRefreshCanvas={handleRefreshCanvas}
                  refreshingCanvas={refreshingCanvas}
                  onOpenNapSheet={() => setNapSheetOpen(true)}
                  onOpenMeTime={() => setMeTimeSheetOpen(true)}
                  onOpenDdlSheet={() => setDdlSheetOpen(true)}
                  onOpenMorningSheet={() => setMorningSheetOpen(true)}
                  onOpenRecoverySheet={() => setRecoverySheetOpen(true)}
                  onOpenCaffeineSheet={() => setCaffeineSheetOpen(true)}
                  onOpenPlannerSheet={() => setPlannerSheetOpen(true)}
                />
              )}

              {activeTab === "insights" && (
                <InsightsView
                  profile={profile}
                  summary={summary}
                  insights={insights}
                  experiments={experiments}
                  locale={locale}
                  onDemoSwitch={handleDemoSwitch}
                  onExperimentAction={handleExperimentAction}
                  onOpenPlannerSheet={() => setPlannerSheetOpen(true)}
                />
              )}

              {activeTab === "connect" && (
                <ConnectView
                  profile={profile}
                  deadlines={deadlines}
                  latestSession={latestSession}
                  summary={summary}
                  delaStatus={delaStatus}
                  isCloudDeploy={isCloudDeploy}
                  serverNowMs={serverNowMs}
                  locale={locale}
                  showPilotControls={showPilotControls}
                  onEnablePilotControls={() => setManualPilotControls(true)}
                  onOpenPilotBattery={() => setPilotBatteryOpen(true)}
                  onOpenChronotypeQuiz={() => setChronotypeQuizOpen(true)}
                  onOpenWelcomeGuide={() => setWelcomeGuideOpen(true)}
                  onOpenShareApp={() => setShareAppOpen(true)}
                  onProfileUpdated={handleProfileUpdated}
                  onToggleDormQuietMode={(next) =>
                    handleProfilePatch({ dormQuietMode: next })
                  }
                  onDeadlinesReplaced={(items) => {
                    setDeadlines(items);
                    refreshState();
                  }}
                  onCanvasSynced={({
                    deadlines: nextDeadlines,
                    profile: nextProfile,
                    insights: nextInsights,
                    plannerBlocks: nextBlocks,
                  }) => {
                    setDeadlines(nextDeadlines);
                    if (nextProfile) setProfile(nextProfile);
                    if (nextInsights) setInsights(nextInsights);
                    if (Array.isArray(nextBlocks)) setPlannerBlocks(nextBlocks);
                    refreshState();
                  }}
                  onBackupRestored={({
                    profile: nextProfile,
                    deadlines: nextDeadlines,
                    summary: nextSummary,
                    insights: nextInsights,
                    experiments: nextExps,
                    caffeineLogs: nextCaf,
                    plannerBlocks: nextBlocks,
                  }) => {
                    setProfile(nextProfile);
                    setDeadlines(nextDeadlines);
                    setSummary(nextSummary);
                    setInsights(nextInsights);
                    if (Array.isArray(nextExps)) setExperiments(nextExps);
                    if (Array.isArray(nextCaf)) setCaffeineLogs(nextCaf);
                    if (Array.isArray(nextBlocks)) setPlannerBlocks(nextBlocks);
                    showToast(
                      t(locale, "已恢复备份数据并刷新今日节律", "Backup restored & rhythm refreshed"),
                    );
                    refreshState();
                  }}
                  onDeadlineUpdated={(updated) => {
                    setDeadlines((prev) =>
                      prev.map((item) => (item.id === updated.id ? updated : item)),
                    );
                    refreshState();
                  }}
                  onDeadlineCreated={(created) => {
                    setDeadlines((prev) => [created, ...prev]);
                    refreshState();
                  }}
                  onDelaSynced={(nextStatus, nextProfile, nextDeadlines) => {
                    setDelaStatus(nextStatus);
                    setProfile(nextProfile);
                    setDeadlines(nextDeadlines);
                    refreshState();
                  }}
                />
              )}
            </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Floating 3-Tab Pill Navigation (Full Studio only) */}
      {!isZenActive && (
      <nav
        aria-label={t(locale, "主导航", "Primary navigation")}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+14px)]"
      >
        <div
          style={{
            backgroundColor: "var(--dock-bg)",
            boxShadow: "var(--card-shadow)",
          }}
          className="pointer-events-auto grid w-full max-w-[330px] grid-cols-3 items-center gap-1 rounded-full border border-[var(--border-hairline)] p-1.5 backdrop-blur-2xl"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  refreshState();
                }}
                className={`relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3 text-xs transition-colors ${
                  active
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="v4-dock-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-full bg-[var(--accent-amber-soft)] ring-1 ring-[var(--accent-amber)]/30"
                  />
                )}
                <Icon
                  className={`relative z-10 h-3.5 w-3.5 ${
                    active ? "text-[var(--accent-amber)]" : "text-current"
                  }`}
                />
                <span className="relative z-10 font-medium">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
      )}

      {/* Focused Slide-Up Action Sheets */}
      <MeTimeSheet
        open={meTimeSheetOpen}
        onClose={() => setMeTimeSheetOpen(false)}
        locale={locale}
        budgetMin={profile.meTimeMinutes || 15}
        secondsLeft={secondsLeft}
        timerRunning={timerRunning}
        meTimeCompleted={meTimeCompleted}
        dormQuietMode={Boolean(profile.dormQuietMode)}
        breakpointBookmark={breakpointBookmark}
        onChangeBookmark={setBreakpointBookmark}
        onToggleRun={handleToggleMeTimeRun}
        onExtend5m={() => {
          setSecondsLeft((s) => s + 5 * 60);
          setMeTimeCompleted(false);
        }}
        onReset={() => {
          setTimerRunning(false);
          setMeTimeCompleted(false);
          setSecondsLeft((profile.meTimeMinutes || 15) * 60);
        }}
      />

      <RitualSheet
        key={`ddl-sheet-${locale}-${ddlSheetOpen ? "open" : "closed"}`}
        open={ddlSheetOpen}
        initialStep="ddl"
        locale={locale}
        profile={profile}
        deadlines={deadlines}
        serverNowMs={serverNowMs}
        onClose={() => setDdlSheetOpen(false)}
        onStartMeTime={() => {
          setMeTimeSheetOpen(true);
          handleToggleMeTimeRun();
        }}
        onDeadlineUpdated={(updated) => {
          setDeadlines((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          );
          refreshState();
        }}
        onDeadlinesReplaced={(items) => {
          setDeadlines(items);
          refreshState();
        }}
        onShutdownSaved={(log, msg) => {
          setLatestShutdown(log);
          showToast(msg);
          refreshState();
        }}
        onOpenDockedCard={() => setDockedCardOpen(true)}
      />

      <MorningSheet
        key={`morning-sheet-${locale}-${todayCheckin?.id ?? "new"}-${morningSheetOpen ? "open" : "closed"}`}
        open={morningSheetOpen}
        onClose={() => setMorningSheetOpen(false)}
        locale={locale}
        profile={profile}
        prefill={prefill}
        todayCheckin={todayCheckin}
        latestSession={latestSession}
        onSaved={(checkin) => {
          setTodayCheckin(checkin);
          showToast(
            t(locale, "已记下今早状态并更新今日节律", "Morning check-in saved and rhythm updated"),
          );
          refreshState();
        }}
      />

      <RecoverySheet
        key={`recovery-sheet-${recoveryMode}-${recoverySheetOpen ? "open" : "closed"}`}
        open={recoverySheetOpen}
        onClose={() => setRecoverySheetOpen(false)}
        locale={locale}
        profile={profile}
        serverNowIso={serverNowIso}
        cycleOptions={insights.cycleOptions}
        tomorrowClassAdvice={delaStatus.tomorrowClassAdvice}
        dormQuietMode={Boolean(profile.dormQuietMode)}
        initialCalmingMode={recoveryMode}
        onSaved={(log, msg) => {
          setLatestShutdown(log);
          showToast(msg);
          refreshState();
        }}
      />

      <CaffeineSheet
        open={caffeineSheetOpen}
        onClose={() => setCaffeineSheetOpen(false)}
        locale={locale}
        serverNowIso={serverNowIso}
        targetBedtime={profile.targetBedtime}
        caffeineLogs={caffeineLogs}
        caffeineImpact={insights.caffeineImpact}
        onAddCaffeine={handleAddCaffeine}
        onDeleteCaffeine={handleDeleteCaffeine}
      />

      <TomorrowPlannerSheet
        open={plannerSheetOpen}
        onClose={() => setPlannerSheetOpen(false)}
        locale={locale}
        blocks={plannerBlocks}
        busyAction={plannerBusy}
        onToggleBlock={(blockId) => handlePlannerAction("toggle_block", blockId)}
        onRegenerate={() => handlePlannerAction("regenerate")}
        onApplyAll={() => handlePlannerAction("accept_all")}
      />

      <DormPactSheet
        open={dormPactSheetOpen}
        onClose={() => setDormPactSheetOpen(false)}
        locale={locale}
        dormQuietMode={Boolean(profile.dormQuietMode)}
        onToggleDormQuietMode={(next) => handleProfilePatch({ dormQuietMode: next })}
      />

      <CoachSheet
        open={coachSheetOpen}
        onClose={() => setCoachSheetOpen(false)}
        locale={locale}
        onTriggerAction={handleCoachAction}
      />

      {showPilotControls && (
        <PilotBatterySheet
          open={pilotBatteryOpen}
          onClose={() => setPilotBatteryOpen(false)}
          locale={locale}
        />
      )}

      <ChronotypeQuizSheet
        key={`chronotype-quiz-${locale}-${chronotypeQuizOpen ? "open" : "closed"}`}
        open={chronotypeQuizOpen}
        onClose={() => setChronotypeQuizOpen(false)}
        locale={locale}
        profile={profile}
        insights={insights}
        onSubmitQuiz={async (payload) => {
          await handleProfilePatch(payload);
        }}
      />

      <NapTimerSheet
        key={`nap-sheet-${locale}-${napSheetOpen ? "open" : "closed"}`}
        open={napSheetOpen}
        onClose={() => setNapSheetOpen(false)}
        locale={locale}
        serverNowIso={serverNowIso}
        napPlan={insights.napPlan}
        todayNapLogged={insights.todayNapLogged}
        dormQuietMode={Boolean(profile.dormQuietMode)}
        onNapCompleted={({ entry, insights: nextInsights, caffeineLogs: nextCaf }) => {
          if (nextInsights) setInsights(nextInsights);
          if (Array.isArray(nextCaf)) setCaffeineLogs(nextCaf);
          showToast(
            t(
              locale,
              `已记下 ${entry.durationMin} 分钟小睡，下午精力恢复已更新`,
              `Logged ${entry.durationMin}m nap—afternoon recovery updated`,
            ),
          );
          refreshState();
        }}
      />

      <TonightDockedCard
        open={dockedCardOpen}
        onClose={() => setDockedCardOpen(false)}
        locale={locale}
        parkedCount={deadlines.filter((d) => d.status === "parked").length}
        bedHHmm={delaStatus.tomorrowClassAdvice?.recommendedBedtime ?? profile.targetBedtime}
        wakeHHmm={delaStatus.tomorrowClassAdvice?.recommendedWakeTime ?? profile.wakeTimeTarget}
      />

      <ToolkitSheet
        open={toolkitSheetOpen}
        onClose={() => setToolkitSheetOpen(false)}
        locale={locale}
        profile={profile}
        insights={insights}
        onProfilePatch={handleProfilePatch}
        onOpenChronotypeQuiz={() => setChronotypeQuizOpen(true)}
        onOpenDormPactSheet={() => setDormPactSheetOpen(true)}
        onOpenWelcomeGuide={() => setWelcomeGuideOpen(true)}
        onOpenShareApp={() => setShareAppOpen(true)}
        onSwitchToZen={() => handleSelectDensity("zen")}
      />

      <WelcomeGuideSheet
        open={welcomeGuideOpen}
        onClose={() => setWelcomeGuideOpen(false)}
        locale={locale}
        onTryNap={() => {
          setWelcomeGuideOpen(false);
          setNapSheetOpen(true);
        }}
        onTryCanvas={() => {
          setWelcomeGuideOpen(false);
          setActiveTab("connect");
        }}
        onTryZen={() => {
          setWelcomeGuideOpen(false);
          handleSelectDensity("zen");
        }}
      />

      <ShareAppSheet
        open={shareAppOpen}
        onClose={() => setShareAppOpen(false)}
        locale={locale}
      />
    </div>
  );
}
