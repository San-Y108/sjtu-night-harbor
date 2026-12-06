import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import { DEFAULT_USER_ID, isVercelRuntime } from "@/lib/visitor";
import { createInitialSleepAppState } from "./seed";
import type { SleepAppState } from "./types";

const globalForSleepApp = globalThis as unknown as {
  __sleepAppStores?: Map<string, SleepAppState>;
};

function getMemoryMap(): Map<string, SleepAppState> {
  if (!globalForSleepApp.__sleepAppStores) {
    globalForSleepApp.__sleepAppStores = new Map();
  }
  return globalForSleepApp.__sleepAppStores;
}

function resolveStoreFilePath(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = safeId === DEFAULT_USER_ID ? "sleep-app.json" : `sleep-app-${safeId}.json`;
  return path.join(process.cwd(), "data", filename);
}

function readPersistedState(userId: string): SleepAppState | null {
  if (isVercelRuntime()) {
    return getMemoryMap().get(userId) ?? null;
  }
  const filePath = resolveStoreFilePath(userId);
  if (!existsSync(filePath)) return null;
  try {
    const raw = readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as SleepAppState;
    if (!parsed || typeof parsed !== "object" || !parsed.profile) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePersistedState(userId: string, state: SleepAppState): void {
  getMemoryMap().set(userId, state);
  if (isVercelRuntime()) {
    return;
  }
  const filePath = resolveStoreFilePath(userId);
  mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
  try {
    writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf-8");
    renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      if (existsSync(tmpPath)) unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup failure
    }
    throw err;
  }
}

export function rollStateToTodayIfNeeded(state: SleepAppState, now = new Date()): SleepAppState {
  const todayStr = getShanghaiDateStr(now);
  if (state.tonightPlan.date === todayStr) {
    return state;
  }
  return {
    ...state,
    tonightPlan: {
      ...state.tonightPlan,
      date: todayStr,
      completed: false,
      completedAt: null,
      updatedAt: now.toISOString(),
    },
    updatedAt: now.toISOString(),
  };
}

export async function getSleepAppState(userId: string, now = new Date()): Promise<SleepAppState> {
  const existing = readPersistedState(userId);
  if (existing) {
    const rolled = rollStateToTodayIfNeeded(existing, now);
    if (rolled !== existing) {
      writePersistedState(userId, rolled);
    }
    return rolled;
  }
  const fresh = createInitialSleepAppState(userId, now);
  writePersistedState(userId, fresh);
  return fresh;
}

export async function updateSleepAppState(
  userId: string,
  updater: (current: SleepAppState) => SleepAppState,
  now = new Date(),
): Promise<SleepAppState> {
  const current = await getSleepAppState(userId, now);
  const next = updater(current);
  next.updatedAt = now.toISOString();
  writePersistedState(userId, next);
  return next;
}

export async function resetSleepAppState(userId: string, now = new Date()): Promise<SleepAppState> {
  const fresh = createInitialSleepAppState(userId, now);
  writePersistedState(userId, fresh);
  return fresh;
}
