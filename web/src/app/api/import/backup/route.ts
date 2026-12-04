import { NextRequest, NextResponse } from "next/server";
import { buildTomorrowTimeBlocks } from "@/lib/day-planner";
import { attachPreferenceCookies, resolveRequestLocale } from "@/lib/i18n";
import {
  computeInsightsAnalytics,
  computePilotMetricsSummary,
  getTodayCaffeineLogs,
} from "@/lib/sleep-metrics";
import {
  getSleepRepository,
  localizeSnapshotForLocale,
  validateAndNormalizeBackupPayload,
} from "@/lib/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json().catch(() => null)) as {
      mode?: "merge" | "replace";
      backup?: unknown;
    } | null;

    if (!body || (body.mode !== "merge" && body.mode !== "replace")) {
      return NextResponse.json(
        { error: "请提供有效的 mode: 'merge' 或 'replace'" },
        { status: 400 },
      );
    }

    const validation = validateAndNormalizeBackupPayload(body.backup);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const repo = getSleepRepository(visitor.userId);
    const importedRaw = await repo.importBackupSnapshot(body.mode, validation.snapshot);
    const now = new Date();
    const locale = resolveRequestLocale(request, importedRaw.profile);
    const snapshot = localizeSnapshotForLocale(importedRaw, locale, now);
    const summary = computePilotMetricsSummary(snapshot);
    const insights = computeInsightsAnalytics(snapshot, now, locale);
    const caffeineLogs = getTodayCaffeineLogs(snapshot, now);
    const plannerBlocks = buildTomorrowTimeBlocks(snapshot, now, locale);

    const response = NextResponse.json({
      ok: true,
      mode: body.mode,
      counts: {
        deadlines: snapshot.deadlines.length,
        lessons: snapshot.timetableLessons.length,
        sleepSessions: snapshot.sleepSessions.length,
        eveningShutdowns: snapshot.eveningShutdowns.length,
        morningCheckins: snapshot.morningCheckins.length,
        caffeineLogs: (snapshot.caffeineLogs ?? []).length,
        plannerBlocks: (snapshot.acceptedPlannerBlocks ?? []).length,
        experiments: (snapshot.experiments ?? []).length,
        morningDaylightDates: (snapshot.morningDaylightDates ?? []).length,
      },
      profile: snapshot.profile,
      deadlines: snapshot.deadlines,
      summary,
      insights,
      experiments: snapshot.experiments ?? [],
      caffeineLogs,
      plannerBlocks,
    });

    attachVisitorCookie(response, visitor);
    return attachPreferenceCookies(response, {
      locale: snapshot.profile.locale,
      theme: snapshot.profile.theme,
      densityMode: snapshot.profile.densityMode,
      isHttps: visitor.isHttps,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "导入备份失败" },
      { status: 400 },
    );
  }
}
