import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import { DEFAULT_USER_ID, isVercelRuntime } from "@/lib/visitor";
import { createFreshSleepAppState, createInitialSleepAppState } from "./seed";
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

function resolveKvConfig(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ""
  ).trim();
  if (url && token) {
    return { url: url.replace(/\/+$/, ""), token };
  }
  return null;
}

function resolveKvKey(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `sleep_app:v1:${safeId}`;
}

async function readFromKv(userId: string): Promise<SleepAppState | null> {
  const kv = resolveKvConfig();
  if (!kv) return null;
  try {
    const res = await fetch(`${kv.url}/get/${encodeURIComponent(resolveKvKey(userId))}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${kv.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: unknown };
    if (typeof data.result !== "string" || !data.result) return null;
    const parsed = JSON.parse(data.result) as SleepAppState;
    if (!parsed || typeof parsed !== "object" || !parsed.profile) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeToKv(userId: string, state: SleepAppState): Promise<boolean> {
  const kv = resolveKvConfig();
  if (!kv) return false;
  try {
    const res = await fetch(`${kv.url}/set/${encodeURIComponent(resolveKvKey(userId))}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${kv.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(state),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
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

function writePersistedStateLocal(userId: string, state: SleepAppState): void {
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

async function persistState(userId: string, state: SleepAppState): Promise<void> {
  writePersistedStateLocal(userId, state);
  await writeToKv(userId, state);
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
      snoozedUntil: null,
      updatedAt: now.toISOString(),
    },
    updatedAt: now.toISOString(),
  };
}

export async function getSleepAppState(userId: string, now = new Date()): Promise<SleepAppState> {
  const kvLoaded = await readFromKv(userId);
  const existing = kvLoaded ?? readPersistedState(userId);
  if (existing) {
    const rolled = rollStateToTodayIfNeeded(existing, now);
    if (rolled !== existing || kvLoaded) {
      writePersistedStateLocal(userId, rolled);
    }
    if (rolled !== existing) {
      await writeToKv(userId, rolled);
    }
    return rolled;
  }
  const fresh = createInitialSleepAppState(userId, now);
  await persistState(userId, fresh);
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
  await persistState(userId, next);
  return next;
}

export async function resetSleepAppState(userId: string, now = new Date()): Promise<SleepAppState> {
  const fresh = createInitialSleepAppState(userId, now);
  await persistState(userId, fresh);
  return fresh;
}

export async function startFreshSleepAppState(
  userId: string,
  now = new Date(),
): Promise<SleepAppState> {
  const current = await getSleepAppState(userId, now);
  const fresh = createFreshSleepAppState(userId, now, current);
  await persistState(userId, fresh);
  return fresh;
}
