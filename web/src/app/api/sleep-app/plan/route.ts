import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isCourse, mergeCampusTodos } from "@/lib/sleep-app/campus-todos";
import {
  buildAllDailyNotifications,
  buildWakeSummaryFromRecord,
} from "@/lib/sleep-app/copy-engine";
import { needsReview } from "@/lib/sleep-app/import-review";
import {
  ALL_NIGHT_CARD_ARMS,
  BANDIT_MAX_DECISION_LOGS,
  computePersonalBodyFeelProof,
  ensureDecisionLogForRouting,
  evaluateMicroPsychRouting,
  findMorningCapsulePreset,
  findParkableDdlItem,
  getCapsuleMorningPrompt,
  getMorningEnergyLabel,
  getSleepCycleDateStr,
  settleBanditRewardsForDate,
  shiftCycleDateStr,
} from "@/lib/sleep-app/psychology-loop";
import { updateSleepAppState } from "@/lib/sleep-app/store";
import type {
  AppDdlItem,
  BanditDecisionLog,
  MicroSignalEventType,
  MorningEnergyLevel,
  NightCardArmId,
  SleepDayRecord,
  TonightCapsuleState,
} from "@/lib/sleep-app/types";
import {
  findSleepAppGuardrailViolations,
  isValidIsoDate,
  isValidMorningEnergy,
  parseOptionalIsoDate,
} from "@/lib/sleep-app/validation";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

const VALID_MICRO_SIGNALS = new Set<MicroSignalEventType>([
  "route_exposure",
  "breath_start",
  "breath_complete_15s",
  "breath_skip",
  "card_tap",
  "companion_dismiss",
]);

function isValidMicroSignal(val: unknown): val is MicroSignalEventType {
  return typeof val === "string" && VALID_MICRO_SIGNALS.has(val as MicroSignalEventType);
}

function isValidNightCardArm(val: unknown): val is NightCardArmId {
  return typeof val === "string" && (ALL_NIGHT_CARD_ARMS as readonly string[]).includes(val);
}

export async function POST(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const body = (await request.json().catch(() => ({}))) as {
    mode?:
      | "select"
      | "update_preset"
      | "set_capsule"
      | "unseal_capsule"
      | "record_morning_feel"
      | "park_ddl"
      | "log_micro_signal";
    reasonId?: string;
    actionId?: string;
    customActionLabel?: string;
    shortTag?: string;
    capsuleId?: string;
    label?: string;
    target?: "pending" | "tonight";
    energy?: MorningEnergyLevel;
    date?: string;
    ddlId?: string;
    event?: MicroSignalEventType;
    arm?: NightCardArmId;
    simulatedNowIso?: string;
  };

  const parsedSimulatedNow = parseOptionalIsoDate(body.simulatedNowIso);
  const effectiveNow = parsedSimulatedNow ?? new Date();
  const cycleDate = getSleepCycleDateStr(effectiveNow);

  try {
    let responseMeta: {
      message?: string;
      capsule?: TonightCapsuleState | null;
      morningPrompt?: string;
      morningEnergy?: MorningEnergyLevel;
      parkedDdl?: AppDdlItem;
      signalEvent?: MicroSignalEventType;
      decisionLog?: BanditDecisionLog | null;
      settledBanditCount?: number;
    } = {};

    const nextState = await updateSleepAppState(
      visitor.userId,
      (current) => {
        if (body.mode === "park_ddl") {
          const requestedId = typeof body.ddlId === "string" ? body.ddlId.trim() : "";
          let target: AppDdlItem | undefined;
          if (requestedId) {
            target = mergeCampusTodos(current).find((item) => item.id === requestedId);
            if (!target) {
              throw new Error("未找到对应的待办事项");
            }
            if (target.completed) {
              throw new Error("这项待办已经完成了，不用再挂起到明早");
            }
            if (target.hidden || isCourse(target) || needsReview(target)) {
              throw new Error("这项导入事项尚未核对，先确认信息后再安排");
            }
          } else {
            target = findParkableDdlItem(current, effectiveNow) ?? undefined;
            if (!target) {
              throw new Error("当前没有需要挂起到明早的未完成待办");
            }
          }

          const nextCycleDate = shiftCycleDateStr(cycleDate, 1);
          const updatedTarget: AppDdlItem = {
            ...target,
            scheduledToday: false,
            scheduledForDate: undefined,
            parkedFromCycleDate: cycleDate,
            parkedForMorningDate: nextCycleDate,
          };

          const ddlItems = current.ddlItems.map((item) =>
            item.id === target.id ? updatedTarget : item,
          );
          const campusEvents = Array.isArray(current.campusEvents)
            ? current.campusEvents.map((ev) =>
                ev.id === target.id
                  ? {
                      ...ev,
                      scheduledToday: false,
                      scheduledForDate: undefined,
                      parkedFromCycleDate: cycleDate,
                      parkedForMorningDate: nextCycleDate,
                    }
                  : ev,
              )
            : current.campusEvents;
          const ensured = ensureDecisionLogForRouting(
            current.decisionLogs ?? [],
            evaluateMicroPsychRouting(current, effectiveNow),
            effectiveNow,
          );
          const decisionLogs = ensured.logs.map((log) =>
            log.cycleDate === cycleDate &&
            !log.rewardSettled &&
            log.chosenArm === "park_one_ddl"
              ? { ...log, acceptedTonight: true }
              : log,
          );

          responseMeta = {
            parkedDdl: updatedTarget,
            message: `已先交给明早清醒的你：「${target.title}」，今晚放心收尾。`,
          };

          return {
            ...current,
            ddlItems,
            ...(campusEvents !== undefined ? { campusEvents } : {}),
            tonightPlan: {
              ...current.tonightPlan,
              parkedDdlId: target.id,
              updatedAt: effectiveNow.toISOString(),
            },
            decisionLogs,
            lastActiveCycleDate: cycleDate,
            consecutiveIgnoredDays: 0,
          };
        }

        if (body.mode === "log_micro_signal") {
          if (!isValidMicroSignal(body.event)) {
            throw new Error("无效的微交互信号类型");
          }
          const signalEvent = body.event;
          const validArm = isValidNightCardArm(body.arm) ? body.arm : undefined;
          const routing = evaluateMicroPsychRouting(current, effectiveNow);

          let nextLogs = Array.isArray(current.decisionLogs)
            ? [...current.decisionLogs].slice(-BANDIT_MAX_DECISION_LOGS)
            : [];
          let activeLog: BanditDecisionLog | null = null;

          if (
            signalEvent === "route_exposure" ||
            signalEvent === "card_tap" ||
            signalEvent === "breath_complete_15s"
          ) {
            const ensured = ensureDecisionLogForRouting(nextLogs, routing, effectiveNow);
            nextLogs = ensured.logs;
            activeLog = ensured.log;
          }

          let nextTonightPlan = current.tonightPlan;

          if (signalEvent === "breath_complete_15s") {
            const doneIso = effectiveNow.toISOString();
            nextTonightPlan = {
              ...current.tonightPlan,
              breathingCompletedAt: doneIso,
              updatedAt: doneIso,
            };
            nextLogs = nextLogs.map((log) => {
              if (
                log.cycleDate === cycleDate &&
                !log.rewardSettled &&
                (log.chosenArm === "breath_447" ||
                  (routing.contextBucket !== null && log.contextBucket === routing.contextBucket))
              ) {
                const updated = { ...log, acceptedTonight: true };
                if (activeLog && log.contextBucket === activeLog.contextBucket) {
                  activeLog = updated;
                }
                return updated;
              }
              return log;
            });
          } else if (signalEvent === "card_tap") {
            nextLogs = nextLogs.map((log) => {
              const isImmediateAcceptArm =
                log.chosenArm === "guilt_free_20m" || log.chosenArm === "park_one_ddl";
              if (
                log.cycleDate === cycleDate &&
                !log.rewardSettled &&
                isImmediateAcceptArm &&
                (!validArm || log.chosenArm === validArm)
              ) {
                const updated = { ...log, acceptedTonight: true };
                if (activeLog && log.contextBucket === activeLog.contextBucket) {
                  activeLog = updated;
                }
                return updated;
              }
              return log;
            });
          }

          responseMeta = {
            signalEvent,
            decisionLog: activeLog,
            message: "已静默记下本次节奏反馈。",
          };

          return {
            ...current,
            tonightPlan: nextTonightPlan,
            decisionLogs: nextLogs.slice(-BANDIT_MAX_DECISION_LOGS),
            lastActiveCycleDate: cycleDate,
            consecutiveIgnoredDays: 0,
          };
        }

        if (body.mode === "set_capsule") {
          const preset = findMorningCapsulePreset(
            typeof body.capsuleId === "string" ? body.capsuleId.trim() : undefined,
          );
          const customLabel = typeof body.label === "string" ? body.label.trim() : "";
          const rawLabel = customLabel || preset?.label || "";
          if (!rawLabel) {
            throw new Error("请选择一个明早小确幸预设，或输入自定义内容");
          }
          const rawShortTagInput = typeof body.shortTag === "string" ? body.shortTag.trim() : "";
          const rawViolations = findSleepAppGuardrailViolations(
            `${rawLabel} ${rawShortTagInput}`,
          );
          if (rawViolations.length > 0) {
            throw new Error("内容包含不支持的字符或词句，请换一句更自然的表达");
          }

          const cleanLabel = rawLabel.slice(0, 60);
          const rawTag = rawShortTagInput
            ? rawShortTagInput
            : customLabel && (!preset || customLabel !== preset.label)
              ? cleanLabel.slice(0, 8)
              : preset?.shortTag || cleanLabel.slice(0, 8);
          const cleanTag = rawTag.slice(0, 16);

          const capsule: TonightCapsuleState = {
            date: getSleepCycleDateStr(effectiveNow),
            capsuleId: preset && !customLabel ? preset.id : preset?.id || "custom",
            label: cleanLabel,
            shortTag: cleanTag,
            savedAt: effectiveNow.toISOString(),
            unsealedAt: null,
          };
          responseMeta = {
            capsule,
            message: `已存到明早：${capsule.shortTag}。不是戒掉快乐，是留到明早醒来拆。`,
          };
          const decisionLogs = Array.isArray(current.decisionLogs)
            ? current.decisionLogs.map((log) =>
                log.cycleDate === cycleDate &&
                !log.rewardSettled &&
                log.chosenArm === "morning_capsule"
                  ? { ...log, acceptedTonight: true }
                  : log,
              )
            : current.decisionLogs;

          return {
            ...current,
            tonightCapsule: capsule,
            decisionLogs,
            lastActiveCycleDate: cycleDate,
            consecutiveIgnoredDays: 0,
          };
        }

        if (body.mode === "unseal_capsule") {
          const pending = current.pendingMorningCapsule ?? null;
          const tonight = current.tonightCapsule ?? null;
          const requestedId = typeof body.capsuleId === "string" ? body.capsuleId.trim() : "";

          let slot: "pending" | "tonight" | null = null;
          if (body.target === "tonight" && tonight) {
            slot = "tonight";
          } else if (body.target === "pending" && pending) {
            slot = "pending";
          } else if (
            requestedId &&
            tonight?.capsuleId === requestedId &&
            pending?.capsuleId !== requestedId
          ) {
            slot = "tonight";
          } else if (pending && !pending.unsealedAt) {
            slot = "pending";
          } else if (tonight && !tonight.unsealedAt) {
            slot = "tonight";
          } else if (pending) {
            slot = "pending";
          } else if (tonight) {
            slot = "tonight";
          }

          if (!slot) {
            throw new Error("目前还没有待拆封的小确幸胶囊");
          }

          const source = slot === "pending" ? pending! : tonight!;
          const unsealed: TonightCapsuleState = {
            ...source,
            unsealedAt: source.unsealedAt || effectiveNow.toISOString(),
          };
          const morningPrompt = getCapsuleMorningPrompt(unsealed);
          responseMeta = {
            capsule: unsealed,
            morningPrompt,
            message: morningPrompt,
          };

          return slot === "pending"
            ? {
                ...current,
                pendingMorningCapsule: unsealed,
                lastActiveCycleDate: cycleDate,
                consecutiveIgnoredDays: 0,
              }
            : {
                ...current,
                tonightCapsule: unsealed,
                lastActiveCycleDate: cycleDate,
                consecutiveIgnoredDays: 0,
              };
        }

        if (body.mode === "record_morning_feel") {
          if (!isValidMorningEnergy(body.energy)) {
            throw new Error("体感选项无效，请选择 fresh、okay 或 groggy");
          }
          if (body.date !== undefined && !isValidIsoDate(body.date)) {
            throw new Error("日期格式无效，请使用 YYYY-MM-DD");
          }
          const energy = body.energy;
          const explicitDate = body.date;
          let targetDate = explicitDate;
          let refreshedWakeRecord: SleepDayRecord | null = null;

          if (!explicitDate) {
            const priorRecords = current.calendarDays
              .filter((d) => d.date < cycleDate)
              .sort((a, b) => a.date.localeCompare(b.date));
            const candidateRecords =
              priorRecords.length > 0
                ? priorRecords
                : current.calendarDays
                    .filter((d) => d.date <= cycleDate)
                    .sort((a, b) => a.date.localeCompare(b.date));
            const latestCalRecord = candidateRecords[candidateRecords.length - 1];
            const wakeDateExistsInCal = current.calendarDays.some(
              (d) => d.date === current.latestWakeEvent.date,
            );
            if (
              latestCalRecord &&
              (!wakeDateExistsInCal || latestCalRecord.date > current.latestWakeEvent.date)
            ) {
              targetDate = latestCalRecord.date;
              refreshedWakeRecord = { ...latestCalRecord, morningEnergy: energy };
            } else {
              targetDate = current.latestWakeEvent.date;
            }
          }

          const calendarDays = targetDate
            ? current.calendarDays.map((day) =>
                day.date === targetDate ? { ...day, morningEnergy: energy } : day,
              )
            : current.calendarDays;

          const shouldUpdateLatestWake =
            !explicitDate || explicitDate === current.latestWakeEvent.date;
          const nextLatestWakeEvent = refreshedWakeRecord
            ? buildWakeSummaryFromRecord(refreshedWakeRecord)
            : shouldUpdateLatestWake
              ? { ...current.latestWakeEvent, morningEnergy: energy }
              : current.latestWakeEvent;

          const withEnergy = {
            ...current,
            calendarDays,
            latestWakeEvent: nextLatestWakeEvent,
            lastActiveCycleDate: cycleDate,
            consecutiveIgnoredDays: 0,
          };

          const beforeSettled = (withEnergy.decisionLogs ?? []).filter(
            (l) => l.rewardSettled,
          ).length;
          const settledState = targetDate
            ? settleBanditRewardsForDate(withEnergy, targetDate, effectiveNow, energy)
            : withEnergy;
          const afterSettled = (settledState.decisionLogs ?? []).filter(
            (l) => l.rewardSettled,
          ).length;

          responseMeta = {
            morningEnergy: energy,
            settledBanditCount: Math.max(0, afterSettled - beforeSettled),
            message: `已记下今早体感：${getMorningEnergyLabel(energy)}。`,
          };

          return settledState;
        }

        if (body.mode === "update_preset") {
          const rawActionLabel =
            typeof body.customActionLabel === "string" ? body.customActionLabel.trim() : "";
          const rawShortTag = typeof body.shortTag === "string" ? body.shortTag.trim() : "";
          if (!body.reasonId || !rawActionLabel) {
            throw new Error("请选择晚睡原因分组并填写自定义小动作");
          }
          const violations = findSleepAppGuardrailViolations(`${rawActionLabel} ${rawShortTag}`);
          if (violations.length > 0) {
            throw new Error("动作文案包含不支持的字符或词句，请换一句更自然的表达");
          }
          const cleanLabel = rawActionLabel.slice(0, 80);
          const targetExists = current.reasonPresets.some((p) => p.id === body.reasonId);
          if (!targetExists) {
            throw new Error("未找到对应的晚睡原因分组");
          }
          const newAction = {
            id:
              typeof body.actionId === "string" && body.actionId.trim()
                ? body.actionId.trim().slice(0, 48)
                : `act_${randomUUID().slice(0, 6)}`,
            label: cleanLabel,
            shortTag: (rawShortTag || cleanLabel.slice(0, 6)).slice(0, 16),
          };
          const reasonPresets = current.reasonPresets.map((preset) => {
            if (preset.id !== body.reasonId) return preset;
            const filtered = preset.actions.filter((a) => a.id !== newAction.id);
            return {
              ...preset,
              actions: [newAction, ...filtered].slice(0, 6),
            };
          });
          return {
            ...current,
            reasonPresets,
            tonightPlan: {
              ...current.tonightPlan,
              reasonId: body.reasonId,
              actionId: newAction.id,
              actionLabel: newAction.label,
              actionShortTag: newAction.shortTag,
              completed: false,
              completedAt: null,
              updatedAt: effectiveNow.toISOString(),
            },
            lastActiveCycleDate: cycleDate,
            consecutiveIgnoredDays: 0,
          };
        }

        const chosenReasonId = body.reasonId || current.tonightPlan.reasonId;
        const preset =
          current.reasonPresets.find((r) => r.id === chosenReasonId) ?? current.reasonPresets[0];
        const chosenAction =
          preset.actions.find((a) => a.id === body.actionId) ??
          preset.actions[0] ?? {
            id: "act_custom",
            label: "把手机放远一点，早点上床闭眼",
            shortTag: "早点休息",
          };

        return {
          ...current,
          tonightPlan: {
            ...current.tonightPlan,
            reasonId: preset.id,
            actionId: chosenAction.id,
            actionLabel: chosenAction.label,
            actionShortTag: chosenAction.shortTag,
            completed: false,
            completedAt: null,
            updatedAt: effectiveNow.toISOString(),
          },
          lastActiveCycleDate: cycleDate,
          consecutiveIgnoredDays: 0,
        };
      },
      effectiveNow,
    );

    const notifications = buildAllDailyNotifications(nextState, effectiveNow);
    const extraPayload: Record<string, unknown> = {};
    if (responseMeta.message) extraPayload.message = responseMeta.message;
    if (responseMeta.capsule !== undefined) extraPayload.capsule = responseMeta.capsule;
    if (responseMeta.morningPrompt) extraPayload.morningPrompt = responseMeta.morningPrompt;
    if (responseMeta.morningEnergy) {
      extraPayload.morningEnergy = responseMeta.morningEnergy;
      extraPayload.personalProof = computePersonalBodyFeelProof(nextState.calendarDays);
      if (responseMeta.settledBanditCount !== undefined) {
        extraPayload.settledBanditCount = responseMeta.settledBanditCount;
      }
    }
    if (responseMeta.parkedDdl) extraPayload.parkedDdl = responseMeta.parkedDdl;
    if (responseMeta.signalEvent) extraPayload.signalEvent = responseMeta.signalEvent;
    if (responseMeta.decisionLog !== undefined) extraPayload.decisionLog = responseMeta.decisionLog;

    const response = NextResponse.json({
      ok: true,
      ...extraPayload,
      state: nextState,
      notifications,
    });
    return attachVisitorCookie(response, visitor);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "保存今晚计划失败" },
      { status: 400 },
    );
  }
}
