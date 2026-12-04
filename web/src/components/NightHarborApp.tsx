"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BarChart3, Compass, Moon, SlidersHorizontal, Sparkles } from "lucide-react";
import type {
  DeadlineItem,
  DelaStatusResponse,
  EveningShutdownLog,
  InsightsAnalytics,
  MorningCheckinLog,
  NormalizedSleepSession,
  PilotMetricsSummary,
  UserProfile,
} from "@/lib/types";
import { MeTimeSheet, MorningSheet, RecoverySheet } from "./ActionSheets";
import { BrowserGates } from "./BrowserGates";
import { ConnectView } from "./ConnectView";
import { InsightsView } from "./InsightsView";
import { RitualSheet } from "./RitualSheet";
import { SanctuaryBackdrop } from "./SanctuaryBackdrop";
import { TodayView } from "./TodayView";
import { MorningPrefill, V4Tab } from "./types-ui";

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
  serverNowIso: string;
  isCloudDeploy: boolean;
  ambientPeersCount: number;
}

const subscribeNoop = () => () => {};
const getPilotQuerySnapshot = () =>
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("pilot") === "1";

const V4_TABS: Array<{
  id: V4Tab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "today", label: "今日", icon: Compass },
  { id: "insights", label: "洞察", icon: BarChart3 },
  { id: "connect", label: "连接", icon: SlidersHorizontal },
];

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
  serverNowIso,
  isCloudDeploy,
  ambientPeersCount: initialPeersCount,
}: NightHarborAppProps) {
  const prefersReducedMotion = useReducedMotion();

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>(initialDeadlines);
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

  const [manualPilotControls, setManualPilotControls] = useState(false);
  const pilotFromQuery = useSyncExternalStore(
    subscribeNoop,
    getPilotQuerySnapshot,
    () => false,
  );
  const showPilotControls = manualPilotControls || pilotFromQuery;

  const [clearingDemo, setClearingDemo] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Me-Time countdown state (syncs when profile.meTimeMinutes changes)
  const [meTimeActive, setMeTimeActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(
    (initialProfile.meTimeMinutes || 15) * 60,
  );
  const [timerRunning, setTimerRunning] = useState(false);
  const [meTimeCompleted, setMeTimeCompleted] = useState(false);
  const [breakpointBookmark, setBreakpointBookmark] = useState(
    initialLatestShutdown?.breakpointBookmark || "",
  );
  const [audioOn, setAudioOn] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const serverNowMs = Date.parse(serverNowIso) || 0;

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

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 4500);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const [morningRes, delaRes, profileRes] = await Promise.all([
        fetch("/api/morning/checkin", { cache: "no-store" }),
        fetch("/api/dela/status", { cache: "no-store" }),
        fetch("/api/profile", { cache: "no-store" }),
      ]);
      if (morningRes.ok) {
        const data = await morningRes.json();
        if (data.todayCheckin !== undefined) setTodayCheckin(data.todayCheckin);
        if (data.latestSession !== undefined) setLatestSession(data.latestSession);
        if (data.latestShutdown !== undefined) setLatestShutdown(data.latestShutdown);
        if (data.prefill) setPrefill(data.prefill);
        if (data.summary) setSummary(data.summary);
        if (data.insights) setInsights(data.insights);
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
        if (typeof pData.ambientPeersCount === "number") {
          setAmbientPeersCount(pData.ambientPeersCount);
        }
      }
    } catch {
      // silent offline fallback
    }
  }, []);

  const handleDemoSwitch = async (action: "load" | "clear") => {
    setClearingDemo(true);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "切换失败");
      if (data.profile) setProfile(data.profile);
      if (data.deadlines) setDeadlines(data.deadlines);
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
          ? "已清空示例数据，现在只记录你自己的作息"
          : "已加载 7 天交大示例视角",
      );
    } catch {
      showToast("切换示例状态失败，请稍后重试");
    } finally {
      setClearingDemo(false);
    }
  };

  const handleToggleAudio = () => {
    if (audioOn) {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => undefined);
        audioCtxRef.current = null;
      }
      setAudioOn(false);
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 0.12;
      }
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 320;

      const gain = ctx.createGain();
      gain.gain.value = 0.25;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      audioCtxRef.current = ctx;
      setAudioOn(true);
    } catch {
      showToast("当前浏览器不支持本地声景合成");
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

  return (
    <div className="relative min-h-screen bg-[#090B12] text-[#F2EDE4]">
      <SanctuaryBackdrop />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 md:px-8">
        <BrowserGates />

        {/* Clean Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 pt-4 pb-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E0A458]/16">
              <span className="h-2 w-2 rounded-full bg-[#E0A458]" />
            </span>
            <span className="font-sanctuary text-base font-semibold tracking-wide text-[#F2EDE4]">
              夜泊 Night Harbor
            </span>
          </div>

          <div className="flex items-center gap-2">
            {profile.isDemoMode && (
              <button
                type="button"
                disabled={clearingDemo}
                onClick={() => handleDemoSwitch("clear")}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#E0A458]/14 px-3 text-[11px] text-[#E0A458] ring-1 ring-[#E0A458]/25 transition-colors hover:bg-[#E0A458]/22 disabled:opacity-60"
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>
                  {clearingDemo
                    ? "清空中..."
                    : "当前为 7 天交大示例数据 · 点此清空开始记录自己"}
                </span>
              </button>
            )}

            <button
              type="button"
              aria-label="进入深夜护航"
              onClick={() => setRecoverySheetOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05] text-[#E0A458] transition-colors hover:bg-white/[0.1]"
            >
              <Moon className="h-4 w-4" />
            </button>
          </div>
        </header>

        {toastMessage && (
          <div className="mb-3 flex justify-center">
            <span className="rounded-full bg-[#7CA98E]/18 px-4 py-1.5 text-xs text-[#7CA98E] ring-1 ring-[#7CA98E]/25">
              {toastMessage}
            </span>
          </div>
        )}

        {/* Active Tab View */}
        <main className="flex-1 pb-28 pt-2">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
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
                  tomorrowClassAdvice={delaStatus.tomorrowClassAdvice}
                  todayCheckin={todayCheckin}
                  ambientPeersCount={ambientPeersCount}
                  serverNowIso={serverNowIso}
                  serverNowMs={serverNowMs}
                  meTimeActive={meTimeActive}
                  secondsLeft={secondsLeft}
                  timerRunning={timerRunning}
                  onOpenMeTime={() => setMeTimeSheetOpen(true)}
                  onOpenDdlSheet={() => setDdlSheetOpen(true)}
                  onOpenMorningSheet={() => setMorningSheetOpen(true)}
                  onOpenRecoverySheet={() => setRecoverySheetOpen(true)}
                />
              )}

              {activeTab === "insights" && (
                <InsightsView
                  profile={profile}
                  summary={summary}
                  insights={insights}
                  onDemoSwitch={handleDemoSwitch}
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
                  showPilotControls={showPilotControls}
                  onEnablePilotControls={() => setManualPilotControls(true)}
                  onProfileUpdated={handleProfileUpdated}
                  onDeadlinesReplaced={(items) => {
                    setDeadlines(items);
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
          </AnimatePresence>
        </main>
      </div>

      {/* Floating 3-Tab Pill Navigation */}
      <nav
        aria-label="主导航"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+14px)]"
      >
        <div className="pointer-events-auto grid w-full max-w-[330px] grid-cols-3 items-center gap-1 rounded-full bg-[#131624]/88 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.55)] ring-1 ring-white/[0.08] backdrop-blur-2xl">
          {V4_TABS.map((tab) => {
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
                  active ? "text-[#F2EDE4]" : "text-[#74727A] hover:text-[#ABA7A0]"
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
                    className="absolute inset-0 rounded-full bg-[#E0A458]/16 ring-1 ring-[#E0A458]/30"
                  />
                )}
                <Icon
                  className={`relative z-10 h-3.5 w-3.5 ${
                    active ? "text-[#E0A458]" : "text-current"
                  }`}
                />
                <span className="relative z-10 font-medium">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Focused Slide-Up Action Sheets */}
      <MeTimeSheet
        open={meTimeSheetOpen}
        onClose={() => setMeTimeSheetOpen(false)}
        budgetMin={profile.meTimeMinutes || 15}
        secondsLeft={secondsLeft}
        timerRunning={timerRunning}
        meTimeCompleted={meTimeCompleted}
        audioOn={audioOn}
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
        onToggleAudio={handleToggleAudio}
      />

      <RitualSheet
        key={`ddl-sheet-${ddlSheetOpen ? "open" : "closed"}`}
        open={ddlSheetOpen}
        initialStep="ddl"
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
      />

      <MorningSheet
        key={`morning-sheet-${todayCheckin?.id ?? "new"}-${morningSheetOpen ? "open" : "closed"}`}
        open={morningSheetOpen}
        onClose={() => setMorningSheetOpen(false)}
        profile={profile}
        prefill={prefill}
        todayCheckin={todayCheckin}
        latestSession={latestSession}
        onSaved={(checkin) => {
          setTodayCheckin(checkin);
          showToast("已记下今早状态并更新今日节律");
          refreshState();
        }}
      />

      <RecoverySheet
        open={recoverySheetOpen}
        onClose={() => setRecoverySheetOpen(false)}
        profile={profile}
        serverNowIso={serverNowIso}
        onSaved={(log, msg) => {
          setLatestShutdown(log);
          showToast(msg);
          refreshState();
        }}
      />
    </div>
  );
}
