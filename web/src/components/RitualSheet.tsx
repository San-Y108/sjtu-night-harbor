"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Anchor, Check, ChevronLeft, ChevronRight, Moon, Sparkles, X } from "lucide-react";
import type { DeadlineItem, EveningShutdownLog, RootCauseTag, UserProfile } from "@/lib/types";
import { TOMORROW_SLOTS, formatDueRelative, isOpenActionableDeadline } from "./types-ui";

export type RitualStep = "choose" | "ddl" | "phone";

interface RitualSheetProps {
  open: boolean;
  initialStep: RitualStep;
  profile: UserProfile;
  deadlines: DeadlineItem[];
  serverNowMs: number;
  onClose: () => void;
  onStartMeTime: () => void;
  onDeadlineUpdated: (updated: DeadlineItem) => void;
  onDeadlinesReplaced: (items: DeadlineItem[]) => void;
  onShutdownSaved: (log: EveningShutdownLog, message: string) => void;
}

export function RitualSheet({
  open,
  initialStep,
  profile,
  deadlines,
  serverNowMs,
  onClose,
  onStartMeTime,
  onDeadlineUpdated,
  onDeadlinesReplaced,
  onShutdownSaved,
}: RitualSheetProps) {
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState<RitualStep>(initialStep);
  const [ddlIdx, setDdlIdx] = useState(0);
  const [nextStepDraft, setNextStepDraft] = useState("");
  const [slotDraft, setSlotDraft] = useState(TOMORROW_SLOTS[0]);
  const [phoneReminder, setPhoneReminder] = useState(
    "先把手机放到够不着的地方，明天午休再继续看",
  );
  const [busy, setBusy] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const actionableDeadlines = deadlines.filter(isOpenActionableDeadline);
  const safeIdx =
    actionableDeadlines.length > 0
      ? Math.min(ddlIdx, actionableDeadlines.length - 1)
      : 0;
  const activeDdl = actionableDeadlines[safeIdx] ?? null;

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
      if (!res.ok) throw new Error(data.error || "加载示例失败");
      onDeadlinesReplaced(data.deadlines || []);
      setDdlIdx(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "加载示例失败");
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
                taskTitle: payload.taskTitle || "今晚的牵挂",
                nextStep: payload.nextStep,
                tomorrowSlot: payload.tomorrowSlot || TOMORROW_SLOTS[0],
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
    if (!res.ok) throw new Error(data.error || "保存失败");
    onShutdownSaved(data.shutdown, payload.toastMsg);
  };

  const handleParkToTomorrow = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const text =
        nextStepDraft.trim() ||
        (activeDdl
          ? `明早打开「${activeDdl.title}」，先写下开头第一步`
          : "明早醒来再看今天记下的这件事");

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
        if (!patchRes.ok) throw new Error(patchData.error || "停靠失败");
        onDeadlineUpdated(patchData.deadline);
      }

      await commitShutdown({
        causeTag: "ddl",
        deadlineId: activeDdl?.id,
        taskTitle: activeDdl?.title || "今晚的牵挂",
        nextStep: text,
        tomorrowSlot: slotDraft,
        toastMsg: `已安全停靠到${slotDraft}，今晚的大脑可以先下班了`,
      });

      setDoneMessage(`已停靠到${slotDraft}，今晚放心休息`);
      setNextStepDraft("");
      window.setTimeout(() => onClose(), 850);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "停靠失败");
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
        ifThenAction: phoneReminder.trim() || "放下手机，明早再看",
        toastMsg: "已收起手机，今晚好好休息",
      });
      setDoneMessage("放下手机，明早再看。晚安");
      window.setTimeout(() => onClose(), 850);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "保存失败");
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
          aria-label="睡前停靠引导"
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#080A11]/70 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 20 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-lg rounded-t-[28px] bg-[#121521]/95 px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-5 shadow-[0_-16px_60px_rgba(0,0,0,0.65)] sm:rounded-[28px] sm:pb-6"
          >
            {/* Header */}
            <div className="flex items-center justify-between">
              {step !== "choose" && !doneMessage ? (
                <button
                  type="button"
                  onClick={() => setStep("choose")}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-white/[0.05] px-3 text-xs text-[#ABA7A0] hover:text-[#F2EDE4]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>换一个</span>
                </button>
              ) : (
                <span className="text-xs text-[#E0A458]">今夜停靠</span>
              )}

              <button
                type="button"
                aria-label="关闭"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05] text-[#ABA7A0] hover:text-[#F2EDE4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {doneMessage ? (
              <div className="py-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#7CA98E]/18 text-[#7CA98E]">
                  <Check className="h-6 w-6" />
                </div>
                <p className="font-sanctuary mt-4 text-lg font-medium text-[#F2EDE4]">
                  {doneMessage}
                </p>
              </div>
            ) : step === "choose" ? (
              <div className="mt-4 space-y-3">
                <h2 className="font-sanctuary text-xl font-semibold text-[#F2EDE4]">
                  今晚想先放下哪一件？
                </h2>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onStartMeTime();
                      onClose();
                    }}
                    className="w-full rounded-2xl bg-white/[0.045] p-4 text-left transition-colors hover:bg-white/[0.08]"
                  >
                    <div className="text-sm font-medium text-[#F2EDE4]">
                      留 {profile.meTimeMinutes || 15} 分钟给自己
                    </div>
                    <div className="mt-1 text-xs text-[#ABA7A0]">
                      白天太满了，先无负罪感地放松一会再睡
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep("ddl")}
                    className="w-full rounded-2xl bg-white/[0.045] p-4 text-left transition-colors hover:bg-white/[0.08]"
                  >
                    <div className="flex items-center justify-between text-sm font-medium text-[#F2EDE4]">
                      <span>把一件牵挂停靠到明天</span>
                      {actionableDeadlines.length > 0 && (
                        <span className="rounded-full bg-[#E0A458]/16 px-2 py-0.5 text-[11px] text-[#E0A458]">
                          {actionableDeadlines.length} 项待收尾
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[#ABA7A0]">
                      写下明早第一行动作，大脑就可以先下班
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep("phone")}
                    className="w-full rounded-2xl bg-white/[0.045] p-4 text-left transition-colors hover:bg-white/[0.08]"
                  >
                    <div className="text-sm font-medium text-[#F2EDE4]">
                      跟着呼吸放下手机
                    </div>
                    <div className="mt-1 text-xs text-[#ABA7A0]">
                      手指还在惯性滑动，给自己一个温柔出口
                    </div>
                  </button>
                </div>
              </div>
            ) : step === "ddl" ? (
              <div className="mt-4 space-y-4">
                {activeDdl ? (
                  <div className="space-y-2 rounded-2xl bg-white/[0.04] p-4">
                    <div className="flex items-center justify-between text-[11px] text-[#ABA7A0]">
                      <span className="truncate">
                        {activeDdl.courseCode ? `${activeDdl.courseCode} · ` : ""}
                        {formatDueRelative(activeDdl.dueAt, serverNowMs).label}
                      </span>
                      {actionableDeadlines.length > 1 && (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            aria-label="上一项"
                            onClick={() =>
                              setDdlIdx((i) =>
                                i > 0 ? i - 1 : actionableDeadlines.length - 1,
                              )
                            }
                            className="rounded-full p-1 hover:bg-white/[0.08]"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <span className="tabular-nums">
                            {safeIdx + 1} / {actionableDeadlines.length}
                          </span>
                          <button
                            type="button"
                            aria-label="下一项"
                            onClick={() =>
                              setDdlIdx((i) =>
                                (i + 1) % actionableDeadlines.length,
                              )
                            }
                            className="rounded-full p-1 hover:bg-white/[0.08]"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#F2EDE4]">
                      {activeDdl.title}
                    </h3>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs text-[#ABA7A0]">
                    <span>写下脑海里还在转的一件事</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleLoadDemo}
                      className="text-[#E0A458] underline-offset-4 hover:underline"
                    >
                      体验交大示例
                    </button>
                  </div>
                )}

                <input
                  type="text"
                  value={nextStepDraft}
                  onChange={(e) => setNextStepDraft(e.target.value)}
                  placeholder="写下明早接手的第一行动作，今晚的大脑就可以先下班了"
                  className="w-full rounded-2xl bg-[#080A11]/70 px-4 py-3 text-xs text-[#F2EDE4] placeholder:text-[#74727A] focus:outline-none"
                />

                <div className="flex flex-wrap gap-1.5">
                  {TOMORROW_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSlotDraft(slot)}
                      className={`min-h-[36px] rounded-full px-3 text-[11px] transition-colors ${
                        slotDraft === slot
                          ? "bg-[#E0A458]/20 text-[#E0A458]"
                          : "bg-white/[0.04] text-[#ABA7A0]"
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>

                {errorMsg && (
                  <p className="rounded-xl bg-[#D4836A]/15 px-3 py-2 text-xs text-[#D4836A]">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleParkToTomorrow}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#E0A458] px-5 text-sm font-semibold text-[#080A11] disabled:opacity-60"
                >
                  <Anchor className="h-4 w-4" />
                  <span>{busy ? "正在停靠..." : "封存到明天"}</span>
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <h2 className="font-sanctuary text-lg font-semibold text-[#F2EDE4]">
                  待会儿想摸手机时
                </h2>
                <div className="rounded-2xl bg-white/[0.04] p-4">
                  <input
                    type="text"
                    value={phoneReminder}
                    onChange={(e) => setPhoneReminder(e.target.value)}
                    className="w-full bg-transparent text-xs leading-relaxed text-[#F2EDE4] focus:outline-none"
                  />
                </div>
                <p className="text-xs text-[#ABA7A0]">
                  <Sparkles className="mr-1 inline h-3.5 w-3.5 text-[#7CA98E]" />
                  不用靠意志力硬扛，把想看的视频记个断点，明天午休继续。
                </p>

                {errorMsg && (
                  <p className="rounded-xl bg-[#D4836A]/15 px-3 py-2 text-xs text-[#D4836A]">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={handlePhoneCommit}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#7CA98E] px-5 text-sm font-semibold text-[#080A11] disabled:opacity-60"
                >
                  <Moon className="h-4 w-4" />
                  <span>{busy ? "正在收尾..." : "放下手机，明早再看"}</span>
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
