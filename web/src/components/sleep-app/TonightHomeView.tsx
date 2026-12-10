"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Clock, Coffee, Gift, Moon, Sun, Watch } from "lucide-react";
import { formatEarlyClassSummary, tomorrowEarlyClass } from "@/lib/sleep-app/early-classes";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import {
  MORNING_CAPSULE_PRESETS,
  MORNING_ENERGY_OPTIONS,
  computeAdaptiveSleepWindow,
  computePersonalBodyFeelProof,
  getCapsuleMorningPrompt,
} from "@/lib/sleep-app/psychology-loop";
import type {
  AppTheme,
  CampusEvent,
  CampusTermConfig,
  DdlNudgeNotification,
  MicroPsychRoutingRecommendation,
  MicroSignalEventType,
  MorningEnergyLevel,
  NightCardArmId,
  ReasonPreset,
  SleepAppProfile,
  SleepDayRecord,
  TonightCapsuleState,
  TonightPlan,
  WakeEventSummary,
} from "@/lib/sleep-app/types";

interface TonightHomeViewProps {
  theme: AppTheme;
  profile: SleepAppProfile;
  reasonPresets: ReasonPreset[];
  tonightPlan: TonightPlan;
  calendarDays: SleepDayRecord[];
  campusEvents?: CampusEvent[];
  campusTerm?: CampusTermConfig;
  tonightCapsule?: TonightCapsuleState | null;
  pendingMorningCapsule?: TonightCapsuleState | null;
  latestWakeEvent: WakeEventSummary;
  ddlNudge: DdlNudgeNotification;
  psychRouting?: MicroPsychRoutingRecommendation;
  parkedDdlTitle?: string | null;
  onSelectTonightPlan: (reasonId: string, actionId: string) => Promise<void>;
  onSetCapsule: (payload: {
    capsuleId?: string;
    label?: string;
    shortTag?: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  onUnsealCapsule: (
    target?: "pending" | "tonight",
  ) => Promise<{ ok: boolean; message?: string }>;
  onRecordMorningFeel: (energy: MorningEnergyLevel) => Promise<void>;
  onOpenBedtimeModal: () => void;
  onScheduleUrgentDdl: (ddlId: string) => Promise<void>;
  onParkDdl?: (ddlId?: string) => Promise<{ ok: boolean; message?: string }>;
  onTriggerGuiltFree20m?: () => Promise<void>;
  onStartBreathingFromHome?: () => void;
  onLogMicroSignal?: (event: MicroSignalEventType, arm?: NightCardArmId) => void;
  onGoToDdlPage: () => void;
  onStartFresh?: () => Promise<void>;
}

function formatShanghaiHHmm(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const shifted = new Date(ms + 8 * 60 * 60 * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function TonightHomeView({
  theme,
  profile,
  reasonPresets,
  tonightPlan,
  calendarDays,
  campusEvents,
  campusTerm,
  tonightCapsule,
  pendingMorningCapsule,
  latestWakeEvent,
  ddlNudge,
  psychRouting,
  parkedDdlTitle,
  onSelectTonightPlan,
  onSetCapsule,
  onUnsealCapsule,
  onRecordMorningFeel,
  onOpenBedtimeModal,
  onScheduleUrgentDdl,
  onParkDdl,
  onTriggerGuiltFree20m,
  onStartBreathingFromHome,
  onLogMicroSignal,
  onGoToDdlPage,
  onStartFresh,
}: TonightHomeViewProps) {
  const [editingPlan, setEditingPlan] = useState(false);
  const [draftReasonId, setDraftReasonId] = useState(tonightPlan.reasonId);
  const [switchingCapsule, setSwitchingCapsule] = useState(false);
  const [showCustomCapsule, setShowCustomCapsule] = useState(false);
  const [customCapsuleText, setCustomCapsuleText] = useState("");
  const [capsuleBusy, setCapsuleBusy] = useState(false);
  const [unsealBusy, setUnsealBusy] = useState(false);
  const [unsealPrompt, setUnsealPrompt] = useState<string | null>(null);
  const [psychCtaBusy, setPsychCtaBusy] = useState(false);
  const [capsuleHighlight, setCapsuleHighlight] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const capsuleSectionRef = useRef<HTMLDivElement | null>(null);
  const exposedRouteKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!psychRouting || !psychRouting.contextBucket || !onLogMicroSignal) return;
    const key = `${psychRouting.cycleDate}|${psychRouting.contextBucket}`;
    if (exposedRouteKeyRef.current === key) return;
    exposedRouteKeyRef.current = key;
    onLogMicroSignal("route_exposure", psychRouting.primaryArm);
  }, [psychRouting, onLogMicroSignal]);

  const hasActiveTimers = Boolean(
    !tonightPlan.completed &&
      (tonightPlan.leisureAllowanceUntil || tonightPlan.snoozedUntil),
  );

  useEffect(() => {
    const syncOnce = window.setTimeout(() => setNowMs(Date.now()), 0);
    if (!hasActiveTimers) {
      return () => window.clearTimeout(syncOnce);
    }
    const timer = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => {
      window.clearTimeout(syncOnce);
      window.clearInterval(timer);
    };
  }, [hasActiveTimers, tonightPlan.leisureAllowanceUntil, tonightPlan.snoozedUntil]);

  const isNight = theme === "night";
  const currentPreset =
    reasonPresets.find((r) => r.id === tonightPlan.reasonId) ?? reasonPresets[0];
  const draftPreset =
    reasonPresets.find((r) => r.id === draftReasonId) ?? reasonPresets[0];

  const adaptiveWindow = useMemo(
    () =>
      computeAdaptiveSleepWindow(calendarDays, profile.targetBedtime, {
        verifiedExamDue7dCnt: psychRouting?.features?.verifiedExamDue7dCnt,
      }),
    [calendarDays, profile.targetBedtime, psychRouting?.features?.verifiedExamDue7dCnt],
  );
  const earlyClassTomorrow = useMemo(
    () => tomorrowEarlyClass({ campusEvents, campusTerm }),
    [campusEvents, campusTerm],
  );
  const personalProof = useMemo(
    () => computePersonalBodyFeelProof(calendarDays),
    [calendarDays],
  );

  const cardBase = isNight
    ? "border-[#282C35] bg-[#1B1E24] text-[#EFECE6]"
    : "border-[#E7E3DA] bg-white text-[#1C1B18]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";
  const subtleBox = isNight
    ? "border-[#292D36] bg-[#15181D] text-[#CFCAC2]"
    : "border-[#ECE8DF] bg-[#FAF9F5] text-[#4C4841]";

  const leisureUntilLabel = formatShanghaiHHmm(tonightPlan.leisureAllowanceUntil);
  const leisureMs = tonightPlan.leisureAllowanceUntil
    ? Date.parse(tonightPlan.leisureAllowanceUntil)
    : Number.NaN;
  const hasLeisureAllowance = Boolean(
    tonightPlan.leisureAllowanceUntil &&
      !tonightPlan.completed &&
      leisureUntilLabel &&
      (nowMs === null || (Number.isFinite(leisureMs) && leisureMs > nowMs)),
  );
  const snoozeMs = tonightPlan.snoozedUntil ? Date.parse(tonightPlan.snoozedUntil) : Number.NaN;
  const hasSnoozeAllowance = Boolean(
    tonightPlan.snoozedUntil &&
      !tonightPlan.completed &&
      (nowMs === null || (Number.isFinite(snoozeMs) && snoozeMs > nowMs)),
  );

  const handleChooseAction = async (reasonId: string, actionId: string) => {
    setEditingPlan(false);
    await onSelectTonightPlan(reasonId, actionId);
  };

  const handlePickPresetCapsule = async (capsuleId: string) => {
    triggerTactileFeedback("light");
    setCapsuleBusy(true);
    try {
      const res = await onSetCapsule({ capsuleId });
      if (res.ok) {
        setSwitchingCapsule(false);
        setShowCustomCapsule(false);
      }
    } finally {
      setCapsuleBusy(false);
    }
  };

  const handleSaveCustomCapsule = async () => {
    const trimmed = customCapsuleText.trim();
    if (!trimmed) return;
    triggerTactileFeedback("light");
    setCapsuleBusy(true);
    try {
      const res = await onSetCapsule({ label: trimmed });
      if (res.ok) {
        setCustomCapsuleText("");
        setShowCustomCapsule(false);
        setSwitchingCapsule(false);
      }
    } finally {
      setCapsuleBusy(false);
    }
  };

  const handleUnsealMorning = async () => {
    triggerTactileFeedback("medium");
    setUnsealBusy(true);
    try {
      const res = await onUnsealCapsule("pending");
      if (res.ok && res.message) {
        setUnsealPrompt(res.message);
      }
    } finally {
      setUnsealBusy(false);
    }
  };

  const handlePickEnergy = async (energy: MorningEnergyLevel) => {
    await onRecordMorningFeel(energy);
  };

  const handlePsychPrimaryAction = async () => {
    if (!psychRouting || psychCtaBusy) return;
    triggerTactileFeedback("light");

    if (psychRouting.primaryArm === "guilt_free_20m") {
      if (onTriggerGuiltFree20m) {
        setPsychCtaBusy(true);
        try {
          await onTriggerGuiltFree20m();
        } finally {
          setPsychCtaBusy(false);
        }
      } else {
        onOpenBedtimeModal();
      }
      return;
    }

    if (psychRouting.primaryArm === "park_one_ddl") {
      if (onParkDdl) {
        setPsychCtaBusy(true);
        try {
          await onParkDdl();
        } finally {
          setPsychCtaBusy(false);
        }
      } else {
        onGoToDdlPage();
      }
      return;
    }

    if (
      psychRouting.primaryArm === "breath_447" ||
      psychRouting.primaryArm === "morning_capsule"
    ) {
      onLogMicroSignal?.("card_tap", psychRouting.primaryArm);
    }

    if (psychRouting.primaryArm === "breath_447") {
      if (onStartBreathingFromHome) {
        onStartBreathingFromHome();
      } else {
        onOpenBedtimeModal();
      }
      return;
    }

    // morning_capsule: gently focus and highlight the capsule section on this page
    if (tonightCapsule) {
      setSwitchingCapsule(false);
    }
    setCapsuleHighlight(true);
    capsuleSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => setCapsuleHighlight(false), 1400);
  };

  const showSavedCapsule = Boolean(tonightCapsule && !switchingCapsule);
  const currentMorningEnergy = latestWakeEvent.morningEnergy ?? null;

  return (
    <div className="min-w-0 space-y-4 pb-6" data-testid="home-page">
      {/* First Screen Above The Fold: Tonight's situation & preset micro-action */}
      <section className={`min-w-0 rounded-2xl border p-4 shadow-xs ${cardBase}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              isNight ? "bg-[#242830] text-[#D7D2C9]" : "bg-[#F3EFE6] text-[#5B554C]"
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>今晚 {profile.windDownTime} 准备上床</span>
          </span>

          <button
            type="button"
            onClick={() => {
              triggerTactileFeedback("light");
              setDraftReasonId(tonightPlan.reasonId);
              setEditingPlan((v) => !v);
            }}
            data-testid="toggle-edit-plan-btn"
            className={`sleep-press inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
              isNight
                ? "text-[#A7D8B6] hover:bg-[#232A26]"
                : "text-[#3D6A4B] hover:bg-[#EDF5EF]"
            }`}
          >
            <span>{editingPlan ? "收起调整" : "下午情况变了，点此改选"}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                editingPlan ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        {psychRouting?.welcomeBackLine && (
          <p
            data-testid="welcome-back-line"
            className={`mt-2 rounded-lg px-2.5 py-1.5 text-[11px] leading-snug ${
              isNight
                ? "bg-[#22252D] text-[#DDD8CF]"
                : "bg-[#F5F2EA] text-[#4E493F]"
            }`}
          >
            {psychRouting.welcomeBackLine}
          </p>
        )}

        {earlyClassTomorrow && (
          <div
            data-testid="tomorrow-early-class-pill"
            className={`mt-2 flex items-start gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] leading-snug ${
              isNight
                ? "border-[#344A3C] bg-[#18261E] text-[#BEEAD0]"
                : "border-[#CFE4D5] bg-[#EFF8F1] text-[#225033]"
            }`}
          >
            <Sun className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-85" />
            <span className="min-w-0 break-words">
              明早有早课（{formatEarlyClassSummary(earlyClassTomorrow)}），今晚顺势早点收尾
            </span>
          </div>
        )}

        {adaptiveWindow.isSteppingStone && (
          <p
            data-testid="adaptive-window-hint"
            className={`mt-2 rounded-lg px-2.5 py-1.5 text-[11px] leading-snug ${
              isNight
                ? "bg-[#192820] text-[#A9DFB9]"
                : "bg-[#EEF7F0] text-[#285437]"
            }`}
          >
            {adaptiveWindow.coachCopy}
          </p>
        )}

        <div className="mt-3.5 min-w-0 space-y-2">
          <p className={`text-xs break-words ${mutedText}`}>
            今晚最可能出现的情况 - <span className="font-medium">{currentPreset?.label}</span>
          </p>
          <h2 className="text-lg font-semibold leading-snug break-words">
            {tonightPlan.actionLabel}
          </h2>
          <p className={`text-xs ${mutedText}`}>
            平时不发弹窗催你；想到要改时，随时点进来换一个选项就好。
          </p>

          {psychRouting && !tonightPlan.completed && (
            <div
              data-testid="psych-routing-strip"
              className={`mt-1.5 flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs ${
                isNight
                  ? "border-[#2D323C] bg-[#15181D] text-[#DFDCD4]"
                  : "border-[#EAE5DB] bg-[#FAF8F2] text-[#3B372F]"
              }`}
            >
              <span className="min-w-0 flex-1 truncate text-[11px] opacity-90" title={psychRouting.reasonTag}>
                {psychRouting.reasonTag}
              </span>
              <button
                type="button"
                disabled={psychCtaBusy}
                onClick={handlePsychPrimaryAction}
                data-testid="psych-primary-cta"
                className={`sleep-press shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium disabled:opacity-50 ${
                  isNight
                    ? "bg-[#263C2E] text-[#C4F0D2] hover:bg-[#2E4938]"
                    : "bg-[#E7F3EA] text-[#1F4E30] hover:bg-[#DAEBE0]"
                }`}
              >
                {psychCtaBusy ? "处理中..." : psychRouting.primaryCtaLabel}
              </button>
            </div>
          )}

          {parkedDdlTitle && (
            <div
              data-testid="parked-ddl-pill"
              className={`mt-1 inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                isNight ? "bg-[#1C2A23] text-[#B8E6C7]" : "bg-[#EFF7F1] text-[#265035]"
              }`}
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 break-words">
                已先交给明早清醒的我：「{parkedDdlTitle}」
              </span>
            </div>
          )}

          {hasLeisureAllowance && (
            <div
              data-testid="home-leisure-pill"
              className={`mt-1 inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                isNight ? "bg-[#2C251B] text-[#F5D6B8]" : "bg-[#FDF6E7] text-[#6C4F20]"
              }`}
            >
              <Coffee className="h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 break-words">
                纯玩留白至 {leisureUntilLabel} - 这 20 分钟完全属于你自己，放心玩会儿
              </span>
            </div>
          )}

          {hasSnoozeAllowance && (
            <div
              data-testid="home-snooze-pill"
              className={`mt-1 inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                isNight ? "bg-[#2C251B] text-[#F5D6B8]" : "bg-[#FDF9EE] text-[#6C542A]"
              }`}
            >
              <span className="min-w-0 break-words">
                已为你留出 10 分钟缓冲，按自己的节奏收尾就好
              </span>
            </div>
          )}
        </div>

        {editingPlan && (
          <div
            data-testid="plan-inline-editor"
            className={`sleep-detail-fade mt-4 space-y-3 rounded-xl border p-3 ${
              isNight ? "border-[#2D323D] bg-[#14171C]" : "border-[#EAE6DD] bg-[#FAF9F5]"
            }`}
          >
            <div>
              <p className={`mb-2 text-xs font-medium ${mutedText}`}>
                1. 今晚最可能遇到哪种情况？
              </p>
              <div className="flex flex-wrap gap-1.5">
                {reasonPresets.map((preset) => {
                  const active = preset.id === draftReasonId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        triggerTactileFeedback("light");
                        setDraftReasonId(preset.id);
                      }}
                      className={`sleep-press rounded-xl border px-2.5 py-1.5 text-left text-xs ${
                        active
                          ? isNight
                            ? "border-[#6FA480] bg-[#1B3527] text-[#C4F0D2]"
                            : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] font-medium"
                          : isNight
                            ? "border-[#2A2E38] bg-[#1B1E24] text-[#C5C0B8]"
                            : "border-[#E3DFD6] bg-white text-[#4A463F]"
                      }`}
                    >
                      {preset.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className={`mb-2 text-xs font-medium ${mutedText}`}>
                2. 点选一个今晚收尾小动作（免打字）：
              </p>
              <div className="space-y-1.5">
                {draftPreset?.actions.map((act) => {
                  const selected =
                    act.id === tonightPlan.actionId &&
                    draftReasonId === tonightPlan.reasonId;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => handleChooseAction(draftPreset.id, act.id)}
                      className={`sleep-press-subtle flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs ${
                        selected
                          ? isNight
                            ? "border-[#6FA480] bg-[#1B3527] text-[#D7F7E1]"
                            : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A]"
                          : isNight
                            ? "border-[#2A2E38] bg-[#1B1E24] text-[#DFDCD4] hover:border-[#3E4554]"
                            : "border-[#E3DFD6] bg-white text-[#2F2D28] hover:border-[#C9C2B5]"
                      }`}
                    >
                      <span className="min-w-0 break-words">{act.label}</span>
                      {selected && <Check className="sleep-check-pop h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Lightweight 1-tap Cross-Night Temptation Bundling Capsule */}
        <div
          ref={capsuleSectionRef}
          className={`mt-4 min-w-0 rounded-xl border p-3 transition-shadow ${subtleBox} ${
            capsuleHighlight
              ? isNight
                ? "ring-2 ring-[#6FA480]/70"
                : "ring-2 ring-[#4B7958]/60"
              : ""
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium">
                <Gift className="h-3.5 w-3.5 shrink-0 opacity-80" />
                <span>把快乐存到明早（选个明早盼头）</span>
              </p>
              <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                不是戒掉快乐，是存到明早醒来拆
              </p>
            </div>
            {tonightCapsule && (
              <button
                type="button"
                onClick={() => {
                  triggerTactileFeedback("soft");
                  setSwitchingCapsule((v) => !v);
                  setShowCustomCapsule(false);
                }}
                className={`sleep-press shrink-0 text-[11px] underline underline-offset-2 ${mutedText}`}
              >
                {switchingCapsule ? "取消" : "换一个"}
              </button>
            )}
          </div>

          {showSavedCapsule && tonightCapsule ? (
            <div
              data-testid="tonight-capsule-saved"
              className={`sleep-detail-fade mt-2.5 flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                isNight
                  ? "border-[#2D503C] bg-[#193023] text-[#C4F0D2]"
                  : "border-[#C7E7CF] bg-[#EFF8F1] text-[#1C472A]"
              }`}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-medium">已存好：{tonightCapsule.shortTag}</p>
                <p className="text-[11px] leading-snug opacity-85 break-words">
                  {tonightCapsule.label}
                </p>
              </div>
              <Check className="sleep-check-pop mt-0.5 h-3.5 w-3.5 shrink-0" />
            </div>
          ) : (
            <div data-testid="tonight-capsule-picker" className="mt-2.5 space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                {MORNING_CAPSULE_PRESETS.map((preset) => {
                  const isCurrent = tonightCapsule?.capsuleId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={capsuleBusy}
                      onClick={() => handlePickPresetCapsule(preset.id)}
                      title={preset.label}
                      data-testid={`capsule-preset-${preset.id}`}
                      className={`sleep-press min-h-[38px] min-w-0 rounded-lg border px-2.5 py-1.5 text-left text-xs ${
                        isCurrent
                          ? isNight
                            ? "border-[#6FA480] bg-[#1B3527] text-[#C4F0D2] font-medium"
                            : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] font-medium"
                          : isNight
                            ? "border-[#2D323C] bg-[#1B1E24] text-[#DFDCD4] hover:border-[#4B7958]"
                            : "border-[#E3DFD6] bg-white text-[#2F2D28] hover:border-[#4B7958]"
                      }`}
                    >
                      <span className="block truncate font-medium">{preset.shortTag}</span>
                    </button>
                  );
                })}
              </div>

              {showCustomCapsule ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={40}
                    value={customCapsuleText}
                    onChange={(e) => setCustomCapsuleText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleSaveCustomCapsule();
                      }
                    }}
                    placeholder="写一句明早想做的小事（免强求）"
                    className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
                      isNight
                        ? "border-[#353B47] bg-[#13161B] text-[#EFECE6] placeholder:text-[#7D7972]"
                        : "border-[#DDD7CB] bg-white text-[#1C1B18] placeholder:text-[#9A948A]"
                    }`}
                  />
                  <button
                    type="button"
                    disabled={capsuleBusy || !customCapsuleText.trim()}
                    onClick={handleSaveCustomCapsule}
                    className={`sleep-press shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-45 ${
                      isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
                    }`}
                  >
                    存好
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    triggerTactileFeedback("light");
                    setShowCustomCapsule(true);
                  }}
                  className={`sleep-press-subtle text-[11px] underline underline-offset-2 ${mutedText}`}
                >
                  或者自己写一句小盼头
                </button>
              )}
            </div>
          )}
        </div>

        <div className="mt-4">
          {tonightPlan.completed ? (
            <div
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
                isNight
                  ? "border-[#29533E] bg-[#1A3528] text-[#BBF7D0]"
                  : "border-[#BBF7D0] bg-[#DCFCE7] text-[#14532D]"
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-2 font-medium">
                <Check className="sleep-check-pop h-4 w-4 shrink-0" />
                <span className="truncate">今晚收尾动作已完成，放心去睡吧</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  triggerTactileFeedback("light");
                  onOpenBedtimeModal();
                }}
                className="sleep-press shrink-0 text-xs underline underline-offset-2 opacity-80"
              >
                再看一眼
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                triggerTactileFeedback("medium");
                onOpenBedtimeModal();
              }}
              data-testid="start-winddown-btn"
              className={`sleep-press flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
                isNight
                  ? "bg-[#3C6E4D] text-[#F4F9F5] hover:bg-[#477F5A]"
                  : "bg-[#2F5E40] text-white hover:bg-[#274F36]"
              }`}
            >
              <Moon className="h-4 w-4 shrink-0" />
              <span>开始今晚的收尾动作</span>
            </button>
          )}
        </div>
      </section>

      {/* Gentle Proactive DDL Prompt when unscheduled within 7 days */}
      {ddlNudge.hasUrgent && ddlNudge.ddlId && (
        <section
          data-testid="ddl-nudge-card"
          className={`min-w-0 rounded-2xl border p-3.5 ${
            isNight
              ? "border-[#393226] bg-[#1E1C18] text-[#EFE5D4]"
              : "border-[#E9DFC9] bg-[#FDF9EE] text-[#4C3F27]"
          }`}
        >
          <p className="text-xs font-medium">{ddlNudge.title}</p>
          <p className="mt-1 text-xs leading-relaxed break-words opacity-90">{ddlNudge.body}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onScheduleUrgentDdl(ddlNudge.ddlId!)}
              className={`sleep-press rounded-lg px-3 py-1.5 text-xs font-medium ${
                isNight ? "bg-[#5D4C2D] text-[#FFF4DE]" : "bg-[#6C542A] text-white"
              }`}
            >
              今天先安排做一点
            </button>
            {onParkDdl && (
              <button
                type="button"
                data-testid="park-urgent-ddl-btn"
                onClick={() => {
                  triggerTactileFeedback("light");
                  void onParkDdl(ddlNudge.ddlId!);
                }}
                className={`sleep-press rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  isNight
                    ? "border-[#4A3F2B] bg-[#26221A] text-[#F1E2C6] hover:bg-[#2F2A20]"
                    : "border-[#DFD1B4] bg-white text-[#5A4622] hover:bg-[#FAF4E6]"
                }`}
              >
                先交给明早清醒的我
              </button>
            )}
            <button
              type="button"
              onClick={onGoToDdlPage}
              className="sleep-press-subtle rounded-lg px-2.5 py-1.5 text-xs underline underline-offset-2 opacity-80"
            >
              去待办列表看
            </button>
          </div>
        </section>
      )}

      {/* Divider inviting user to scroll down */}
      <div className={`flex items-center justify-center pt-2 text-xs ${mutedText}`}>
        <span>向下滑动，查看今早起床反馈与昨晚成就</span>
      </div>

      {/* Below The Fold: Today's Morning Support, Pending Capsule & 1-Second Body Feel */}
      <section
        className={`min-w-0 rounded-2xl border p-4 shadow-xs ${cardBase}`}
        data-testid="morning-feedback-section"
      >
        {/* Pending Morning Capsule Unseal Strip */}
        {pendingMorningCapsule && (
          <div
            className={`mb-3.5 rounded-xl border p-3 ${
              pendingMorningCapsule.unsealedAt
                ? isNight
                  ? "border-[#2D503C] bg-[#172B20] text-[#C4F0D2]"
                  : "border-[#C7E7CF] bg-[#EFF8F1] text-[#1C472A]"
                : isNight
                  ? "border-[#4A3D28] bg-[#241E15] text-[#F5E1BE]"
                  : "border-[#E9D9B8] bg-[#FDF7E8] text-[#5B451D]"
            }`}
          >
            {pendingMorningCapsule.unsealedAt ? (
              <div data-testid="morning-capsule-unsealed" className="space-y-1 text-xs">
                <p className="inline-flex min-w-0 items-center gap-1.5 font-medium break-words">
                  <Gift className="h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words">
                    今早小确幸已拆开：{pendingMorningCapsule.shortTag}
                  </span>
                </p>
                <p className="leading-relaxed opacity-90 break-words">
                  {unsealPrompt || getCapsuleMorningPrompt(pendingMorningCapsule)}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="min-w-0 text-xs">
                  <p className="inline-flex min-w-0 items-center gap-1.5 font-medium break-words">
                    <Gift className="h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 break-words">
                      昨晚存下一份小确幸：{pendingMorningCapsule.shortTag}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={unsealBusy}
                  onClick={handleUnsealMorning}
                  data-testid="unseal-morning-capsule-btn"
                  className={`sleep-press min-h-[38px] w-full rounded-lg px-3 py-2 text-xs font-medium ${
                    isNight
                      ? "bg-[#6C542A] text-[#FFF4DE] hover:bg-[#7D6232]"
                      : "bg-[#6C542A] text-white hover:bg-[#5B451D]"
                  }`}
                >
                  {unsealBusy ? "拆开中..." : "拆开昨晚留给今早的小确幸"}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium">
            <Watch className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {latestWakeEvent.sourceDeviceLabel} - {latestWakeEvent.wakeTime} 起床
            </span>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
              latestWakeEvent.achievementTag === "我已经做到了"
                ? isNight
                  ? "bg-[#1A3528] text-[#BBF7D0]"
                  : "bg-[#DCFCE7] text-[#166534]"
                : isNight
                  ? "bg-[#2C2520] text-[#F5D6B8]"
                  : "bg-[#F4EDE4] text-[#6B4F35]"
            }`}
          >
            {latestWakeEvent.achievementTag}
          </span>
        </div>

        <h3 className="mt-3 text-base font-semibold">{latestWakeEvent.headline}</h3>
        <p className={`mt-1.5 text-sm leading-relaxed break-words ${mutedText}`}>
          {latestWakeEvent.supportingCopy}
        </p>

        <div className={`mt-3 rounded-xl border p-3 text-xs ${subtleBox}`}>
          <p className="font-medium break-words">
            昨晚小动作：{latestWakeEvent.yesterdayActionLabel}
          </p>
          <p className={`mt-1 leading-relaxed ${mutedText}`}>
            结果：
            {latestWakeEvent.yesterdayActionCompleted
              ? "我已经做到了（不给昨晚打分，先把照顾自己的这一小步算作收获）"
              : "我们又积累了一次经验（已经试着把这件事放在心上，今晚可以换一个更顺手的动作）"}
          </p>
        </div>

        {/* 1-Second 3-Option Morning Energy Check-in */}
        <div className="mt-3.5 space-y-2">
          <p className={`text-xs font-medium ${mutedText}`}>
            今早醒来体感（点一下就好，免打字）：
          </p>
          <div className="grid grid-cols-3 gap-2">
            {MORNING_ENERGY_OPTIONS.map((opt) => {
              const active = currentMorningEnergy === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePickEnergy(opt.id)}
                  data-testid={`morning-feel-${opt.id}`}
                  aria-pressed={active}
                  className={`sleep-press inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-xs font-medium ${
                    active
                      ? isNight
                        ? "border-[#6FA480] bg-[#1B3527] text-[#C4F0D2]"
                        : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A]"
                      : isNight
                        ? "border-[#2D323C] bg-[#15181D] text-[#DFDCD4] hover:border-[#4B7958]"
                        : "border-[#E3DFD6] bg-[#FAF9F5] text-[#3F3B34] hover:border-[#4B7958]"
                  }`}
                >
                  {active && (
                    <Check
                      key={`check-${opt.id}`}
                      className="sleep-check-pop h-3.5 w-3.5 shrink-0"
                    />
                  )}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
          <div
            data-testid="personal-proof-line"
            className={`rounded-xl border px-3 py-2 text-[11px] leading-relaxed break-words ${
              personalProof.hasEnoughData
                ? isNight
                  ? "border-[#2D503C] bg-[#172B20] text-[#C4F0D2]"
                  : "border-[#C7E7CF] bg-[#EFF8F1] text-[#1C472A]"
                : isNight
                  ? "border-[#292D36] bg-[#15181D] text-[#9D9890]"
                  : "border-[#ECE8DF] bg-[#FAF9F5] text-[#6E6A63]"
            }`}
          >
            {personalProof.summaryLine?.trim() ||
              "明早醒来随手点一下体感，慢慢积累属于你自己的真实节奏印证"}
          </div>
        </div>
      </section>

      {profile.isDemoData && onStartFresh && (
        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => {
              triggerTactileFeedback("soft");
              void onStartFresh();
            }}
            data-testid="home-start-fresh-btn"
            className={`sleep-press-subtle text-xs underline underline-offset-2 ${mutedText}`}
          >
            当前为体验示例，点此清空并开始我的第一晚
          </button>
        </div>
      )}
    </div>
  );
}
