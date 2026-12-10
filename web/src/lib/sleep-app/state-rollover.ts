import { buildWakeSummaryFromRecord } from "./copy-engine";
import { shanghaiDateKey } from "./early-classes";
import { diffCycleDateDays, getSleepCycleDateStr } from "./psychology-loop";
import { createDefaultReasonPresets } from "./seed";
import type { ReasonPreset, SleepAppState } from "./types";

const LEGACY_GUILT_COPY_RE = /\u540e\u6094|\u62a5\u590d\u6027/;
const LEGACY_PREACHY_REGRET_HINTS = new Set<string>([
  "之前赶工通宵后第二天上课基本都在补觉，今晚写到收尾线就先保存去睡好吗？",
  "之前躺着越刷越清醒，闭眼已经凌晨一点多了，今晚把手机放远一点好吗？",
]);
const FALLBACK_GENTLE_REGRET_HINT =
  "今晚状态变了也没关系，先留 20 分钟放松、做完小动作，或者先积累经验都由你决定。";

function isIsoExpired(isoValue: string | null | undefined, nowMs: number): boolean {
  if (!isoValue) return false;
  const parsed = Date.parse(isoValue);
  return !Number.isFinite(parsed) || parsed <= nowMs;
}

export function sanitizeLoadedSleepAppState(
  state: SleepAppState,
  now = new Date(),
): SleepAppState {
  const nowMs = now.getTime();
  const snoozeExpired = isIsoExpired(state.tonightPlan?.snoozedUntil, nowMs);
  const allowanceExpired = isIsoExpired(state.tonightPlan?.leisureAllowanceUntil, nowMs);

  let presetsChanged = false;
  let nextPresets = state.reasonPresets;

  if (Array.isArray(state.reasonPresets)) {
    let defaultById: Map<string, ReasonPreset> | null = null;
    const mapped = state.reasonPresets.map((preset) => {
      const labelNeedsFix =
        typeof preset.label === "string" && LEGACY_GUILT_COPY_RE.test(preset.label);
      const shortNeedsFix =
        typeof preset.shortLabel === "string" && LEGACY_GUILT_COPY_RE.test(preset.shortLabel);
      const hintNeedsFix =
        typeof preset.regretHint === "string" &&
        (LEGACY_GUILT_COPY_RE.test(preset.regretHint) ||
          LEGACY_PREACHY_REGRET_HINTS.has(preset.regretHint));

      if (!labelNeedsFix && !shortNeedsFix && !hintNeedsFix) {
        return preset;
      }

      if (!defaultById) {
        defaultById = new Map(createDefaultReasonPresets().map((item) => [item.id, item]));
      }
      const def = defaultById.get(preset.id);
      presetsChanged = true;
      return {
        ...preset,
        label: labelNeedsFix ? def?.label ?? "白天太满，晚上想留点纯属自己的时间" : preset.label,
        shortLabel: shortNeedsFix ? def?.shortLabel ?? "想留点自己时间" : preset.shortLabel,
        regretHint: hintNeedsFix ? def?.regretHint ?? FALLBACK_GENTLE_REGRET_HINT : preset.regretHint,
      };
    });
    if (presetsChanged) {
      nextPresets = mapped;
    }
  }

  if (!snoozeExpired && !allowanceExpired && !presetsChanged) {
    return state;
  }

  return {
    ...state,
    reasonPresets: nextPresets,
    tonightPlan:
      snoozeExpired || allowanceExpired
        ? {
            ...state.tonightPlan,
            snoozedUntil: snoozeExpired ? null : state.tonightPlan.snoozedUntil ?? null,
            leisureAllowanceUntil: allowanceExpired
              ? null
              : state.tonightPlan.leisureAllowanceUntil ?? null,
          }
        : state.tonightPlan,
    updatedAt: now.toISOString(),
  };
}

function cleanStaleScheduledFlags<
  T extends { scheduledToday?: boolean; scheduledForDate?: string },
>(
  items: T[] | undefined,
  todayDateKey: string,
  cycleRolled: boolean,
): { items: T[] | undefined; changed: boolean } {
  if (!Array.isArray(items) || items.length === 0) {
    return { items, changed: false };
  }
  let changed = false;
  const next = items.map((item) => {
    const staleByDate = Boolean(
      item.scheduledForDate && item.scheduledForDate < todayDateKey,
    );
    const staleLegacy = Boolean(
      cycleRolled && item.scheduledToday && !item.scheduledForDate,
    );
    if (!staleByDate && !staleLegacy) {
      return item;
    }
    changed = true;
    return {
      ...item,
      scheduledToday: false,
      scheduledForDate: undefined,
    };
  });
  return { items: changed ? next : items, changed };
}

function cleanExpiredParkedFlags<
  T extends { parkedForMorningDate?: string | null; parkedFromCycleDate?: string | null },
>(
  items: T[] | undefined,
  currentSleepCycleDate: string,
): { items: T[] | undefined; changed: boolean } {
  if (!Array.isArray(items) || items.length === 0) {
    return { items, changed: false };
  }
  let changed = false;
  const next = items.map((item) => {
    const morningExpired = Boolean(
      item.parkedForMorningDate && item.parkedForMorningDate < currentSleepCycleDate,
    );
    const fromStaleWithoutMorning = Boolean(
      !item.parkedForMorningDate &&
        item.parkedFromCycleDate &&
        item.parkedFromCycleDate < currentSleepCycleDate,
    );
    if (!morningExpired && !fromStaleWithoutMorning) {
      return item;
    }
    changed = true;
    return {
      ...item,
      parkedForMorningDate: morningExpired ? null : item.parkedForMorningDate ?? null,
      parkedFromCycleDate: null,
    };
  });
  return { items: changed ? next : items, changed };
}

export function rollStateToTodayIfNeeded(state: SleepAppState, now = new Date()): SleepAppState {
  const sanitized = sanitizeLoadedSleepAppState(state, now);
  const currentSleepCycleDate = getSleepCycleDateStr(now);
  const todayDateKey = shanghaiDateKey(now);

  const tonightCapsule = sanitized.tonightCapsule ?? null;
  const pendingCapsule = sanitized.pendingMorningCapsule ?? null;
  const capsuleCrossedCycle = Boolean(
    tonightCapsule && tonightCapsule.date < currentSleepCycleDate,
  );
  const shouldPromoteTonightCapsule = Boolean(
    capsuleCrossedCycle && tonightCapsule && !tonightCapsule.unsealedAt,
  );

  // Stay inside the same 05:00 Asia/Shanghai sleep cycle (including 00:00 - 04:59):
  // keep all tonightPlan fields intact so midnight never wipes active plans or timers,
  // while still clearing any scheduledForDate strictly earlier than today's Shanghai date.
  if (sanitized.tonightPlan.date === currentSleepCycleDate) {
    const staleDdl = cleanStaleScheduledFlags(sanitized.ddlItems, todayDateKey, false);
    const staleCampus = cleanStaleScheduledFlags(sanitized.campusEvents, todayDateKey, false);

    if (!capsuleCrossedCycle && !staleDdl.changed && !staleCampus.changed) {
      return sanitized;
    }
    return {
      ...sanitized,
      ...(capsuleCrossedCycle
        ? {
            tonightCapsule: null,
            pendingMorningCapsule: shouldPromoteTonightCapsule ? tonightCapsule : pendingCapsule,
          }
        : {}),
      ...(staleDdl.changed && staleDdl.items ? { ddlItems: staleDdl.items } : {}),
      ...(staleCampus.changed ? { campusEvents: staleCampus.items } : {}),
      updatedAt: now.toISOString(),
    };
  }

  // Sleep cycle crossed 05:00 Asia/Shanghai cutoff: roll tonightPlan, promote unsealed capsule,
  // clear expired parkedForMorningDate tags (< currentSleepCycleDate), and clear stale today schedules.
  const nextTonightCapsule = capsuleCrossedCycle ? null : tonightCapsule;
  const nextPendingCapsule = shouldPromoteTonightCapsule
    ? tonightCapsule
    : pendingCapsule && !pendingCapsule.unsealedAt
      ? pendingCapsule
      : null;

  const ddlAfterParks = cleanExpiredParkedFlags(sanitized.ddlItems, currentSleepCycleDate);
  const ddlAfterSchedule = cleanStaleScheduledFlags(
    ddlAfterParks.items ?? sanitized.ddlItems,
    todayDateKey,
    true,
  );
  const nextDdlItems = ddlAfterSchedule.items ?? sanitized.ddlItems;

  const campusAfterParks = cleanExpiredParkedFlags(sanitized.campusEvents, currentSleepCycleDate);
  const campusAfterSchedule = cleanStaleScheduledFlags(
    campusAfterParks.items,
    todayDateKey,
    true,
  );
  const nextCampusEvents = campusAfterSchedule.items;

  let nextIgnoredDays = Math.max(0, Math.floor(sanitized.consecutiveIgnoredDays ?? 0));
  const lastActive = sanitized.lastActiveCycleDate ?? null;
  if (lastActive) {
    if (currentSleepCycleDate > lastActive && currentSleepCycleDate > sanitized.tonightPlan.date) {
      const missedDays = Math.max(0, diffCycleDateDays(lastActive, currentSleepCycleDate) - 1);
      nextIgnoredDays = Math.max(nextIgnoredDays, missedDays);
    } else if (currentSleepCycleDate < lastActive) {
      nextIgnoredDays = 0;
    }
  }

  const completedPriorNights = (sanitized.calendarDays ?? [])
    .filter((d) => d.date < currentSleepCycleDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  const latestCompletedNight = completedPriorNights[completedPriorNights.length - 1];
  const shouldRefreshWakeEvent = Boolean(
    latestCompletedNight &&
      (!sanitized.latestWakeEvent ||
        latestCompletedNight.date > sanitized.latestWakeEvent.date ||
        (latestCompletedNight.date === sanitized.latestWakeEvent.date &&
          sanitized.latestWakeEvent.sourceDeviceLabel === "准备就绪")),
  );
  const nextLatestWakeEvent =
    shouldRefreshWakeEvent && latestCompletedNight
      ? buildWakeSummaryFromRecord(latestCompletedNight)
      : sanitized.latestWakeEvent;

  return {
    ...sanitized,
    tonightPlan: {
      ...sanitized.tonightPlan,
      date: currentSleepCycleDate,
      completed: false,
      completedAt: null,
      snoozedUntil: null,
      leisureAllowanceUntil: null,
      usedLeisure20mTonight: false,
      snoozeCountTonight: 0,
      parkedDdlId: null,
      breathingCompletedAt: null,
      updatedAt: now.toISOString(),
    },
    tonightCapsule: nextTonightCapsule,
    pendingMorningCapsule: nextPendingCapsule,
    ddlItems: nextDdlItems,
    ...(sanitized.campusEvents !== undefined ? { campusEvents: nextCampusEvents } : {}),
    latestWakeEvent: nextLatestWakeEvent,
    consecutiveIgnoredDays: nextIgnoredDays,
    updatedAt: now.toISOString(),
  };
}
