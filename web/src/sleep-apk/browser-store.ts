import { createFreshSleepAppState, createInitialSleepAppState } from "@/lib/sleep-app/seed";
import {
  rollStateToTodayIfNeeded,
  sanitizeLoadedSleepAppState,
} from "@/lib/sleep-app/state-rollover";
import type { SleepAppState } from "@/lib/sleep-app/types";

export { rollStateToTodayIfNeeded, sanitizeLoadedSleepAppState };

const LOCAL_STORAGE_KEY = "wanan_cn_state_v1";

let cachedState: SleepAppState | null = null;
let cachedRawJson: string | null = null;
let cachedUserId: string | null = null;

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

function hasNativeLoad(): boolean {
  return typeof window !== "undefined" && typeof window.WananNative?.loadState === "function";
}

function hasNativeSave(): boolean {
  return typeof window !== "undefined" && typeof window.WananNative?.saveState === "function";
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
  return true;
}

export function invalidateBrowserStoreCache(): void {
  cachedState = null;
  cachedRawJson = null;
  cachedUserId = null;
}

function loadAndRollState(userId: string, now: Date): { state: SleepAppState; rawJson: string } {
  if (cachedState && cachedRawJson !== null && cachedUserId === userId) {
    const rolled = rollStateToTodayIfNeeded(cachedState, now);
    if (rolled === cachedState) {
      return { state: cachedState, rawJson: cachedRawJson };
    }
    if (persistStateCas(userId, rolled, cachedRawJson)) {
      return { state: rolled, rawJson: cachedRawJson };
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
          return { state: rolled, rawJson: cachedRawJson ?? JSON.stringify(rolled) };
        }
        invalidateBrowserStoreCache();
        continue;
      }
      writeLocalBackup(loaded.rawJson);
      cachedState = rolled;
      cachedRawJson = loaded.rawJson;
      cachedUserId = userId;
      return { state: rolled, rawJson: loaded.rawJson };
    }

    // First clean launch on Android starts at real Day 1 (no fake demo nights).
    const fresh = createFreshSleepAppState(userId, now);
    if (persistStateCas(userId, fresh, loaded.rawJson)) {
      return { state: fresh, rawJson: cachedRawJson ?? JSON.stringify(fresh) };
    }
    invalidateBrowserStoreCache();
  }

  const fallback = readRawPersistedState();
  if (fallback.state) {
    const rolled = rollStateToTodayIfNeeded(fallback.state, now);
    cachedState = rolled;
    cachedRawJson = fallback.rawJson;
    cachedUserId = userId;
    return { state: rolled, rawJson: fallback.rawJson };
  }
  const clean = createFreshSleepAppState(userId, now);
  const cleanJson = JSON.stringify(clean);
  writeLocalBackup(cleanJson);
  cachedState = clean;
  cachedRawJson = cleanJson;
  cachedUserId = userId;
  return { state: clean, rawJson: cleanJson };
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
