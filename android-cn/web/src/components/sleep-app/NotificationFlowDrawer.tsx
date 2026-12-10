"use client";

import { useEffect, useState } from "react";
import { Bell, Calendar, Check, Coffee, Download, Gift, Moon, Watch, Wind, X } from "lucide-react";
import { formatPushChannelLabel } from "@/lib/sleep-app/copy-engine";
import type {
  AppTheme,
  ExperienceBlockerId,
  SleepAppNotificationsBundle,
  SleepAppProfile,
  TonightCapsuleState,
  TonightPlan,
  WearableSource,
} from "@/lib/sleep-app/types";

const BREATH_TOTAL_SECONDS = 15;

function computeRemainingSecondsFromIso(
  iso: string | null | undefined,
  nowMs: number,
): number | null {
  if (!iso) return null;
  const targetMs = Date.parse(iso);
  if (!Number.isFinite(targetMs)) return null;
  return Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
}

function describeBreathPhase(elapsedSec: number): {
  label: string;
  scale: number;
  durationMs: number;
  holdGlow: boolean;
  done: boolean;
} {
  if (elapsedSec >= BREATH_TOTAL_SECONDS) {
    return {
      label: "好了，一轮 4-4-7 慢呼吸完成",
      scale: 1,
      durationMs: 800,
      holdGlow: false,
      done: true,
    };
  }
  if (elapsedSec < 4) {
    return {
      label: "轻吸气 4 秒",
      scale: 1.15,
      durationMs: 4000,
      holdGlow: false,
      done: false,
    };
  }
  if (elapsedSec < 8) {
    return {
      label: "轻缓停 4 秒",
      scale: 1.15,
      durationMs: 600,
      holdGlow: true,
      done: false,
    };
  }
  return {
    label: "慢呼气 7 秒",
    scale: 0.84,
    durationMs: 7000,
    holdGlow: false,
    done: false,
  };
}

interface NotificationFlowDrawerProps {
  open: boolean;
  initialStage?: 1 | 2 | 3 | 4;
  theme: AppTheme;
  profile: SleepAppProfile;
  tonightPlan: TonightPlan;
  tonightCapsule?: TonightCapsuleState | null;
  latestWakeTime?: string;
  notifications: SleepAppNotificationsBundle;
  onClose: () => void;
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
  theme,
  profile,
  tonightPlan,
  tonightCapsule,
  latestWakeTime,
  notifications,
  onClose,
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
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [breathElapsedSec, setBreathElapsedSec] = useState(0);
  const [breathAnimReady, setBreathAnimReady] = useState(false);
  const [busy, setBusy] = useState(false);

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
    const kick = window.setTimeout(() => setBreathAnimReady(true), 40);
    const timer = window.setInterval(() => {
      setBreathElapsedSec((prev) =>
        prev < BREATH_TOTAL_SECONDS ? prev + 1 : BREATH_TOTAL_SECONDS,
      );
    }, 1000);
    return () => {
      window.clearTimeout(kick);
      window.clearInterval(timer);
    };
  }, [breathingOpen]);

  if (!open) return null;

  const isNight = theme === "night";
  const panelStyle = isNight
    ? "border-[#2B303A] bg-[#181B21] text-[#EFECE6]"
    : "border-[#E5E1D8] bg-white text-[#1C1B18]";
  const subCard = isNight
    ? "border-[#2D323C] bg-[#13161B] text-[#DFDCD4]"
    : "border-[#EAE6DD] bg-[#FAF9F5] text-[#2B2924]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      data-testid="notification-flow-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`max-h-[90dvh] w-full max-w-[420px] overflow-x-clip overflow-y-auto rounded-2xl border p-4 shadow-xl ${panelStyle}`}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">每日 4 次消息陪伴流程</h3>
            <p className={`text-xs ${mutedText}`}>按一天时间顺序体验手环感知与睡前收尾弹窗</p>
          </div>
          <button type="button" onClick={onClose} aria-label="关闭" className="p-1 opacity-70">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5 text-[11px]">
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
                setStage(tab.id);
                setStatusNotice(null);
              }}
              data-testid={`flow-stage-btn-${tab.id}`}
              className={`rounded-xl border px-1.5 py-2 font-medium transition ${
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
                  className={`rounded-xl border px-3 py-2 text-left transition ${subCard}`}
                >
                  Apple Watch - 睡得很好
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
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
                  className={`rounded-xl border px-3 py-2 text-left transition ${subCard}`}
                >
                  小米手环 - 没睡沉但收尾了
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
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
                  className={`rounded-xl border px-3 py-2 text-left transition ${subCard}`}
                >
                  华为手环 - 偏晚入睡记下经验
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                triggerExternalPush(
                  "morning_wake",
                  notifications.morningWake.title,
                  notifications.morningWake.body,
                )
              }
              className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${subCard}`}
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
                  onClick={() => setSelectedReasonId(r.id)}
                  className={`rounded-xl border px-2.5 py-1.5 text-xs transition ${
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
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs ${subCard}`}
                  >
                    <span className="min-w-0 break-words">{act.label}</span>
                    {isChosen && <Check className="h-3.5 w-3.5 text-[#4E7A5B]" />}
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
                className={`w-full rounded-xl px-4 py-2.5 text-xs font-medium text-white ${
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
          const breathPhase = describeBreathPhase(breathElapsedSec);
          const breathRemain = Math.max(0, BREATH_TOTAL_SECONDS - breathElapsedSec);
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
                    setBreathingOpen(false);
                    setBreathAnimReady(false);
                    setBreathElapsedSec(0);
                  } else {
                    setBreathElapsedSec(0);
                    setBreathAnimReady(false);
                    setBreathingOpen(true);
                  }
                }}
                className="flex min-h-[48px] w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left"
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
                  className={`flex flex-col items-center border-t px-3 py-4 text-center ${
                    isNight ? "border-[#382E1E]" : "border-[#EDE0C8]"
                  }`}
                >
                  <div className="flex h-32 w-full items-center justify-center">
                    <div
                      style={{
                        transform: `scale(${breathAnimReady ? breathPhase.scale : 0.88})`,
                        transitionProperty: "transform, opacity, box-shadow",
                        transitionDuration: `${breathPhase.durationMs}ms`,
                        transitionTimingFunction: "ease-in-out",
                      }}
                      className={`flex h-24 w-24 flex-col items-center justify-center rounded-full border px-2 shadow-inner ${
                        isNight
                          ? "border-[#D4A76A]/60 bg-[#D4A76A]/20 text-[#F8E7C8] shadow-[#D4A76A]/20"
                          : "border-[#D49B54]/60 bg-[#FDEFD6] text-[#5B401B] shadow-[#E9C58D]/40"
                      } ${
                        breathPhase.holdGlow
                          ? isNight
                            ? "ring-4 ring-[#D4A76A]/35 shadow-[0_0_24px_rgba(212,167,106,0.38)]"
                            : "ring-4 ring-[#D49B54]/35 shadow-[0_0_24px_rgba(212,155,84,0.34)]"
                          : ""
                      }`}
                    >
                      <span className="text-[11px] font-semibold leading-tight break-words">
                        {breathPhase.label}
                      </span>
                      <span className="mt-0.5 text-[11px] opacity-80">
                        {breathPhase.done ? "15s" : `${breathRemain}s`}
                      </span>
                    </div>
                  </div>

                  <p className={`mt-1 text-xs leading-relaxed break-words ${mutedText}`}>
                    随时可停；做完这 15 秒 4-4-7 慢呼吸，现在去睡还是再留会儿都由你决定
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 text-[11px]">
                    {breathPhase.done && (
                      <button
                        type="button"
                        onClick={() => {
                          setBreathAnimReady(false);
                          setBreathElapsedSec(0);
                          window.setTimeout(() => setBreathAnimReady(true), 40);
                        }}
                        className="underline underline-offset-2 opacity-85"
                      >
                        再来 15 秒
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setBreathingOpen(false);
                        setBreathAnimReady(false);
                        setBreathElapsedSec(0);
                      }}
                      className="underline underline-offset-2 opacity-75"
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
                onClick={async () => {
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
                }}
                data-testid="complete-winddown-yes-btn"
                className={`min-h-[44px] w-full rounded-xl px-3 py-2.5 text-sm font-medium text-white transition ${
                  isNight ? "bg-[#3C6E4D] hover:bg-[#477F5A]" : "bg-[#2F5E40] hover:bg-[#274F36]"
                }`}
              >
                完成了，去睡
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={async () => {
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
                className={`inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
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
                  className={`min-h-[42px] rounded-xl border px-2.5 py-2 text-xs font-medium ${subCard}`}
                >
                  给我 10 分钟
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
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
                  className={`min-h-[42px] rounded-xl border px-2.5 py-2 text-xs font-medium ${subCard}`}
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
                      className={`rounded-full border px-2.5 py-1 text-xs transition ${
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
                onClick={() =>
                  triggerExternalPush(
                    "bedtime",
                    notifications.bedtimeCompanion.title,
                    `${notifications.bedtimeCompanion.actionLabel} - ${notifications.bedtimeCompanion.wishLine}`,
                  )
                }
                className="inline-flex items-center gap-1 underline underline-offset-2 opacity-80"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>推送到手机/电脑/平板</span>
              </button>

              <a
                href="/api/sleep-app/push/alarm.ics"
                download="sleep-bedtime-reminder.ics"
                className="inline-flex items-center gap-1 underline underline-offset-2 opacity-80"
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
            className={`mt-3 rounded-xl border px-3 py-2 text-xs ${
              isNight
                ? "border-[#29533E] bg-[#1A3528] text-[#BBF7D0]"
                : "border-[#BBF7D0] bg-[#DCFCE7] text-[#14532D]"
            }`}
          >
            {statusNotice}
          </div>
        )}
      </div>
    </div>
  );
}
