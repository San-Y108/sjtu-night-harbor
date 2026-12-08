"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Calendar, Check, Coffee, Download, Gift, Moon, Watch, Wind } from "lucide-react";
import { formatPushChannelLabel } from "@/lib/sleep-app/copy-engine";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import type {
  AppTheme,
  ExperienceBlockerId,
  MicroSignalEventType,
  NightCardArmId,
  SleepAppNotificationsBundle,
  SleepAppProfile,
  TonightCapsuleState,
  TonightPlan,
  WearableSource,
} from "@/lib/sleep-app/types";
import { TactileSheetFrame } from "./TactileSheetFrame";

const BREATH_TOTAL_SECONDS = 15;
const BREATH_TOTAL_MS = BREATH_TOTAL_SECONDS * 1000;

type BreathPhaseKey = "inhale" | "hold" | "exhale" | "done";

function resolveBreathPhaseKey(elapsedMs: number): BreathPhaseKey {
  if (elapsedMs >= BREATH_TOTAL_MS) return "done";
  if (elapsedMs < 4000) return "inhale";
  if (elapsedMs < 8000) return "hold";
  return "exhale";
}

function easeInOutSine(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 0.5 - 0.5 * Math.cos(Math.PI * clamped);
}

function computeRemainingSecondsFromIso(
  iso: string | null | undefined,
  nowMs: number,
): number | null {
  if (!iso) return null;
  const targetMs = Date.parse(iso);
  if (!Number.isFinite(targetMs)) return null;
  return Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
}

function describeBreathPhase(elapsedMs: number): {
  phaseKey: BreathPhaseKey;
  label: string;
  coreScale: number;
  outerScale: number;
  outerOpacity: number;
  progressPct: number;
  holdGlow: boolean;
  done: boolean;
} {
  const clamped = Math.max(0, Math.min(BREATH_TOTAL_MS, elapsedMs));
  const progressPct = (clamped / BREATH_TOTAL_MS) * 100;

  if (clamped >= BREATH_TOTAL_MS) {
    return {
      phaseKey: "done",
      label: "好了，一轮 4-4-7 慢呼吸完成",
      coreScale: 1,
      outerScale: 1.12,
      outerOpacity: 0.55,
      progressPct: 100,
      holdGlow: false,
      done: true,
    };
  }
  if (clamped < 4000) {
    const e = easeInOutSine(clamped / 4000);
    return {
      phaseKey: "inhale",
      label: "轻吸气 4 秒",
      coreScale: 0.86 + 0.3 * e,
      outerScale: 0.94 + 0.42 * e,
      outerOpacity: 0.28 + 0.44 * e,
      progressPct,
      holdGlow: false,
      done: false,
    };
  }
  if (clamped < 8000) {
    const t = (clamped - 4000) / 4000;
    const ripple = Math.sin(Math.PI * t * 2) * 0.04;
    return {
      phaseKey: "hold",
      label: "轻缓停 4 秒",
      coreScale: 1.16,
      outerScale: 1.36 + ripple,
      outerOpacity: 0.72 + Math.sin(Math.PI * t * 2) * 0.14,
      progressPct,
      holdGlow: true,
      done: false,
    };
  }
  const e = easeInOutSine((clamped - 8000) / 7000);
  return {
    phaseKey: "exhale",
    label: "慢呼气 7 秒",
    coreScale: 1.16 - 0.32 * e,
    outerScale: 1.36 - 0.44 * e,
    outerOpacity: 0.72 - 0.44 * e,
    progressPct,
    holdGlow: false,
    done: false,
  };
}

interface NotificationFlowDrawerProps {
  open: boolean;
  initialStage?: 1 | 2 | 3 | 4;
  autoStartBreathing?: boolean;
  theme: AppTheme;
  profile: SleepAppProfile;
  tonightPlan: TonightPlan;
  tonightCapsule?: TonightCapsuleState | null;
  latestWakeTime?: string;
  notifications: SleepAppNotificationsBundle;
  onClose: () => void;
  onLogMicroSignal?: (event: MicroSignalEventType, arm?: NightCardArmId) => void;
  onSimulateWake: (payload: {
    brand: WearableSource;
    perceivedQuality: "good" | "suboptimal";
    yesterdayActionCompleted: boolean;
  }) => Promise<void>;
  onSelectTonightPlan: (reasonId: string, actionId: string) => Promise<void>;
  onScheduleDdlToday: (ddlId: string) => Promise<void>;
  onCompleteWinddown: (payload: {
    action: "complete" | "experience" | "snooze_10m" | "guilt_free_20m";
    experienceBlocker?: ExperienceBlockerId;
  }) => Promise<{
    message?: string;
    isGentleShiftWin?: boolean;
    leisureAllowanceUntil?: string;
  }>;
  onSendRealPush: (moment: "morning_wake" | "morning_plan" | "ddl_nudge" | "bedtime") => Promise<{
    delivered: Array<{ channel: string; ok: boolean; detail: string }>;
  }>;
}

export function NotificationFlowDrawer({
  open,
  initialStage = 4,
  autoStartBreathing = false,
  theme,
  profile,
  tonightPlan,
  tonightCapsule,
  latestWakeTime,
  notifications,
  onClose,
  onLogMicroSignal,
  onSimulateWake,
  onSelectTonightPlan,
  onScheduleDdlToday,
  onCompleteWinddown,
  onSendRealPush,
}: NotificationFlowDrawerProps) {
  const [stage, setStage] = useState<1 | 2 | 3 | 4>(initialStage);
  const [selectedReasonId, setSelectedReasonId] = useState(tonightPlan.reasonId);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showBlockerChips, setShowBlockerChips] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [suppressedUntil, setSuppressedUntil] = useState<{
    snoozedUntil?: string | null;
    leisureAllowanceUntil?: string | null;
  }>({});
  const [optimisticUntil, setOptimisticUntil] = useState<{
    kind: "leisure" | "snooze";
    untilMs: number;
    basePlanUpdatedAt: string;
  } | null>(null);
  const [breathingOpen, setBreathingOpen] = useState(() =>
    Boolean(autoStartBreathing && initialStage === 4),
  );
  const [breathElapsedMs, setBreathElapsedMs] = useState(0);
  const [breathRunId, setBreathRunId] = useState(0);
  const [busy, setBusy] = useState(false);
  const lastBreathPhaseRef = useRef<BreathPhaseKey | null>(
    autoStartBreathing && initialStage === 4 ? "inhale" : null,
  );
  const completedBreathRunRef = useRef<number | null>(null);
  const autoBreathSignaledRef = useRef(false);
  const actedInStage4Ref = useRef(false);

  useEffect(() => {
    if (!open || !autoStartBreathing || initialStage !== 4) return;
    if (autoBreathSignaledRef.current) return;
    autoBreathSignaledRef.current = true;
    onLogMicroSignal?.("breath_start", "breath_447");
  }, [open, autoStartBreathing, initialStage, onLogMicroSignal]);

  const snoozeSecondsLeft = (() => {
    if (tonightPlan.completed) return null;
    if (
      tonightPlan.snoozedUntil &&
      tonightPlan.snoozedUntil !== suppressedUntil.snoozedUntil
    ) {
      return computeRemainingSecondsFromIso(tonightPlan.snoozedUntil, nowMs);
    }
    if (
      optimisticUntil?.kind === "snooze" &&
      tonightPlan.updatedAt === optimisticUntil.basePlanUpdatedAt
    ) {
      return Math.max(0, Math.ceil((optimisticUntil.untilMs - nowMs) / 1000));
    }
    return null;
  })();

  const leisureSecondsLeft = (() => {
    if (tonightPlan.completed) return null;
    if (
      tonightPlan.leisureAllowanceUntil &&
      tonightPlan.leisureAllowanceUntil !== suppressedUntil.leisureAllowanceUntil
    ) {
      return computeRemainingSecondsFromIso(tonightPlan.leisureAllowanceUntil, nowMs);
    }
    if (
      optimisticUntil?.kind === "leisure" &&
      tonightPlan.updatedAt === optimisticUntil.basePlanUpdatedAt
    ) {
      return Math.max(0, Math.ceil((optimisticUntil.untilMs - nowMs) / 1000));
    }
    return null;
  })();

  const countdownActive =
    (snoozeSecondsLeft !== null && snoozeSecondsLeft > 0) ||
    (leisureSecondsLeft !== null && leisureSecondsLeft > 0);

  useEffect(() => {
    if (!open) return;
    const syncOnce = window.setTimeout(() => setNowMs(Date.now()), 0);
    if (!countdownActive) {
      return () => window.clearTimeout(syncOnce);
    }
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(syncOnce);
      window.clearInterval(timer);
    };
  }, [open, countdownActive, tonightPlan.snoozedUntil, tonightPlan.leisureAllowanceUntil]);

  useEffect(() => {
    if (!breathingOpen) return;
    const startedAt = Date.now();
    lastBreathPhaseRef.current = "inhale";
    const timer = window.setInterval(() => {
      const nextMs = Math.min(BREATH_TOTAL_MS, Date.now() - startedAt);
      setBreathElapsedMs(nextMs);

      const nextPhase = resolveBreathPhaseKey(nextMs);
      if (nextPhase !== lastBreathPhaseRef.current) {
        lastBreathPhaseRef.current = nextPhase;
        if (nextPhase === "hold") {
          triggerTactileFeedback("light");
        } else if (nextPhase === "exhale") {
          triggerTactileFeedback("soft");
        } else if (nextPhase === "done") {
          triggerTactileFeedback("success");
          if (completedBreathRunRef.current !== breathRunId) {
            completedBreathRunRef.current = breathRunId;
            actedInStage4Ref.current = true;
            onLogMicroSignal?.("breath_complete_15s", "breath_447");
          }
        }
      }

      if (nextMs >= BREATH_TOTAL_MS) {
        window.clearInterval(timer);
      }
    }, 100);
    return () => {
      window.clearInterval(timer);
    };
  }, [breathingOpen, breathRunId, onLogMicroSignal]);

  if (!open) return null;

  const isNight = theme === "night";
  const subCard = isNight
    ? "border-[#2D323C] bg-[#13161B] text-[#DFDCD4]"
    : "border-[#EAE6DD] bg-[#FAF9F5] text-[#2B2924]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const handleCompleteAction = async () => {
    actedInStage4Ref.current = true;
    triggerTactileFeedback("success");
    setBusy(true);
    setShowBlockerChips(false);
    try {
      const res = await onCompleteWinddown({ action: "complete" });
      setSuppressedUntil({
        snoozedUntil: tonightPlan.snoozedUntil,
        leisureAllowanceUntil: tonightPlan.leisureAllowanceUntil,
      });
      setOptimisticUntil(null);
      setNowMs(Date.now());
      setStatusNotice(res.message || "今晚收尾已完成");
    } finally {
      setBusy(false);
    }
  };

  const reasonOptions = notifications.morningPlanPrompt.reasons;
  const activeReason =
    reasonOptions.find((r) => r.id === selectedReasonId) ?? reasonOptions[0];

  const handleBrowserNotify = async (title: string, body: string) => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        await Notification.requestPermission();
      }
      if (Notification.permission === "granted") {
        new Notification(title, { body });
      }
    }
  };

  const triggerExternalPush = async (
    moment: "morning_wake" | "morning_plan" | "ddl_nudge" | "bedtime",
    title: string,
    body: string,
  ) => {
    setBusy(true);
    setStatusNotice(null);
    try {
      await handleBrowserNotify(title, body);
      const res = await onSendRealPush(moment);
      setStatusNotice(
        res.delivered
          .map((d) => `${formatPushChannelLabel(d.channel)}：${d.detail}`)
          .join(" | "),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCloseDrawer = () => {
    if (stage === 4 && !tonightPlan.completed && !actedInStage4Ref.current) {
      onLogMicroSignal?.("companion_dismiss");
    }
    onClose();
  };

  const handleExportAlarmIcs = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    triggerTactileFeedback("light");
    if (typeof window === "undefined" || typeof window.WananNative?.exportFile !== "function") {
      return;
    }
    event.preventDefault();
    try {
      const res = await fetch("/api/sleep-app/push/alarm.ics", { cache: "no-store" });
      const icsText = await res.text();
      if (!res.ok || !icsText.includes("BEGIN:VCALENDAR")) {
        setStatusNotice("生成日历提醒文件失败，请稍后再试");
        return;
      }
      const nativeOk = window.WananNative.exportFile(
        "sleep-bedtime-reminder.ics",
        "text/calendar",
        icsText,
      );
      if (nativeOk !== false) {
        triggerTactileFeedback("success");
        setStatusNotice("已唤起系统保存每日闹钟日历文件 (.ics)");
        return;
      }
      let fallbackDone = false;
      try {
        const blob = new Blob([icsText], { type: "text/calendar;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "sleep-bedtime-reminder.ics";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        fallbackDone = true;
      } catch {
        fallbackDone = false;
      }
      if (!fallbackDone) {
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(icsText);
            triggerTactileFeedback("success");
            setStatusNotice("已复制每日闹钟 .ics 内容到剪贴板");
            return;
          }
        } catch {
          // Ignore clipboard fallback failure
        }
      }
      setStatusNotice(fallbackDone ? "已下载每日闹钟日历文件 (.ics)" : "未能唤起系统保存，请稍后再试");
    } catch {
      setStatusNotice("导出日历提醒文件失败，请稍后再试");
    }
  };

  return (
    <TactileSheetFrame
      open={open}
      theme={theme}
      onClose={handleCloseDrawer}
      testId="notification-flow-drawer"
      ariaLabelledBy="notification-flow-drawer-title"
      closeLabel="关闭"
      header={
        <div>
          <h3 id="notification-flow-drawer-title" className="text-base font-semibold">
            每日 4 次消息陪伴流程
          </h3>
          <p className={`text-xs ${mutedText}`}>按一天时间顺序体验手环感知与睡前收尾弹窗</p>
        </div>
      }
    >
      <div className="mt-1 grid grid-cols-4 gap-1.5 text-[11px]">
        {[
          { id: 1 as const, label: "1. 晨起夸奖" },
          { id: 2 as const, label: "2. 晨起设动作" },
          { id: 3 as const, label: "3. DDL 提醒" },
          { id: 4 as const, label: "4. 睡前陪伴" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              triggerTactileFeedback("light");
              setStage(tab.id);
              setStatusNotice(null);
            }}
            data-testid={`flow-stage-btn-${tab.id}`}
            className={`sleep-press rounded-xl border px-1.5 py-2 font-medium ${
              stage === tab.id
                ? isNight
                  ? "border-[#5D8A6B] bg-[#1A3528] text-[#C4F0D2]"
                  : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A]"
                : isNight
                  ? "border-[#2D323C] bg-[#14171C] text-[#BDB8AF]"
                  : "border-[#E5E1D8] bg-[#FAF9F5] text-[#5B554C]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

        {/* Stage 1: Morning Wakeup & Emotional Support */}
        {stage === 1 && (
          <div className="mt-4 space-y-3" data-testid="flow-stage-1">
            <div className={`rounded-2xl border p-3.5 ${subCard}`}>
              <div className="flex items-center justify-between text-xs opacity-75">
                <span className="inline-flex items-center gap-1">
                  <Watch className="h-3.5 w-3.5" />
                  <span>{notifications.morningWake.sourceLabel} 检测到起床</span>
                </span>
                <span>{latestWakeTime || profile.wakeTimeTarget || "07:30"}</span>
              </div>
              <p className="mt-2 text-sm font-semibold">{notifications.morningWake.title}</p>
              <p className="mt-1 text-xs leading-relaxed">{notifications.morningWake.body}</p>
            </div>

            <div className="space-y-1.5">
              <p className={`text-xs font-medium ${mutedText}`}>
                切换模拟昨晚睡眠与手环状态（不评判分数，不制造焦虑）：
              </p>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    triggerTactileFeedback("light");
                    setBusy(true);
                    try {
                      await onSimulateWake({
                        brand: "apple_watch",
                        perceivedQuality: "good",
                        yesterdayActionCompleted: true,
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                  data-testid="sim-wake-good-btn"
                  className={`sleep-press rounded-xl border px-3 py-2 text-left ${subCard}`}
                >
                  Apple Watch - 睡得很好
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    triggerTactileFeedback("light");
                    setBusy(true);
                    try {
                      await onSimulateWake({
                        brand: "xiaomi_band",
                        perceivedQuality: "suboptimal",
                        yesterdayActionCompleted: true,
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                  data-testid="sim-wake-effort-btn"
                  className={`sleep-press rounded-xl border px-3 py-2 text-left ${subCard}`}
                >
                  小米手环 - 没睡沉但收尾了
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    triggerTactileFeedback("light");
                    setBusy(true);
                    try {
                      await onSimulateWake({
                        brand: "huawei_band",
                        perceivedQuality: "suboptimal",
                        yesterdayActionCompleted: false,
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                  data-testid="sim-wake-experience-btn"
                  className={`sleep-press rounded-xl border px-3 py-2 text-left ${subCard}`}
                >
                  华为手环 - 偏晚入睡记下经验
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerTactileFeedback("light");
                void triggerExternalPush(
                  "morning_wake",
                  notifications.morningWake.title,
                  notifications.morningWake.body,
                );
              }}
              className={`sleep-press inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${subCard}`}
            >
              <Bell className="h-3.5 w-3.5" />
              <span>发送一条测试晨起通知到当前设备</span>
            </button>
          </div>
        )}

        {/* Stage 2: Morning Preset Micro-Action Picker */}
        {stage === 2 && (
          <div className="mt-4 space-y-3" data-testid="flow-stage-2">
            <div className={`rounded-2xl border p-3.5 ${subCard}`}>
              <p className="text-sm font-semibold">{notifications.morningPlanPrompt.title}</p>
              <p className={`mt-1 text-xs ${mutedText}`}>
                {notifications.morningPlanPrompt.body}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {reasonOptions.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    triggerTactileFeedback("light");
                    setSelectedReasonId(r.id);
                  }}
                  className={`sleep-press rounded-xl border px-2.5 py-1.5 text-xs ${
                    activeReason?.id === r.id
                      ? isNight
                        ? "border-[#5D8A6B] bg-[#1A3528] text-[#C4F0D2]"
                        : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] font-medium"
                      : subCard
                  }`}
                >
                  {r.shortLabel}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              {activeReason?.actions.map((act) => {
                const isChosen =
                  tonightPlan.reasonId === activeReason.id && tonightPlan.actionId === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={async () => {
                      await onSelectTonightPlan(activeReason.id, act.id);
                      setStatusNotice(`已选好今晚小动作：${act.label}`);
                    }}
                    className={`sleep-press-subtle flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs ${subCard}`}
                  >
                    <span className="min-w-0 break-words">{act.label}</span>
                    {isChosen && (
                      <Check className="sleep-check-pop h-3.5 w-3.5 shrink-0 text-[#4E7A5B]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Stage 3: Proactive DDL Reminder */}
        {stage === 3 && (
          <div className="mt-4 space-y-3" data-testid="flow-stage-3">
            <div className={`rounded-2xl border p-3.5 ${subCard}`}>
              <div className="flex items-center gap-1.5 text-xs opacity-75">
                <Calendar className="h-3.5 w-3.5" />
                <span>Canvas / 日历待办主动提醒</span>
              </div>
              <p className="mt-2 text-sm font-semibold">{notifications.ddlNudge.title}</p>
              <p className="mt-1 text-xs leading-relaxed">{notifications.ddlNudge.body}</p>
            </div>

            {notifications.ddlNudge.hasUrgent && notifications.ddlNudge.ddlId && (
              <button
                type="button"
                onClick={async () => {
                  await onScheduleDdlToday(notifications.ddlNudge.ddlId!);
                  setStatusNotice("已帮你把这项 DDL 标记为「今天先做」");
                }}
                className={`sleep-press w-full rounded-xl px-4 py-2.5 text-xs font-medium text-white ${
                  isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
                }`}
              >
                好的，今天先安排做这个事情
              </button>
            )}
          </div>
        )}

        {/* Stage 4: Cross-Platform Bedtime Companion */}
        {stage === 4 && (() => {
          const breathPhase = describeBreathPhase(breathElapsedMs);
          const breathRemain = Math.max(
            0,
            Math.ceil((BREATH_TOTAL_MS - breathElapsedMs) / 1000),
          );
          const adaptive = notifications.adaptiveWindow;
          return (
          <div className="mt-4 space-y-3" data-testid="flow-stage-4">
            <div className={`rounded-2xl border p-4 ${subCard}`}>
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs opacity-75">
                <span className="inline-flex items-center gap-1">
                  <Moon className="h-3.5 w-3.5 shrink-0" />
                  <span>{profile.windDownTime} 收拾上床时间到了</span>
                </span>
                <span className="min-w-0 truncate">{notifications.bedtimeCompanion.channelsSummary}</span>
              </div>

              <h4 className="mt-2.5 text-base font-semibold leading-snug">
                {notifications.bedtimeCompanion.title}
              </h4>

              {adaptive?.isSteppingStone && (
                <p
                  className={`mt-2 rounded-lg px-2.5 py-1 text-[11px] ${
                    isNight ? "bg-[#192820] text-[#A9DFB9]" : "bg-[#EEF7F0] text-[#285437]"
                  }`}
                >
                  {adaptive.coachCopy}
                </p>
              )}

              <div
                className={`mt-3 rounded-xl border p-3 text-sm font-medium break-words ${
                  isNight
                    ? "border-[#2D503C] bg-[#193023] text-[#BBF7D0]"
                    : "border-[#B9E2C4] bg-[#EDF9F0] text-[#14532D]"
                }`}
              >
                今早设定：{notifications.bedtimeCompanion.actionLabel}
              </div>

              {tonightCapsule && !tonightCapsule.unsealedAt && (
                <div
                  className={`mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] ${
                    isNight ? "bg-[#241E15] text-[#F5E1BE]" : "bg-[#FDF7E8] text-[#5B451D]"
                  }`}
                >
                  <Gift className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">明早待拆小确幸：{tonightCapsule.shortTag}</span>
                </div>
              )}

              <div className={`mt-3 space-y-1.5 text-xs leading-relaxed ${mutedText}`}>
                <p>{notifications.bedtimeCompanion.wishLine}</p>
                <p>{notifications.bedtimeCompanion.regretLine}</p>
              </div>
            </div>

            {/* Optional 15-Second 4-4-7 Slow Breathing Ramp (Zero Lock-In) */}
            <div
              className={`rounded-2xl border transition ${
                isNight
                  ? "border-[#4A3D28] bg-[#1D1812] text-[#EFECE6]"
                  : "border-[#E6D6BA] bg-[#FDF8EE] text-[#2B2924]"
              }`}
            >
              <button
                type="button"
                data-testid="breathing-ramp-toggle"
                aria-expanded={breathingOpen}
                onClick={() => {
                  if (breathingOpen) {
                    if (breathElapsedMs < BREATH_TOTAL_MS) {
                      onLogMicroSignal?.("breath_skip", "breath_447");
                    }
                    triggerTactileFeedback("soft");
                    lastBreathPhaseRef.current = null;
                    setBreathingOpen(false);
                    setBreathElapsedMs(0);
                  } else {
                    triggerTactileFeedback("soft");
                    lastBreathPhaseRef.current = "inhale";
                    setBreathElapsedMs(0);
                    setBreathRunId((id) => id + 1);
                    setBreathingOpen(true);
                    onLogMicroSignal?.("breath_start", "breath_447");
                  }
                }}
                className="sleep-press-subtle flex min-h-[48px] w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left"
              >
                <span className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      isNight
                        ? "bg-[#352B1B] text-[#F5E1BE]"
                        : "bg-[#F4E3C3] text-[#6B4A1E]"
                    }`}
                  >
                    <Wind className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-xs font-semibold leading-snug break-words">
                      先做 15 秒 4-4-7 慢呼吸减压（4 秒吸 - 4 秒停 - 7 秒呼）
                    </span>
                    <span className={`block text-[11px] leading-snug break-words ${mutedText}`}>
                      随时可停；做完这 15 秒 4-4-7 慢呼吸，现在去睡还是再留会儿都由你决定
                    </span>
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    isNight
                      ? "bg-[#352B1B] text-[#F5E1BE]"
                      : "bg-[#F4E3C3] text-[#5B401B]"
                  }`}
                >
                  {breathingOpen ? "收起" : "开始 15s"}
                </span>
              </button>

              {breathingOpen && (
                <div
                  data-testid="breathing-ramp-panel"
                  className={`sleep-detail-fade flex flex-col items-center border-t px-3 py-4 text-center ${
                    isNight ? "border-[#382E1E]" : "border-[#EDE0C8]"
                  }`}
                >
                  {/* Dual concentric smooth breathing aura rings */}
                  <div className="relative flex h-36 w-full items-center justify-center">
                    <div
                      aria-hidden="true"
                      style={{
                        transform: `scale(${breathPhase.outerScale.toFixed(4)})`,
                        opacity: breathPhase.outerOpacity,
                        transition: "transform 110ms linear, opacity 110ms linear",
                      }}
                      className={`pointer-events-none absolute h-24 w-24 rounded-full border ${
                        isNight
                          ? "border-[#D4A76A]/45 bg-[#D4A76A]/12"
                          : "border-[#D49B54]/45 bg-[#F8DFB4]/45"
                      }`}
                    />
                    <div
                      style={{
                        transform: `scale(${breathPhase.coreScale.toFixed(4)})`,
                        transition: "transform 110ms linear, box-shadow 240ms ease-out",
                      }}
                      className={`relative flex h-24 w-24 flex-col items-center justify-center rounded-full border px-2 shadow-inner ${
                        isNight
                          ? "border-[#D4A76A]/65 bg-[#D4A76A]/22 text-[#F8E7C8] shadow-[#D4A76A]/20"
                          : "border-[#D49B54]/65 bg-[#FDEFD6] text-[#5B401B] shadow-[#E9C58D]/40"
                      } ${
                        breathPhase.holdGlow
                          ? isNight
                            ? "ring-4 ring-[#D4A76A]/35 shadow-[0_0_24px_rgba(212,167,106,0.4)]"
                            : "ring-4 ring-[#D49B54]/35 shadow-[0_0_24px_rgba(212,155,84,0.36)]"
                          : ""
                      }`}
                    >
                      <span className="text-[11px] font-semibold leading-tight break-words">
                        {breathPhase.label}
                      </span>
                      <span className="mt-0.5 text-[11px] tabular-nums opacity-85">
                        {breathPhase.done ? "15s" : `${breathRemain}s`}
                      </span>
                    </div>
                  </div>

                  {/* Continuous smooth progress bar with 4-4-7 phase dividers */}
                  <div className="mt-1 w-full max-w-[260px] space-y-1">
                    <div
                      className={`relative h-1.5 w-full overflow-hidden rounded-full ${
                        isNight ? "bg-[#31281B]" : "bg-[#EEDFC2]"
                      }`}
                    >
                      <div
                        className={`h-full rounded-full ${
                          breathPhase.done
                            ? isNight
                              ? "bg-[#6FA480]"
                              : "bg-[#2F5E40]"
                            : isNight
                              ? "bg-[#D4A76A]"
                              : "bg-[#C7893B]"
                        }`}
                        style={{
                          width: `${breathPhase.progressPct.toFixed(2)}%`,
                          transition: "width 100ms linear, background-color 220ms ease",
                        }}
                      />
                      <span
                        aria-hidden="true"
                        style={{ left: "26.67%" }}
                        className={`absolute top-0 bottom-0 w-px ${
                          isNight ? "bg-[#1D1812]/80" : "bg-[#FDF8EE]/90"
                        }`}
                      />
                      <span
                        aria-hidden="true"
                        style={{ left: "53.33%" }}
                        className={`absolute top-0 bottom-0 w-px ${
                          isNight ? "bg-[#1D1812]/80" : "bg-[#FDF8EE]/90"
                        }`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span
                        className={
                          breathPhase.phaseKey === "inhale"
                            ? "font-semibold opacity-100"
                            : "opacity-55"
                        }
                      >
                        吸 4s
                      </span>
                      <span
                        className={
                          breathPhase.phaseKey === "hold"
                            ? "font-semibold opacity-100"
                            : "opacity-55"
                        }
                      >
                        停 4s
                      </span>
                      <span
                        className={
                          breathPhase.phaseKey === "exhale"
                            ? "font-semibold opacity-100"
                            : "opacity-55"
                        }
                      >
                        呼 7s
                      </span>
                    </div>
                  </div>

                  <p className={`mt-2 text-xs leading-relaxed break-words ${mutedText}`}>
                    随时可停；做完这 15 秒 4-4-7 慢呼吸，现在去睡还是再留会儿都由你决定
                  </p>

                  {breathPhase.done && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCompleteAction}
                      data-testid="breath-finish-complete-btn"
                      className={`sleep-press sleep-detail-fade mt-3 inline-flex min-h-[40px] w-full max-w-[260px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-white ${
                        isNight
                          ? "bg-[#3C6E4D] hover:bg-[#477F5A]"
                          : "bg-[#2F5E40] hover:bg-[#274F36]"
                      }`}
                    >
                      <Check className="sleep-check-pop h-3.5 w-3.5 shrink-0" />
                      <span>呼吸完了，顺手完成今晚收尾</span>
                    </button>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 text-[11px]">
                    {breathPhase.done && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerTactileFeedback("soft");
                          lastBreathPhaseRef.current = "inhale";
                          setBreathElapsedMs(0);
                          setBreathRunId((id) => id + 1);
                          onLogMicroSignal?.("breath_start", "breath_447");
                        }}
                        className="sleep-press underline underline-offset-2 opacity-85"
                      >
                        再来 15 秒
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (breathElapsedMs < BREATH_TOTAL_MS) {
                          onLogMicroSignal?.("breath_skip", "breath_447");
                        }
                        triggerTactileFeedback("soft");
                        lastBreathPhaseRef.current = null;
                        setBreathingOpen(false);
                        setBreathElapsedMs(0);
                      }}
                      className="sleep-press underline underline-offset-2 opacity-75"
                    >
                      跳过，由我自己决定
                    </button>
                  </div>
                </div>
              )}
            </div>

            {leisureSecondsLeft !== null && leisureSecondsLeft > 0 && (
              <div
                data-testid="leisure-countdown-banner"
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                  isNight
                    ? "border-[#4A3D28] bg-[#241E15] text-[#F5E1BE]"
                    : "border-[#E9D9B8] bg-[#FDF7E8] text-[#5B451D]"
                }`}
              >
                纯玩留白 {String(Math.floor(leisureSecondsLeft / 60)).padStart(2, "0")}:
                {String(leisureSecondsLeft % 60).padStart(2, "0")} - 这 20 分钟完全属于你自己，放心玩会儿，不算熬夜违约
              </div>
            )}

            {snoozeSecondsLeft !== null && snoozeSecondsLeft > 0 && (
              <div
                data-testid="snooze-countdown-banner"
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                  isNight
                    ? "border-[#393226] bg-[#1E1C18] text-[#EFE5D4]"
                    : "border-[#E9DFC9] bg-[#FDF9EE] text-[#4C3F27]"
                }`}
              >
                缓冲倒计时 {String(Math.floor(snoozeSecondsLeft / 60)).padStart(2, "0")}:
                {String(snoozeSecondsLeft % 60).padStart(2, "0")}，慢慢把最后一点事收尾就好。
              </div>
            )}

            <div className="space-y-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleCompleteAction}
                data-testid="complete-winddown-yes-btn"
                className={`sleep-press min-h-[44px] w-full rounded-xl px-3 py-2.5 text-sm font-medium text-white ${
                  isNight ? "bg-[#3C6E4D] hover:bg-[#477F5A]" : "bg-[#2F5E40] hover:bg-[#274F36]"
                }`}
              >
                完成了，去睡
              </button>

              <button
                type="button"
                disabled={busy}
                  onClick={async () => {
                    actedInStage4Ref.current = true;
                    triggerTactileFeedback("light");
                    setBusy(true);
                    setShowBlockerChips(false);
                    try {
                      const res = await onCompleteWinddown({ action: "guilt_free_20m" });
                    const parsedRes = res.leisureAllowanceUntil
                      ? Date.parse(res.leisureAllowanceUntil)
                      : Number.NaN;
                    const untilMs = Number.isFinite(parsedRes)
                      ? parsedRes
                      : Date.now() + 20 * 60 * 1000;
                    setSuppressedUntil({ snoozedUntil: tonightPlan.snoozedUntil });
                    setOptimisticUntil({
                      kind: "leisure",
                      untilMs,
                      basePlanUpdatedAt: tonightPlan.updatedAt,
                    });
                    setNowMs(Date.now());
                    setStatusNotice(
                      res.message || "这 20 分钟完全属于你自己，放心玩会儿，不算熬夜违约",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                data-testid="guilt-free-20m-btn"
                className={`sleep-press inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${
                  isNight
                    ? "border-[#4A3D28] bg-[#241E15] text-[#F5E1BE] hover:bg-[#2D261A]"
                    : "border-[#E9D9B8] bg-[#FDF7E8] text-[#5B451D] hover:bg-[#F9EFD6]"
                }`}
              >
                <Coffee className="h-3.5 w-3.5 shrink-0" />
                <span>先留 20 分钟纯玩留白</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    actedInStage4Ref.current = true;
                    triggerTactileFeedback("light");
                    setBusy(true);
                    setShowBlockerChips(false);
                    try {
                      const res = await onCompleteWinddown({ action: "snooze_10m" });
                      setSuppressedUntil({
                        leisureAllowanceUntil: tonightPlan.leisureAllowanceUntil,
                      });
                      setOptimisticUntil({
                        kind: "snooze",
                        untilMs: Date.now() + 10 * 60 * 1000,
                        basePlanUpdatedAt: tonightPlan.updatedAt,
                      });
                      setNowMs(Date.now());
                      setStatusNotice(res.message || "给你留了 10 分钟缓冲");
                    } finally {
                      setBusy(false);
                    }
                  }}
                  data-testid="snooze-winddown-btn"
                  className={`sleep-press min-h-[42px] rounded-xl border px-2.5 py-2 text-xs font-medium ${subCard}`}
                >
                  给我 10 分钟
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    actedInStage4Ref.current = true;
                    triggerTactileFeedback("soft");
                    setBusy(true);
                    try {
                      const res = await onCompleteWinddown({ action: "experience" });
                      setSuppressedUntil({
                        snoozedUntil: tonightPlan.snoozedUntil,
                        leisureAllowanceUntil: tonightPlan.leisureAllowanceUntil,
                      });
                      setOptimisticUntil(null);
                      setNowMs(Date.now());
                      setShowBlockerChips(true);
                      setStatusNotice(res.message || "我们又积累了一次经验");
                    } finally {
                      setBusy(false);
                    }
                  }}
                  data-testid="complete-winddown-exp-btn"
                  className={`sleep-press min-h-[42px] rounded-xl border px-2.5 py-2 text-xs font-medium ${subCard}`}
                >
                  先积累经验
                </button>
              </div>
            </div>

            {showBlockerChips && (
              <div
                data-testid="experience-blocker-picker"
                className={`space-y-2 rounded-xl border p-3 ${subCard}`}
              >
                <p className={`text-xs ${mutedText}`}>
                  选填一下今晚卡在哪里了？点一下就好，明天会自动把应对动作放在最前面：
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "ddl_sudden", label: "突发 DDL 赶工" },
                      { id: "phone_hook", label: "手机停不下来" },
                      { id: "dorm_or_mood", label: "心情或宿舍影响" },
                      { id: "revenge_play", label: "就想再多玩一会儿" },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={busy}
                      data-testid={`blocker-chip-${chip.id}`}
                      onClick={async () => {
                        triggerTactileFeedback("light");
                        setBusy(true);
                        try {
                          const res = await onCompleteWinddown({
                            action: "experience",
                            experienceBlocker: chip.id,
                          });
                          setShowBlockerChips(false);
                          setStatusNotice(res.message || "已记下这条经验，明天换个更顺手的动作");
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className={`sleep-press rounded-full border px-2.5 py-1 text-xs ${
                        isNight
                          ? "border-[#3E4554] bg-[#1B1E24] hover:border-[#6FA480]"
                          : "border-[#DDD7CB] bg-white hover:border-[#4B7958]"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  triggerTactileFeedback("light");
                  void triggerExternalPush(
                    "bedtime",
                    notifications.bedtimeCompanion.title,
                    `${notifications.bedtimeCompanion.actionLabel} - ${notifications.bedtimeCompanion.wishLine}`,
                  );
                }}
                className="sleep-press-subtle inline-flex items-center gap-1 underline underline-offset-2 opacity-80"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>推送到手机/电脑/平板</span>
              </button>

              <a
                href="/api/sleep-app/push/alarm.ics"
                download="sleep-bedtime-reminder.ics"
                onClick={(event) => {
                  void handleExportAlarmIcs(event);
                }}
                className="sleep-press-subtle inline-flex items-center gap-1 underline underline-offset-2 opacity-80"
              >
                <Download className="h-3.5 w-3.5" />
                <span>导出跨设备每日闹钟 .ics</span>
              </a>
            </div>
          </div>
          );
        })()}

        {statusNotice && (
          <div
            data-testid="flow-status-notice"
            className={`sleep-detail-fade mt-3 rounded-xl border px-3 py-2 text-xs ${
              isNight
                ? "border-[#29533E] bg-[#1A3528] text-[#BBF7D0]"
                : "border-[#BBF7D0] bg-[#DCFCE7] text-[#14532D]"
            }`}
          >
            {statusNotice}
          </div>
        )}
    </TactileSheetFrame>
  );
}
