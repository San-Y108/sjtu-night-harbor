import { createHash } from "node:crypto";

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const PRESENCE_ZSET_KEY = "nightharbor:presence:v1";

declare global {
  var __nightHarborPresenceMap: Map<string, number> | undefined;
}

function getMemoryPresenceMap(): Map<string, number> {
  if (!globalThis.__nightHarborPresenceMap) {
    globalThis.__nightHarborPresenceMap = new Map<string, number>();
  }
  return globalThis.__nightHarborPresenceMap;
}

function hashAnonymousVisitor(userId: string, now: Date): string {
  // Daily rotating salt ensures anonymous hashes cannot be correlated across days
  const dayKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const secretSalt = process.env.SLEEP_SHORTCUT_TOKEN || "night-harbor-salt";
  return createHash("sha256")
    .update(`${dayKey}:${secretSalt}:${userId}`)
    .digest("hex")
    .slice(0, 16);
}

function resolveKvConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) return { url: url.replace(/\/$/, ""), token };
  return null;
}

async function runKvPipeline(
  kv: { url: string; token: string },
  commands: unknown[][],
): Promise<Array<{ result?: unknown }>> {
  const res = await fetch(`${kv.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${kv.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) {
    throw new Error(`KV presence error (${res.status})`);
  }
  return (await res.json()) as Array<{ result?: unknown }>;
}

function pruneMemoryMap(map: Map<string, number>, cutoffMs: number): number {
  for (const [key, ts] of map.entries()) {
    if (ts < cutoffMs) {
      map.delete(key);
    }
  }
  return map.size;
}

/**
 * Record an anonymous rolling 2-hour presence heartbeat (no PII/usernames stored)
 * and return the current distinct active peer count.
 */
export async function recordVisitorHeartbeat(
  userId: string,
  now = new Date(),
): Promise<number> {
  const nowMs = now.getTime();
  const cutoffMs = nowMs - TWO_HOURS_MS;
  const anonHash = hashAnonymousVisitor(userId, now);

  const map = getMemoryPresenceMap();
  map.set(anonHash, nowMs);
  const localCount = pruneMemoryMap(map, cutoffMs);

  const kv = resolveKvConfig();
  if (kv) {
    try {
      const results = await runKvPipeline(kv, [
        ["ZADD", PRESENCE_ZSET_KEY, nowMs, anonHash],
        ["ZREMRANGEBYSCORE", PRESENCE_ZSET_KEY, "-inf", cutoffMs],
        ["ZCARD", PRESENCE_ZSET_KEY],
        ["EXPIRE", PRESENCE_ZSET_KEY, 7200],
      ]);
      const kvCount = Number(results[2]?.result);
      if (Number.isFinite(kvCount)) return kvCount;
    } catch {
      // Fall back gracefully to in-memory count if KV fails
    }
  }

  return localCount;
}

/**
 * Read current distinct anonymous peer count over the rolling 2-hour window.
 */
export async function getAmbientPeersCount(now = new Date()): Promise<number> {
  const nowMs = now.getTime();
  const cutoffMs = nowMs - TWO_HOURS_MS;
  const map = getMemoryPresenceMap();
  const localCount = pruneMemoryMap(map, cutoffMs);

  const kv = resolveKvConfig();
  if (kv) {
    try {
      const results = await runKvPipeline(kv, [
        ["ZREMRANGEBYSCORE", PRESENCE_ZSET_KEY, "-inf", cutoffMs],
        ["ZCARD", PRESENCE_ZSET_KEY],
      ]);
      const kvCount = Number(results[1]?.result);
      if (Number.isFinite(kvCount)) return kvCount;
    } catch {
      // Fall back gracefully
    }
  }

  return localCount;
}
