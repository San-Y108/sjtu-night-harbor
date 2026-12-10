import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSleepAppState } from "@/lib/sleep-app/store";
import type {
  AnonymousResearchExportBundle,
  BanditDecisionFeaturesSnapshot,
  BetaArmPosterior,
  ExperienceBlockerId,
  MorningEnergyLevel,
} from "@/lib/sleep-app/types";
import { parseOptionalIsoDate } from "@/lib/sleep-app/validation";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export const dynamic = "force-dynamic";

const ALLOWED_REASON_IDS = new Set([
  "ddl_rush",
  "busy_phone",
  "low_mood",
  "depleted_revenge",
]);

const ALLOWED_BLOCKERS = new Set<ExperienceBlockerId>([
  "ddl_sudden",
  "phone_hook",
  "dorm_or_mood",
  "revenge_play",
]);

const ALLOWED_ENERGIES = new Set<MorningEnergyLevel>(["fresh", "okay", "groggy"]);

const ALLOWED_POSTERIOR_KEY_RE =
  /^(autonomy_window|ddl_rumination|scroll_paralysis):(guilt_free_20m|park_one_ddl|breath_447|morning_capsule)$/;

function sanitizeNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function sanitizeNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function sanitizeFeaturesSnapshot(
  raw: BanditDecisionFeaturesSnapshot | undefined,
): BanditDecisionFeaturesSnapshot {
  const base: BanditDecisionFeaturesSnapshot = {
    openNightMin: sanitizeNumber(raw?.openNightMin, 0),
    medianBed7dMin: sanitizeNullableNumber(raw?.medianBed7dMin),
    iqrBed7dMin: sanitizeNullableNumber(raw?.iqrBed7dMin),
    ddlDue12hCnt: Math.max(0, Math.floor(sanitizeNumber(raw?.ddlDue12hCnt, 0))),
    ddlDue48hCnt: Math.max(0, Math.floor(sanitizeNumber(raw?.ddlDue48hCnt, 0))),
    usedLeisure20m: Boolean(raw?.usedLeisure20m),
    snoozeCount: Math.max(0, Math.floor(sanitizeNumber(raw?.snoozeCount, 0))),
    lateStreakDays: Math.max(0, Math.floor(sanitizeNumber(raw?.lateStreakDays, 0))),
    consecutiveIgnoredDays: Math.max(0, Math.floor(sanitizeNumber(raw?.consecutiveIgnoredDays, 0))),
    hasPersonalProof: Boolean(raw?.hasPersonalProof),
  };
  if (typeof raw?.ddlUrgencyScore === "number" && Number.isFinite(raw.ddlUrgencyScore)) {
    base.ddlUrgencyScore = raw.ddlUrgencyScore;
  }
  if (typeof raw?.daysSinceLastOpen === "number" && Number.isFinite(raw.daysSinceLastOpen)) {
    base.daysSinceLastOpen = Math.max(0, Math.floor(raw.daysSinceLastOpen));
  }
  if (typeof raw?.isWeekendNight === "boolean") {
    base.isWeekendNight = raw.isWeekendNight;
  }
  if (typeof raw?.hasEarlyClassTomorrow === "boolean") {
    base.hasEarlyClassTomorrow = raw.hasEarlyClassTomorrow;
  }
  if (
    typeof raw?.verifiedExamDue7dCnt === "number" &&
    Number.isFinite(raw.verifiedExamDue7dCnt)
  ) {
    base.verifiedExamDue7dCnt = Math.max(0, Math.floor(raw.verifiedExamDue7dCnt));
  }
  if (typeof raw?.capsuleSavedTonight === "boolean") {
    base.capsuleSavedTonight = raw.capsuleSavedTonight;
  }
  return base;
}

function buildSaltedUserHash(userId: string): string {
  const salt =
    (process.env.SLEEP_RESEARCH_EXPORT_SALT || "").trim() ||
    "wanan-xiaoji-stage2-anon-salt-v1";
  const digest = createHash("sha256")
    .update(`${salt}:${userId}`)
    .digest("hex")
    .slice(0, 12);
  return `anon_${digest}`;
}

/**
 * GET /api/sleep-app/research-export
 * Strict allowlist anonymized export (schema: wanan-stage2-anon-v1).
 * Strips displayName, barkUrl, ntfyTopic, DDL titles/urls, action labels, and all free text.
 */
export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const effectiveNow =
    parseOptionalIsoDate(request.nextUrl.searchParams.get("now")) ?? new Date();
  const state = await getSleepAppState(visitor.userId, effectiveNow);
  const userHash = buildSaltedUserHash(visitor.userId);

  const sortedDays = [...(state.calendarDays ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  const sleepTrajectories: AnonymousResearchExportBundle["sleepTrajectories"] = sortedDays.map(
    (day, idx) => ({
      cycleDate: /^\d{4}-\d{2}-\d{2}$/.test(day.date) ? day.date : "",
      dayIndex: idx + 1,
      bedtime: /^([01]\d|2[0-3]):[0-5]\d$/.test(day.bedtime) ? day.bedtime : "",
      wakeTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(day.wakeTime) ? day.wakeTime : "",
      isEarlySleep: Boolean(day.isEarlySleep),
      isGentleShiftWin: Boolean(day.isGentleShiftWin),
      actionCompleted: Boolean(day.actionCompleted),
      reasonId: ALLOWED_REASON_IDS.has(day.reasonId) ? day.reasonId : "custom_reason",
      experienceBlocker:
        day.experienceBlocker && ALLOWED_BLOCKERS.has(day.experienceBlocker)
          ? day.experienceBlocker
          : null,
      morningEnergy:
        day.morningEnergy && ALLOWED_ENERGIES.has(day.morningEnergy)
          ? day.morningEnergy
          : null,
    }),
  );

  const banditTrajectories: AnonymousResearchExportBundle["banditTrajectories"] = (
    state.decisionLogs ?? []
  ).map((log) => ({
    cycleDate: /^\d{4}-\d{2}-\d{2}$/.test(log.cycleDate) ? log.cycleDate : "",
    phase: log.phase,
    contextBucket: log.contextBucket,
    chosenArm: log.chosenArm,
    propensity: Math.max(0.0001, Math.min(1, sanitizeNumber(log.propensity, 1))),
    windowShift: log.windowShift,
    silenceMode: log.silenceMode,
    features: sanitizeFeaturesSnapshot(log.features),
    rewardSettled: Boolean(log.rewardSettled),
    rewardValue:
      typeof log.rewardValue === "number" && Number.isFinite(log.rewardValue)
        ? log.rewardValue
        : null,
  }));

  const banditPosteriors: Record<string, BetaArmPosterior> = {};
  if (state.banditPosteriors && typeof state.banditPosteriors === "object") {
    for (const [key, val] of Object.entries(state.banditPosteriors)) {
      if (!ALLOWED_POSTERIOR_KEY_RE.test(key) || !val || typeof val !== "object") {
        continue;
      }
      const updatedMs = typeof val.updatedAt === "string" ? Date.parse(val.updatedAt) : Number.NaN;
      banditPosteriors[key] = {
        obsSuccess: Math.max(0, sanitizeNumber(val.obsSuccess, 0)),
        obsFail: Math.max(0, sanitizeNumber(val.obsFail, 0)),
        pulls: Math.max(0, Math.floor(sanitizeNumber(val.pulls, 0))),
        updatedAt: Number.isFinite(updatedMs)
          ? new Date(updatedMs).toISOString()
          : effectiveNow.toISOString(),
      };
    }
  }

  const payload: AnonymousResearchExportBundle = {
    ok: true,
    schemaVersion: "wanan-stage2-anon-v1",
    userHash,
    exportedAt: effectiveNow.toISOString(),
    privacyGuarantee:
      "已严格剥离昵称、推送地址（Bark/ntfy）、待办标题与链接及所有自定义自由文本，仅保留匿名哈希与结构化节律指标。",
    summary: {
      totalRecordedNights: sleepTrajectories.length,
      ratedMorningNights: sleepTrajectories.filter((d) => d.morningEnergy !== null).length,
      decisionLogCount: banditTrajectories.length,
      settledBanditCount: banditTrajectories.filter((d) => d.rewardSettled).length,
    },
    sleepTrajectories,
    banditTrajectories,
    banditPosteriors,
  };

  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
  };
  if (request.nextUrl.searchParams.get("download") === "1") {
    headers["Content-Disposition"] = `attachment; filename="wanan-stage2-anon-${userHash}.json"`;
  }

  const response = NextResponse.json(payload, { headers });
  return attachVisitorCookie(response, visitor);
}
