import { randomUUID } from "node:crypto";
import type {
  AppleHealthRawSample,
  AppleShortcutIngestPayload,
  NormalizedSleepSession,
  SleepStagesBreakdown,
  WearableTier,
} from "./types";

type CanonicalStage = "deep" | "rem" | "core" | "unspecified" | "awake" | "inBed";

const STAGE_PRIORITY: Record<Exclude<CanonicalStage, "inBed">, number> = {
  deep: 5,
  rem: 4,
  core: 3,
  unspecified: 2,
  awake: 1,
};

const MAX_CLUSTER_GAP_MS = 45 * 60 * 1000;
const MIN_MAIN_SLEEP_MS = 180 * 60 * 1000;

export function normalizeStageName(rawValue: string): CanonicalStage {
  const cleaned = rawValue.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (cleaned.includes("deep") || cleaned === "4") return "deep";
  if (cleaned.includes("rem") || cleaned === "5") return "rem";
  if (cleaned.includes("core") || cleaned.includes("light") || cleaned === "3") return "core";
  if (cleaned.includes("awake") || cleaned === "2") return "awake";
  if (cleaned.includes("inbed") || cleaned === "0") return "inBed";
  return "unspecified";
}

interface ParsedInterval {
  startMs: number;
  endMs: number;
  stage: CanonicalStage;
  sourceName: string;
}

interface NonOverlappingSpan {
  startMs: number;
  endMs: number;
  stage: Exclude<CanonicalStage, "inBed">;
}

function toShanghaiDateStr(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ms));
}

function mergeUnionDurationMs(intervals: Array<{ startMs: number; endMs: number }>): number {
  if (intervals.length === 0) return 0;
  const sorted = [...intervals].sort((a, b) => a.startMs - b.startMs);
  let total = 0;
  let curStart = sorted[0].startMs;
  let curEnd = sorted[0].endMs;
  for (let i = 1; i < sorted.length; i++) {
    const iv = sorted[i];
    if (iv.startMs <= curEnd) {
      curEnd = Math.max(curEnd, iv.endMs);
    } else {
      total += curEnd - curStart;
      curStart = iv.startMs;
      curEnd = iv.endMs;
    }
  }
  total += curEnd - curStart;
  return total;
}

/**
 * Sweep-line deduplication for overlapping Apple Health sleep stage intervals.
 * Resolves overlaps by choosing the highest-specificity stage (deep > rem > core > unspecified > awake)
 * so overlapping Apple Watch + 3rd-party/iPhone samples never double-count sleep minutes.
 */
function deduplicateSleepIntervals(
  intervals: Array<ParsedInterval & { stage: Exclude<CanonicalStage, "inBed"> }>,
): NonOverlappingSpan[] {
  if (intervals.length === 0) return [];
  const points = new Set<number>();
  for (const iv of intervals) {
    points.add(iv.startMs);
    points.add(iv.endMs);
  }
  const boundaries = Array.from(points).sort((a, b) => a - b);
  const result: NonOverlappingSpan[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const segStart = boundaries[i];
    const segEnd = boundaries[i + 1];
    if (segEnd <= segStart) continue;

    let bestStage: Exclude<CanonicalStage, "inBed"> | null = null;
    let bestPriority = -1;
    for (const iv of intervals) {
      if (iv.startMs <= segStart && iv.endMs >= segEnd) {
        const p = STAGE_PRIORITY[iv.stage];
        if (p > bestPriority) {
          bestPriority = p;
          bestStage = iv.stage;
        }
      }
    }

    if (bestStage) {
      const prev = result[result.length - 1];
      if (prev && prev.stage === bestStage && prev.endMs === segStart) {
        prev.endMs = segEnd;
      } else {
        result.push({ startMs: segStart, endMs: segEnd, stage: bestStage });
      }
    }
  }

  return result;
}

/**
 * Group non-overlapping intervals into sleep episodes (gap <= 45 min stays in same episode).
 */
function clusterEpisodes(spans: Array<{ startMs: number; endMs: number }>): Array<{
  startMs: number;
  endMs: number;
  durationMs: number;
}> {
  if (spans.length === 0) return [];
  const sorted = [...spans].sort((a, b) => a.startMs - b.startMs);
  const episodes: Array<{ startMs: number; endMs: number; durationMs: number }> = [];

  let curStart = sorted[0].startMs;
  let curEnd = sorted[0].endMs;

  for (let i = 1; i < sorted.length; i++) {
    const s = sorted[i];
    if (s.startMs - curEnd <= MAX_CLUSTER_GAP_MS) {
      curEnd = Math.max(curEnd, s.endMs);
    } else {
      episodes.push({ startMs: curStart, endMs: curEnd, durationMs: curEnd - curStart });
      curStart = s.startMs;
      curEnd = s.endMs;
    }
  }
  episodes.push({ startMs: curStart, endMs: curEnd, durationMs: curEnd - curStart });
  return episodes;
}

function parseRawSamples(samples: AppleHealthRawSample[], fallbackSource: string): ParsedInterval[] {
  const parsed: ParsedInterval[] = [];
  for (const s of samples) {
    const startMs = Date.parse(s.startDate);
    const endMs = Date.parse(s.endDate);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) continue;
    parsed.push({
      startMs,
      endMs,
      stage: normalizeStageName(s.value),
      sourceName: (s.sourceName || fallbackSource || "Apple Health").trim(),
    });
  }
  return parsed;
}

function extractHrvSdnn(payload: AppleShortcutIngestPayload): number | null {
  if (typeof payload.hrvSdnnMs === "number" && Number.isFinite(payload.hrvSdnnMs)) {
    return Math.round(payload.hrvSdnnMs * 10) / 10;
  }
  if (Array.isArray(payload.hrvSamples) && payload.hrvSamples.length > 0) {
    const vals = payload.hrvSamples
      .map((x) => x.value)
      .filter((v) => typeof v === "number" && Number.isFinite(v) && v > 0);
    if (vals.length > 0) {
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      return Math.round(avg * 10) / 10;
    }
  }
  return null;
}

function extractRestingHr(payload: AppleShortcutIngestPayload): number | null {
  if (
    typeof payload.restingHeartRateBpm === "number" &&
    Number.isFinite(payload.restingHeartRateBpm)
  ) {
    return Math.round(payload.restingHeartRateBpm * 10) / 10;
  }
  if (Array.isArray(payload.heartRateSamples) && payload.heartRateSamples.length > 0) {
    const vals = payload.heartRateSamples
      .map((x) => x.value)
      .filter((v) => typeof v === "number" && Number.isFinite(v) && v > 25 && v < 220);
    if (vals.length > 0) {
      const minVal = Math.min(...vals);
      return Math.round(minVal * 10) / 10;
    }
  }
  return null;
}

/**
 * Normalize an Apple Shortcuts HealthKit webhook payload into a deduplicated nocturnal sleep session.
 * Handles both Tier A (Apple Watch Core/Deep/REM/Awake + HRV SDNN) and
 * Tier B (Huawei/Xiaomi/Garmin synced via Apple Health with duration-only Unspecified/InBed blocks).
 */
export function normalizeAppleShortcutPayload(
  payload: AppleShortcutIngestPayload,
  now = new Date(),
): NormalizedSleepSession {
  const rawSamples = Array.isArray(payload.sleepSamples) ? payload.sleepSamples : [];
  if (rawSamples.length === 0) {
    throw new Error("sleepSamples 不能为空：请检查快捷指令是否已授权读取健康中的「睡眠」样本");
  }

  const parsed = parseRawSamples(rawSamples, payload.sourceDeviceHint || "Apple Health");
  if (parsed.length === 0) {
    throw new Error("sleepSamples 中没有有效的起止时间区间");
  }

  const inBedIntervals = parsed.filter((x) => x.stage === "inBed");
  const stageIntervals = parsed.filter(
    (x): x is ParsedInterval & { stage: Exclude<CanonicalStage, "inBed"> } => x.stage !== "inBed",
  );

  const dedupedStages = deduplicateSleepIntervals(stageIntervals);
  const asleepSpans = dedupedStages.filter((s) => s.stage !== "awake");

  // Cluster into episodes (or fall back to InBed intervals if vendor only wrote InBed)
  const clusterSource = asleepSpans.length > 0 ? asleepSpans : inBedIntervals;
  const episodes = clusterEpisodes(clusterSource);

  // Pick primary nocturnal sleep episode: longest episode >= 3h, else overall longest episode
  const longEpisodes = episodes.filter((e) => e.durationMs >= MIN_MAIN_SLEEP_MS);
  const primary = (longEpisodes.length > 0 ? longEpisodes : episodes).reduce((best, cur) =>
    cur.durationMs > best.durationMs ? cur : best,
  );
  const napsCount = Math.max(0, episodes.length - 1);

  // Filter stage spans belonging to the primary nocturnal window (with 45m padding for awake)
  const windowStart = primary.startMs - MAX_CLUSTER_GAP_MS;
  const windowEnd = primary.endMs + MAX_CLUSTER_GAP_MS;
  const primarySpans = dedupedStages.filter(
    (s) => s.endMs >= windowStart && s.startMs <= windowEnd,
  );

  const sumStageMin = (stage: Exclude<CanonicalStage, "inBed">): number => {
    const ms = primarySpans
      .filter((s) => s.stage === stage)
      .reduce((acc, s) => acc + (s.endMs - s.startMs), 0);
    return Math.round(ms / 60000);
  };

  const hasGranularStages = primarySpans.some(
    (s) => s.stage === "core" || s.stage === "deep" || s.stage === "rem",
  );

  const coreMin = hasGranularStages ? sumStageMin("core") : null;
  const deepMin = hasGranularStages ? sumStageMin("deep") : null;
  const remMin = hasGranularStages ? sumStageMin("rem") : null;
  const awakeMin = primarySpans.some((s) => s.stage === "awake") ? sumStageMin("awake") : null;
  const unspecifiedMin =
    sumStageMin("unspecified") > 0 || !hasGranularStages ? sumStageMin("unspecified") : null;

  // Determine in-bed envelope
  const matchingInBed = inBedIntervals.filter(
    (b) => b.endMs >= primary.startMs && b.startMs <= primary.endMs,
  );
  const bedtimeStartMs =
    matchingInBed.length > 0
      ? Math.min(primary.startMs, ...matchingInBed.map((b) => b.startMs))
      : primary.startMs;
  const wakeTimeMs =
    matchingInBed.length > 0
      ? Math.max(primary.endMs, ...matchingInBed.map((b) => b.endMs))
      : primary.endMs;

  const inBedUnionMs =
    matchingInBed.length > 0
      ? mergeUnionDurationMs(matchingInBed)
      : wakeTimeMs - bedtimeStartMs;
  const timeInBedMin = Math.max(1, Math.round(inBedUnionMs / 60000));

  const asleepFromStagesMin =
    (coreMin ?? 0) + (deepMin ?? 0) + (remMin ?? 0) + (unspecifiedMin ?? 0);
  const totalSleepMin =
    asleepSpans.length > 0 ? asleepFromStagesMin : Math.round((primary.endMs - primary.startMs) / 60000);

  const sleepEfficiencyPct =
    timeInBedMin > 0 ? Math.min(100, Math.round((totalSleepMin / timeInBedMin) * 1000) / 10) : null;

  const hrvSdnnMs = extractHrvSdnn(payload);
  const restingHrBpm = extractRestingHr(payload);

  const sources = Array.from(new Set(parsed.map((p) => p.sourceName)));
  const sourceName = payload.sourceDeviceHint || sources.join(" + ") || "Apple Health";

  const isTierA = hasGranularStages || (hrvSdnnMs !== null && /apple\s*watch/i.test(sourceName));
  const tier: WearableTier = isTierA ? "tier_a_apple_watch" : "tier_b_apple_health_sync";

  const stages: SleepStagesBreakdown = {
    coreMin,
    deepMin,
    remMin,
    awakeMin,
    unspecifiedMin,
  };

  const sleepDate = payload.date || toShanghaiDateStr(wakeTimeMs);

  return {
    id: `slp_${randomUUID().slice(0, 10)}`,
    sleepDate,
    tier,
    sourceName,
    bedtimeStart: new Date(bedtimeStartMs).toISOString(),
    wakeTime: new Date(wakeTimeMs).toISOString(),
    timeInBedMin,
    totalSleepMin,
    sleepEfficiencyPct,
    stages,
    hrvSdnnMs,
    restingHrBpm,
    napsCount,
    rawSampleCount: parsed.length,
    ingestedAt: now.toISOString(),
  };
}
