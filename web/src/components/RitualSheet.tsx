"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Anchor, Check, ChevronLeft, ChevronRight, Moon, Sparkles, X } from "lucide-react";
import type {
  DeadlineItem,
  EveningShutdownLog,
  Locale,
  RootCauseTag,
  UserProfile,
} from "@/lib/types";
import {
  formatDueRelative,
  getTomorrowSlots,
  isOpenActionableDeadline,
  t,
} from "./types-ui";
import { useSafeReducedMotion } from "./useSafeReducedMotion";
import { VoiceOffloadButton } from "./VoiceOffloadButton";

export type RitualStep = "choose" | "ddl" | "phone";

interface RitualSheetProps {
  open: boolean;
  initialStep: RitualStep;
  locale: Locale;
  profile: UserProfile;
  deadlines: DeadlineItem[];
  serverNowMs: number;
  onClose: () => void;
  onStartMeTime: () => void;
  onDeadlineUpdated: (updated: DeadlineItem) => void;
  onDeadlinesReplaced: (items: DeadlineItem[]) => void;
  onShutdownSaved: (log: EveningShutdownLog, message: string) => void;
  onOpenDockedCard?: () => void;
}

export function RitualSheet({
  open,
  initialStep,
  locale,
  profile,
  deadlines,
  serverNowMs,
  onClose,
  onStartMeTime,
  onDeadlineUpdated,
  onDeadlinesReplaced,
  onShutdownSaved,
  onOpenDockedCard,
}: RitualSheetProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const slots = getTomorrowSlots(locale);
  const [step, setStep] = useState<RitualStep>(initialStep);
  const [ddlIdx, setDdlIdx] = useState(0);
  const [nextStepDraft, setNextStepDraft] = useState("");
  const [slotDraft, setSlotDraft] = useState(slots[0].value);
  const [phoneReminder, setPhoneReminder] = useState(
    t(
      locale,
      "先把手机放到够不着的地方，明天午休再继续看",
      "Set the phone across the desk and resume at lunch tomorrow",
    ),
  );
  const [busy, setBusy] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const actionableDeadlines = deadlines.filter(isOpenActionableDeadline);
  const safeIdx =
    actionableDeadlines.length > 0
      ? Math.min(ddlIdx, actionableDeadlines.length - 1)
      : 0;
  const activeDdl = actionableDeadlines[safeIdx] ?? null;
  const activeSlotLabel =
    slots.find((s) => s.value === slotDraft)?.label ?? slotDraft;

  const handleLoadDemo = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/canvas/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useDemo: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t(locale, "加载示例失败", "Failed to load demo"));
      onDeadlinesReplaced(data.deadlines || []);
      setDdlIdx(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t(locale, "加载示例失败", "Failed"));
    } finally {
      setBusy(false);
    }
  };

  const commitShutdown = async (payload: {
    causeTag?: RootCauseTag;
    taskTitle?: string;
    nextStep?: string;
    tomorrowSlot?: string;
    deadlineId?: string;
    ifThenAction?: string;
    lateNightRecoveryUsed?: boolean;
    toastMsg: string;
  }) => {
    const res = await fetch("/api/evening/shutdown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        meTimeBudgetMin: profile.meTimeMinutes || 15,
        meTimeCompleted: false,
        parkedDeadlineIds: payload.deadlineId ? [payload.deadlineId] : [],
        concreteNextSteps: payload.nextStep
          ? [
              {
                deadlineId: payload.deadlineId,
                taskTitle: payload.taskTitle || t(locale, "今晚的牵挂", "Tonight's worry"),
                nextStep: payload.nextStep,
                tomorrowSlot: payload.tomorrowSlot || slots[0].value,
              },
            ]
          : [],
        cardSealed: Boolean(payload.nextStep),
        ifThenAction: payload.ifThenAction,
        causeTag: payload.causeTag,
        lateNightRecoveryUsed: Boolean(payload.lateNightRecoveryUsed),
        bedtimeProxyAt: new Date().toISOString(),
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || t(locale, "保存失败", "Save failed"));
    onShutdownSaved(data.shutdown, payload.toastMsg);
  };

  const handleParkToTomorrow = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const text =
        nextStepDraft.trim() ||
        (activeDdl
          ? t(
              locale,
              `明早打开「${activeDdl.title}」，先写下开头第一步`,
              `Open "${activeDdl.title}" tomorrow morning and draft the first step`,
            )
          : t(locale, "明早醒来再看今天记下的这件事", "Revisit this note tomorrow morning"));

      if (activeDdl) {
        const patchRes = await fetch(`/api/canvas/deadlines/${activeDdl.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "parked",
            concreteNextStep: text,
            parkedSlot: slotDraft,
            seal: true,
          }),
        });
        const patchData = await patchRes.json();
        if (!patchRes.ok) throw new Error(patchData.error || t(locale, "停靠失败", "Parking failed"));
        onDeadlineUpdated(patchData.deadline);
      }

      await commitShutdown({
        causeTag: "ddl",
        deadlineId: activeDdl?.id,
        taskTitle: activeDdl?.title || t(locale, "今晚的牵挂", "Tonight's worry"),
        nextStep: text,
        tomorrowSlot: slotDraft,
        toastMsg: t(
          locale,
          `已安全停靠到${activeSlotLabel}，今晚的大脑可以先下班了`,
          `Safely parked for ${activeSlotLabel}. Your mind can clock out now`,
        ),
      });

      setDoneMessage(
        t(locale, `已停靠到${activeSlotLabel}，今晚放心休息`, `Parked for ${activeSlotLabel}. Rest easy`),
      );
      setNextStepDraft("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t(locale, "停靠失败", "Parking failed"));
    } finally {
      setBusy(false);
    }
  };

  const handlePhoneCommit = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await commitShutdown({
        causeTag: "phone",
        ifThenAction: phoneReminder.trim() || t(locale, "放下手机，明早再看", "Put phone down until morning"),
        toastMsg: t(locale, "已收起手机，今晚好好休息", "Phone put aside. Have a restful night"),
      });
      setDoneMessage(t(locale, "放下手机，明早再看。晚安", "Put phone down until morning. Good night"));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t(locale, "保存失败", "Save failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t(locale, "睡前停靠引导", "Evening Wind-Down")}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 20 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{ boxShadow: "var(--card-shadow)" }}
            className="w-full max-w-lg rounded-t-[28px] border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-5 sm:rounded-[28px] sm:pb-6"
          >
            <div className="flex items-center justify-between">
              {step !== "choose" && !doneMessage ? (
                <button
                  type="button"
                  onClick={() => setStep("choose")}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>{t(locale, "返回", "Back")}</span>
                </button>
              ) : (
                <span className="text-xs text-[var(--accent-amber)]">
                  {t(locale, "今夜停靠", "Evening Park")}
                </span>
              )}

              <button
                type="button"
                aria-label={t(locale, "关闭", "Close")}
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {doneMessage ? (
              <div className="py-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]">
                  <Check className="h-6 w-6" />
                </div>
                <p className="font-sanctuary mt-4 text-lg font-medium text-[var(--text-primary)]">
                  {doneMessage}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {onOpenDockedCard && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDockedCard();
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{t(locale, "保存今晚泊岸卡", "Save Tonight's Card")}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-[42px] items-center rounded-full bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)]"
                  >
                    {t(locale, "安心关闭", "Done")}
                  </button>
                </div>
              </div>
            ) : step === "choose" ? (
              <div className="mt-4 space-y-3">
                <h2 className="font-sanctuary text-xl font-semibold text-[var(--text-primary)]">
                  {t(locale, "今晚想先放下哪一件？", "What would help you settle tonight?")}
                </h2>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onStartMeTime();
                      onClose();
                    }}
                    className="w-full rounded-2xl bg-[var(--bg-subtle)] p-4 text-left transition-opacity hover:opacity-90"
                  >
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      {t(
                        locale,
                        `留 ${profile.meTimeMinutes || 15} 分钟给自己`,
                        `Take ${profile.meTimeMinutes || 15}m for yourself`,
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-secondary)]">
                      {t(
                        locale,
                        "白天太满了，先无负罪感地放松一会再睡",
                        "Unwind guilt-free before lights out",
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep("ddl")}
                    className="w-full rounded-2xl bg-[var(--bg-subtle)] p-4 text-left transition-opacity hover:opacity-90"
                  >
                    <div className="flex items-center justify-between text-sm font-medium text-[var(--text-primary)]">
                      <span>{t(locale, "把一件牵挂停靠到明天", "Park one task for tomorrow")}</span>
                      {actionableDeadlines.length > 0 && (
                        <span className="rounded-full bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[11px] text-[var(--accent-amber)]">
                          {t(locale, `${actionableDeadlines.length} 项待收尾`, `${actionableDeadlines.length} open`)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-secondary)]">
                      {t(
                        locale,
                        "写下明早第一行动作，大脑就可以先下班",
                        "Write tomorrow's first tiny step so your brain can clock out",
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep("phone")}
                    className="w-full rounded-2xl bg-[var(--bg-subtle)] p-4 text-left transition-opacity hover:opacity-90"
                  >
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      {t(locale, "跟着呼吸放下手机", "Slow down and set phone aside")}
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-secondary)]">
                      {t(
                        locale,
                        "手指还在惯性滑动，给自己一个温柔出口",
                        "Break autopilot scrolling with one calm exit",
                      )}
                    </div>
                  </button>
                </div>
              </div>
            ) : step === "ddl" ? (
              <div className="mt-4 space-y-4">
                {activeDdl ? (
                  <div className="space-y-2 rounded-2xl bg-[var(--bg-subtle)] p-4">
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                      <span className="truncate">
                        {activeDdl.courseCode ? `${activeDdl.courseCode} · ` : ""}
                        {formatDueRelative(activeDdl.dueAt, serverNowMs, locale).label}
                      </span>
                      {actionableDeadlines.length > 1 && (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            aria-label={t(locale, "上一项", "Previous")}
                            onClick={() =>
                              setDdlIdx((i) =>
                                i > 0 ? i - 1 : actionableDeadlines.length - 1,
                              )
                            }
                            className="rounded-full p-1 hover:bg-[var(--bg-surface)]"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <span className="tabular-nums">
                            {safeIdx + 1} / {actionableDeadlines.length}
                          </span>
                          <button
                            type="button"
                            aria-label={t(locale, "下一项", "Next")}
                            onClick={() =>
                              setDdlIdx((i) => (i + 1) % actionableDeadlines.length)
                            }
                            className="rounded-full p-1 hover:bg-[var(--bg-surface)]"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {activeDdl.title}
                    </h3>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span>{t(locale, "写下脑海里还在转的一件事", "Write one thing lingering on your mind")}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleLoadDemo}
                      className="text-[var(--accent-amber)] underline-offset-4 hover:underline"
                    >
                      {t(locale, "体验交大示例", "Try SJTU demo")}
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  <input
                    type="text"
                    value={nextStepDraft}
                    onChange={(e) => setNextStepDraft(e.target.value)}
                    placeholder={t(
                      locale,
                      "写下明早接手的第一行动作，今晚的大脑就可以先下班了",
                      "Write tomorrow's exact first step so your mind can rest",
                    )}
                    className="w-full rounded-2xl bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  <VoiceOffloadButton
                    locale={locale}
                    onTranscript={(text) =>
                      setNextStepDraft((prev) => (prev ? `${prev} ${text}` : text))
                    }
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {slots.map((slot) => (
                    <button
                      key={slot.value}
                      type="button"
                      onClick={() => setSlotDraft(slot.value)}
                      className={`min-h-[36px] rounded-full px-3 text-[11px] transition-colors ${
                        slotDraft === slot.value
                          ? "bg-[var(--accent-amber-soft)] font-medium text-[var(--accent-amber)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>

                {errorMsg && (
                  <p className="rounded-xl bg-[var(--accent-dusk-soft)] px-3 py-2 text-xs text-[var(--accent-dusk)]">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleParkToTomorrow}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[var(--accent-amber-ink)] disabled:opacity-60"
                >
                  <Anchor className="h-4 w-4" />
                  <span>
                    {busy
                      ? t(locale, "正在停靠...", "Parking...")
                      : t(locale, "封存到明天", "Park for Tomorrow")}
                  </span>
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <h2 className="font-sanctuary text-lg font-semibold text-[var(--text-primary)]">
                  {t(locale, "待会儿想摸手机时", "If you reach for your phone later")}
                </h2>
                <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
                  <input
                    type="text"
                    value={phoneReminder}
                    onChange={(e) => setPhoneReminder(e.target.value)}
                    className="w-full bg-transparent text-xs leading-relaxed text-[var(--text-primary)] focus:outline-none"
                  />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  <Sparkles className="mr-1 inline h-3.5 w-3.5 text-[var(--accent-sage)]" />
                  {t(
                    locale,
                    "不用靠意志力硬扛，把想看的视频记个断点，明天午休继续。",
                    "No willpower battle—bookmark where you left off and continue at lunch.",
                  )}
                </p>

                {errorMsg && (
                  <p className="rounded-xl bg-[var(--accent-dusk-soft)] px-3 py-2 text-xs text-[var(--accent-dusk)]">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={handlePhoneCommit}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-sage)] px-5 text-sm font-semibold text-[var(--accent-amber-ink)] disabled:opacity-60"
                >
                  <Moon className="h-4 w-4" />
                  <span>
                    {busy
                      ? t(locale, "正在收尾...", "Wrapping up...")
                      : t(locale, "放下手机，明早再看", "Put Phone Down Until Morning")}
                  </span>
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
