import { createFreshSleepAppState, createInitialSleepAppState } from "@/lib/sleep-app/seed";
import {
  rollStateToTodayIfNeeded,
  sanitizeLoadedSleepAppState,
} from "@/lib/sleep-app/state-rollover";
import type { CampusEvent, CampusTermConfig, SleepAppState } from "@/lib/sleep-app/types";
import { getOrCreateDeviceVisitorId } from "./browser-visitor";

export { rollStateToTodayIfNeeded, sanitizeLoadedSleepAppState };

const LOCAL_STORAGE_KEY = "wanan_cn_state_v1";

interface NativeCampusPatch {
  campusEvents?: CampusEvent[];
  campusTerm?: CampusTermConfig;
  campusUpdatedAt?: string;
}

let cachedState: SleepAppState | null = null;
let cachedRawJson: string | null = null;
let cachedUserId: string | null = null;
let didHydrateInitialCampusPatch = false;

function isValidStateObject(value: unknown): value is SleepAppState {
  if (!value || typeof value !== "object") return false;
  const rec = value as Partial<SleepAppState>;
  return Boolean(
    rec.profile &&
      typeof rec.profile === "object" &&
      rec.tonightPlan &&
      typeof rec.tonightPlan === "object" &&
      Array.isArray(rec.reasonPresets) &&
      Array.isArray(rec.calendarDays) &&
      Array.isArray(rec.ddlItems),
  );
}

function parseStateJson(raw: string | null | undefined): SleepAppState | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return isValidStateObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function parseCampusPatchJson(raw: string | null | undefined): NativeCampusPatch | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const rec = parsed as Record<string, unknown>;
    const patch: NativeCampusPatch = {};
    if (Array.isArray(rec.campusEvents)) {
      patch.campusEvents = rec.campusEvents.filter(
        (ev): ev is CampusEvent =>
          Boolean(ev && typeof ev === "object" && typeof (ev as CampusEvent).id === "string"),
      );
    }
    if (rec.campusTerm && typeof rec.campusTerm === "object" && !Array.isArray(rec.campusTerm)) {
      const termRec = rec.campusTerm as Record<string, unknown>;
      patch.campusTerm = {
        ...(typeof termRec.termStartDate === "string"
          ? { termStartDate: termRec.termStartDate.trim() }
          : {}),
        ...(typeof termRec.schoolYear === "string"
          ? { schoolYear: termRec.schoolYear.trim() }
          : {}),
        ...(typeof termRec.semester === "string" ? { semester: termRec.semester.trim() } : {}),
      };
    }
    if (typeof rec.campusUpdatedAt === "string" && rec.campusUpdatedAt.trim()) {
      patch.campusUpdatedAt = rec.campusUpdatedAt.trim();
    }
    if (
      patch.campusEvents === undefined &&
      patch.campusTerm === undefined &&
      patch.campusUpdatedAt === undefined
    ) {
      return null;
    }
    return patch;
  } catch {
    return null;
  }
}

function mergeCampusEventPreservingLocalEdits(
  incoming: CampusEvent,
  existing: CampusEvent | undefined,
): CampusEvent {
  if (!existing) {
    return {
      ...incoming,
      campusItem: incoming.campusItem ?? true,
    };
  }

  const incomingSource =
    typeof incoming.reviewSource === "string" ? incoming.reviewSource.trim() : "";
  const existingReviewedSource =
    typeof existing.reviewedSource === "string" ? existing.reviewedSource.trim() : "";
  const keepReviewedSnapshot = Boolean(
    existing.reviewedAt &&
      (!incomingSource || (existingReviewedSource && existingReviewedSource === incomingSource)),
  );

  return {
    ...incoming,
    campusItem: true,
    completed: incoming.completed ?? existing.completed,
    completedAt:
      incoming.completed !== undefined ? (incoming.completedAt ?? null) : existing.completedAt,
    hidden: Boolean(existing.hidden || incoming.hidden),
    scheduledToday: incoming.scheduledToday ?? existing.scheduledToday,
    scheduledForDate: incoming.scheduledForDate ?? existing.scheduledForDate,
    parkedForMorningDate: incoming.parkedForMorningDate ?? existing.parkedForMorningDate,
    parkedFromCycleDate: incoming.parkedFromCycleDate ?? existing.parkedFromCycleDate,
    ...(keepReviewedSnapshot
      ? {
          title: existing.title || incoming.title,
          courseOrGroup: existing.courseOrGroup || incoming.courseOrGroup,
          location: existing.location ?? incoming.location,
          dueAt: existing.dueAt !== undefined ? existing.dueAt : incoming.dueAt,
          startsAt: existing.startsAt !== undefined ? existing.startsAt : incoming.startsAt,
          endsAt: existing.endsAt !== undefined ? existing.endsAt : incoming.endsAt,
          eventDate: existing.eventDate !== undefined ? existing.eventDate : incoming.eventDate,
          reviewRequired: false,
          reviewedSource: existing.reviewedSource,
          reviewedAt: existing.reviewedAt,
          reviewEdits: existing.reviewEdits,
        }
      : {
          reviewedSource: incoming.reviewedSource ?? existing.reviewedSource,
          reviewedAt: incoming.reviewedAt ?? existing.reviewedAt,
          reviewEdits: incoming.reviewEdits ?? existing.reviewEdits,
        }),
  };
}

function mergeCampusPatchIntoState(
  current: SleepAppState,
  patch: NativeCampusPatch,
): SleepAppState {
  let nextCampusEvents = current.campusEvents;
  if (Array.isArray(patch.campusEvents)) {
    const existingById = new Map<string, CampusEvent>();
    for (const ev of current.campusEvents ?? []) {
      if (ev && typeof ev.id === "string" && ev.id) {
        existingById.set(ev.id, ev);
      }
    }
    nextCampusEvents = patch.campusEvents.map((incoming) =>
      mergeCampusEventPreservingLocalEdits(incoming, existingById.get(incoming.id)),
    );
  }

  const nextCampusTerm =
    patch.campusTerm !== undefined
      ? { ...(current.campusTerm ?? {}), ...patch.campusTerm }
      : current.campusTerm;
  const nextCampusUpdatedAt = patch.campusUpdatedAt ?? current.campusUpdatedAt;

  return {
    ...current,
    ...(nextCampusEvents !== undefined ? { campusEvents: nextCampusEvents } : {}),
    ...(nextCampusTerm !== undefined ? { campusTerm: nextCampusTerm } : {}),
    ...(nextCampusUpdatedAt !== undefined ? { campusUpdatedAt: nextCampusUpdatedAt } : {}),
  };
}

function isPatchNewerThanState(
  patch: NativeCampusPatch,
  state: SleepAppState,
): boolean {
  if (patch.campusUpdatedAt) {
    if (!state.campusUpdatedAt) return true;
    const patchMs = Date.parse(patch.campusUpdatedAt);
    const stateMs = Date.parse(state.campusUpdatedAt);
    if (Number.isFinite(patchMs) && Number.isFinite(stateMs)) {
      return patchMs > stateMs;
    }
    return patch.campusUpdatedAt > state.campusUpdatedAt;
  }
  return (
    (Array.isArray(patch.campusEvents) &&
      patch.campusEvents.length > 0 &&
      (!state.campusEvents || state.campusEvents.length === 0)) ||
    Boolean(patch.campusTerm && !state.campusTerm)
  );
}

function hasNativeLoad(): boolean {
  return typeof window !== "undefined" && typeof window.WananNative?.loadState === "function";
}

function hasNativeSave(): boolean {
  return typeof window !== "undefined" && typeof window.WananNative?.saveState === "function";
}

function notifyNativeStateSaved(rawJson: string): void {
  if (typeof window === "undefined") return;
  try {
    window.WananNative?.onStateSaved?.(rawJson);
  } catch {
    // Ignore native bridge exceptions
  }
}

function writeLocalBackup(rawJson: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, rawJson);
  } catch {
    // Ignore quota or privacy-mode storage failures.
  }
}

function readLocalBackup(): { state: SleepAppState; rawJson: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    const parsed = parseStateJson(raw);
    if (parsed && typeof raw === "string") {
      return { state: parsed, rawJson: raw };
    }
  } catch {
    // Ignore storage read failures.
  }
  return null;
}

interface RawLoadResult {
  state: SleepAppState | null;
  rawJson: string;
  fromNative: boolean;
}

function readRawPersistedState(): RawLoadResult {
  if (hasNativeLoad()) {
    try {
      const nativeRaw = window.WananNative?.loadState?.();
      const nativeParsed = parseStateJson(nativeRaw);
      if (nativeParsed && typeof nativeRaw === "string") {
        return { state: nativeParsed, rawJson: nativeRaw, fromNative: true };
      }
      // Native file not created yet (or empty): check localStorage backup, keeping prevJson="" for CAS.
      const backup = readLocalBackup();
      if (backup) {
        return { state: backup.state, rawJson: "", fromNative: false };
      }
      return {
        state: null,
        rawJson: typeof nativeRaw === "string" ? nativeRaw : "",
        fromNative: true,
      };
    } catch {
      // Fall back to localStorage backup when native bridge throws.
    }
  }

  const backup = readLocalBackup();
  if (backup) {
    return { state: backup.state, rawJson: backup.rawJson, fromNative: false };
  }
  return { state: null, rawJson: "", fromNative: false };
}

function persistStateCas(userId: string, nextState: SleepAppState, prevJson: string): boolean {
  const nextJson = JSON.stringify(nextState);

  if (hasNativeSave()) {
    let saved = false;
    try {
      saved = Boolean(window.WananNative?.saveState?.(nextJson, prevJson));
    } catch {
      saved = false;
    }
    if (!saved) {
      return false;
    }
  }

  writeLocalBackup(nextJson);
  cachedState = nextState;
  cachedRawJson = nextJson;
  cachedUserId = userId;
  notifyNativeStateSaved(nextJson);
  return true;
}

export function invalidateBrowserStoreCache(): void {
  cachedState = null;
  cachedRawJson = null;
  cachedUserId = null;
}

function maybeHydrateInitialNativeCampusPatch(
  userId: string,
  state: SleepAppState,
  rawJson: string,
): { state: SleepAppState; rawJson: string } {
  if (didHydrateInitialCampusPatch) {
    return { state, rawJson };
  }
  didHydrateInitialCampusPatch = true;
  if (typeof window === "undefined" || typeof window.WananNative?.getCampusPatch !== "function") {
    return { state, rawJson };
  }
  let patchRaw = "";
  try {
    patchRaw = window.WananNative.getCampusPatch() || "";
  } catch {
    return { state, rawJson };
  }
  const patch = parseCampusPatchJson(patchRaw);
  if (!patch || !isPatchNewerThanState(patch, state)) {
    return { state, rawJson };
  }
  const merged = mergeCampusPatchIntoState(state, patch);
  if (persistStateCas(userId, merged, rawJson)) {
    return { state: merged, rawJson: cachedRawJson ?? JSON.stringify(merged) };
  }
  const mergedJson = JSON.stringify(merged);
  writeLocalBackup(mergedJson);
  cachedState = merged;
  cachedRawJson = mergedJson;
  cachedUserId = userId;
  notifyNativeStateSaved(mergedJson);
  return { state: merged, rawJson: mergedJson };
}

function loadAndRollState(userId: string, now: Date): { state: SleepAppState; rawJson: string } {
  if (cachedState && cachedRawJson !== null && cachedUserId === userId) {
    const rolled = rollStateToTodayIfNeeded(cachedState, now);
    if (rolled === cachedState) {
      return maybeHydrateInitialNativeCampusPatch(userId, cachedState, cachedRawJson);
    }
    if (persistStateCas(userId, rolled, cachedRawJson)) {
      return maybeHydrateInitialNativeCampusPatch(
        userId,
        rolled,
        cachedRawJson ?? JSON.stringify(rolled),
      );
    }
    invalidateBrowserStoreCache();
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const loaded = readRawPersistedState();
    if (loaded.state) {
      const rolled = rollStateToTodayIfNeeded(loaded.state, now);
      const needsWrite = rolled !== loaded.state || (hasNativeSave() && !loaded.fromNative);
      if (needsWrite) {
        if (persistStateCas(userId, rolled, loaded.rawJson)) {
          return maybeHydrateInitialNativeCampusPatch(
            userId,
            rolled,
            cachedRawJson ?? JSON.stringify(rolled),
          );
        }
        invalidateBrowserStoreCache();
        continue;
      }
      writeLocalBackup(loaded.rawJson);
      cachedState = rolled;
      cachedRawJson = loaded.rawJson;
      cachedUserId = userId;
      return maybeHydrateInitialNativeCampusPatch(userId, rolled, loaded.rawJson);
    }

    // First clean launch on Android starts at real Day 1 (no fake demo nights).
    const fresh = createFreshSleepAppState(userId, now);
    if (persistStateCas(userId, fresh, loaded.rawJson)) {
      return maybeHydrateInitialNativeCampusPatch(
        userId,
        fresh,
        cachedRawJson ?? JSON.stringify(fresh),
      );
    }
    invalidateBrowserStoreCache();
  }

  const fallback = readRawPersistedState();
  if (fallback.state) {
    const rolled = rollStateToTodayIfNeeded(fallback.state, now);
    cachedState = rolled;
    cachedRawJson = fallback.rawJson;
    cachedUserId = userId;
    return maybeHydrateInitialNativeCampusPatch(userId, rolled, fallback.rawJson);
  }
  const clean = createFreshSleepAppState(userId, now);
  const cleanJson = JSON.stringify(clean);
  writeLocalBackup(cleanJson);
  cachedState = clean;
  cachedRawJson = cleanJson;
  cachedUserId = userId;
  notifyNativeStateSaved(cleanJson);
  return maybeHydrateInitialNativeCampusPatch(userId, clean, cleanJson);
}

/**
 * Merge native Android campus sync patch into persisted SleepAppState without touching
 * user's tonightPlan/profile/ddlItems/calendarDays/bandit state, persist it, and notify UI.
 */
export function mergeNativeCampusPatch(patchJson: string): void {
  const patch = parseCampusPatchJson(patchJson);
  if (!patch) return;
  const userId = cachedUserId || getOrCreateDeviceVisitorId();
  const now = new Date();

  let persisted = false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { state: current, rawJson: prevJson } = loadAndRollState(userId, now);
    const merged = mergeCampusPatchIntoState(current, patch);
    if (persistStateCas(userId, merged, prevJson)) {
      persisted = true;
      break;
    }
    invalidateBrowserStoreCache();
  }

  if (!persisted) {
    const loaded = readRawPersistedState();
    const base = loaded.state ?? createFreshSleepAppState(userId, now);
    const merged = mergeCampusPatchIntoState(base, patch);
    const mergedJson = JSON.stringify(merged);
    writeLocalBackup(mergedJson);
    cachedState = merged;
    cachedRawJson = mergedJson;
    cachedUserId = userId;
    notifyNativeStateSaved(mergedJson);
  }

  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(new CustomEvent("wanan:native-state-updated"));
    } catch {
      // Ignore event dispatch failures
    }
  }
}

export function installNativeCampusBridge(): void {
  if (typeof window === "undefined") return;
  window.__wananMergeNativeCampus = (patchJson: string) => {
    mergeNativeCampusPatch(patchJson);
  };
}

if (typeof window !== "undefined") {
  installNativeCampusBridge();
}

export async function getSleepAppState(userId: string, now = new Date()): Promise<SleepAppState> {
  return loadAndRollState(userId, now).state;
}

export async function updateSleepAppState(
  userId: string,
  updater: (current: SleepAppState) => SleepAppState,
  now = new Date(),
): Promise<SleepAppState> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { state: current, rawJson: prevJson } = loadAndRollState(userId, now);
    const next = updater(current);
    const stamped: SleepAppState = {
      ...next,
      updatedAt: now.toISOString(),
    };
    if (persistStateCas(userId, stamped, prevJson)) {
      return stamped;
    }
    // CAS conflict: background Nutstore cloud sync or Xiaomi sleep sync modified native store.
    invalidateBrowserStoreCache();
  }

  invalidateBrowserStoreCache();
  throw new Error("后台同步刚刚更新了数据，请再点一次保存");
}

export async function resetSleepAppState(userId: string, now = new Date()): Promise<SleepAppState> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { rawJson: prevJson } = loadAndRollState(userId, now);
    const demo = createInitialSleepAppState(userId, now);
    if (persistStateCas(userId, demo, prevJson)) {
      return demo;
    }
    invalidateBrowserStoreCache();
  }

  invalidateBrowserStoreCache();
  throw new Error("后台同步刚刚更新了数据，请再试一次恢复示例");
}

export async function startFreshSleepAppState(
  userId: string,
  now = new Date(),
): Promise<SleepAppState> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { state: current, rawJson: prevJson } = loadAndRollState(userId, now);
    const fresh = createFreshSleepAppState(userId, now, current);
    if (persistStateCas(userId, fresh, prevJson)) {
      return fresh;
    }
    invalidateBrowserStoreCache();
  }

  invalidateBrowserStoreCache();
  throw new Error("后台同步刚刚更新了数据，请再试一次清空示例");
}
