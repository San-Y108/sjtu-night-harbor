import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { VALID_LIFESTYLE_TAGS } from "@/lib/experiments";
import { resolveRequestLocale } from "@/lib/i18n";
import { getAmbientPeersCount, recordVisitorHeartbeat } from "@/lib/presence";
import {
  computeInsightsAnalytics,
  getTodayCaffeineLogs,
  resolveShutdownSleepDate,
} from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import type {
  ConcreteNextStepEntry,
  DailyLifestyleTag,
  EveningShutdownLog,
  RootCauseTag,
} from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

const VALID_CAUSES = new Set<RootCauseTag>(["rbp", "ddl", "phone"]);

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const shutdowns = await repo.listEveningShutdowns();
  const ambientPeersCount = await getAmbientPeersCount();
  return attachVisitorCookie(
    NextResponse.json({
      shutdowns,
      latest: shutdowns[0] ?? null,
      ambientPeersCount,
    }),
    visitor,
  );
}

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json()) as {
      meTimeBudgetMin?: number;
      meTimeCompleted?: boolean;
      parkedDeadlineIds?: string[];
      concreteNextSteps?: ConcreteNextStepEntry[];
      cardSealed?: boolean;
      ifThenTrigger?: string;
      ifThenAction?: string;
      causeTag?: RootCauseTag;
      tags?: DailyLifestyleTag[];
      lateNightRecoveryUsed?: boolean;
      mindfulPauseAbortedCount?: number;
      breakpointBookmark?: string;
      bedtimeProxyAt?: string;
    };

    const repo = getSleepRepository(visitor.userId);
    const profile = await repo.getProfile();
    const now = new Date();
    const nowIso = now.toISOString();
    const { eveningDate, sleepDate } = resolveShutdownSleepDate(now);

    const concreteNextSteps = Array.isArray(body.concreteNextSteps)
      ? body.concreteNextSteps
          .filter((x) => x && typeof x.taskTitle === "string" && typeof x.nextStep === "string")
          .map((x) => ({
            deadlineId: x.deadlineId,
            taskTitle: x.taskTitle.trim(),
            nextStep: x.nextStep.trim(),
            tomorrowSlot: (x.tomorrowSlot || "明早 09:30").trim(),
          }))
      : [];

    const parkedIds = new Set<string>(
      Array.isArray(body.parkedDeadlineIds) ? body.parkedDeadlineIds : [],
    );
    for (const step of concreteNextSteps) {
      if (step.deadlineId) {
        parkedIds.add(step.deadlineId);
        await repo.updateDeadline(step.deadlineId, {
          status: "parked",
          concreteNextStep: step.nextStep,
          parkedSlot: step.tomorrowSlot,
          sealedAt: nowIso,
        });
      }
    }
    for (const id of parkedIds) {
      if (!concreteNextSteps.some((s) => s.deadlineId === id)) {
        await repo.updateDeadline(id, {
          status: "parked",
          sealedAt: nowIso,
        });
      }
    }

    const parsedProxy = body.bedtimeProxyAt ? Date.parse(body.bedtimeProxyAt) : NaN;
    const bedtimeProxyAt = Number.isFinite(parsedProxy)
      ? new Date(parsedProxy).toISOString()
      : nowIso;

    const validTags = Array.isArray(body.tags)
      ? Array.from(
          new Set(
            body.tags.filter((t): t is DailyLifestyleTag =>
              VALID_LIFESTYLE_TAGS.has(t as DailyLifestyleTag),
            ),
          ),
        )
      : [];

    const log: EveningShutdownLog = {
      id: `shd_${randomUUID().slice(0, 8)}`,
      eveningDate,
      sleepDate,
      meTimeBudgetMin:
        typeof body.meTimeBudgetMin === "number" && Number.isFinite(body.meTimeBudgetMin)
          ? Math.max(5, Math.min(60, Math.round(body.meTimeBudgetMin)))
          : profile.meTimeMinutes,
      meTimeCompleted: Boolean(body.meTimeCompleted),
      parkedDeadlineIds: Array.from(parkedIds),
      concreteNextSteps,
      cardSealed: Boolean(body.cardSealed ?? concreteNextSteps.length > 0),
      ifThenTrigger: body.ifThenTrigger?.trim() || undefined,
      ifThenAction: body.ifThenAction?.trim() || undefined,
      causeTag:
        body.causeTag && VALID_CAUSES.has(body.causeTag) ? body.causeTag : undefined,
      tags: validTags.length > 0 ? validTags : undefined,
      lateNightRecoveryUsed: Boolean(body.lateNightRecoveryUsed),
      mindfulPauseAbortedCount:
        typeof body.mindfulPauseAbortedCount === "number" &&
        Number.isFinite(body.mindfulPauseAbortedCount)
          ? Math.max(0, Math.round(body.mindfulPauseAbortedCount))
          : 0,
      breakpointBookmark: body.breakpointBookmark?.trim() || undefined,
      bedtimeProxyAt,
      createdAt: nowIso,
    };

    const saved = await repo.addEveningShutdown(log);
    const ambientPeersCount = await recordVisitorHeartbeat(visitor.userId, now);
    const rawSnapshot = await repo.getSnapshot();
    const locale = resolveRequestLocale(request, profile);
    const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
    const insights = computeInsightsAnalytics(snapshot, now, locale);
    const caffeineLogs = getTodayCaffeineLogs(snapshot, now);
    return attachVisitorCookie(
      NextResponse.json(
        { shutdown: saved, ambientPeersCount, insights, caffeineLogs },
        { status: 201 },
      ),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存睡前停泊记录失败" },
      { status: 400 },
    );
  }
}
