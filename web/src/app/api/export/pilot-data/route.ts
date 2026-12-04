import { NextRequest, NextResponse } from "next/server";
import { computePilotMetricsSummary } from "@/lib/sleep-metrics";
import { getSleepRepository } from "@/lib/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const format = request.nextUrl.searchParams.get("format")?.toLowerCase() || "json";
  const repo = getSleepRepository(visitor.userId);
  const snapshot = await repo.getSnapshot();
  const summary = computePilotMetricsSummary(snapshot);

  const sessionByDate = new Map(snapshot.sleepSessions.map((s) => [s.sleepDate, s]));
  const shutdownByDate = new Map(snapshot.eveningShutdowns.map((s) => [s.sleepDate, s]));

  const allDates = Array.from(
    new Set([
      ...snapshot.morningCheckins.map((c) => c.sleepDate),
      ...snapshot.sleepSessions.map((s) => s.sleepDate),
      ...snapshot.eveningShutdowns.map((s) => s.sleepDate),
    ]),
  ).sort((a, b) => a.localeCompare(b));

  const dailyRows = allDates.map((sleepDate) => {
    const checkin = snapshot.morningCheckins.find((c) => c.sleepDate === sleepDate);
    const session = sessionByDate.get(sleepDate);
    const shutdown = shutdownByDate.get(sleepDate);

    return {
      sleepDate,
      pilotPhase: snapshot.profile.pilotPhase,
      intendedBedtime: checkin?.intendedBedtime ?? snapshot.profile.targetBedtime,
      actualBedtime: checkin?.actualBedtime ?? session?.bedtimeStart ?? null,
      wakeTime: checkin?.wakeTime ?? session?.wakeTime ?? null,
      bedtimeDelayGapMin: checkin?.bedtimeDelayGapMin ?? null,
      sleepOnsetLatencyMin: checkin?.sleepOnsetLatencyMin ?? null,
      totalSleepMin: checkin?.totalSleepMin ?? session?.totalSleepMin ?? null,
      sqsScore: checkin?.sqsScore ?? null,
      morningEnergy: checkin?.morningEnergy ?? null,
      causeTag: checkin?.causeTag ?? shutdown?.causeTag ?? null,
      wearableTier: checkin?.wearableTier ?? session?.tier ?? "zero_wearable",
      hrvSdnnMs: session?.hrvSdnnMs ?? null,
      restingHrBpm: session?.restingHrBpm ?? null,
      meTimeCompleted: shutdown?.meTimeCompleted ?? null,
      cardSealed: shutdown?.cardSealed ?? null,
      lateNightRecoveryUsed: shutdown?.lateNightRecoveryUsed ?? null,
      mindfulPauseAbortedCount: shutdown?.mindfulPauseAbortedCount ?? 0,
    };
  });

  if (format === "csv") {
    const headers = [
      "sleepDate",
      "pilotPhase",
      "intendedBedtime",
      "actualBedtime",
      "wakeTime",
      "bedtimeDelayGapMin",
      "sleepOnsetLatencyMin",
      "totalSleepMin",
      "sqsScore",
      "morningEnergy",
      "causeTag",
      "wearableTier",
      "hrvSdnnMs",
      "restingHrBpm",
      "meTimeCompleted",
      "cardSealed",
      "lateNightRecoveryUsed",
      "mindfulPauseAbortedCount",
    ] as const;

    const lines = [
      headers.join(","),
      ...dailyRows.map((row) => headers.map((h) => csvEscape(row[h])).join(",")),
    ];

    const pilotSurveys = snapshot.pilotSurveys ?? [];
    if (pilotSurveys.length > 0) {
      lines.push("");
      lines.push("[Pilot Surveys]");
      lines.push("checkpoint,completedAt,consentAccepted,bps9Total,bps9Mean,wsps6Total,isi3Total");
      for (const s of pilotSurveys) {
        lines.push(
          [
            s.checkpoint,
            s.completedAt,
            s.consentAccepted,
            s.bps9Total,
            s.bps9Mean,
            s.wsps6Total,
            s.isi3Total,
          ]
            .map(csvEscape)
            .join(","),
        );
      }
    }

    const csvWithBom = `\uFEFF${lines.join("\r\n")}\r\n`;

    return attachVisitorCookie(
      new NextResponse(csvWithBom, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="sjtu-sleep-pilot-data.csv"',
          "Cache-Control": "no-store",
        },
      }),
      visitor,
    );
  }

  return attachVisitorCookie(
    NextResponse.json({
      exportedAt: new Date().toISOString(),
      profile: {
        id: snapshot.profile.id,
        displayName: snapshot.profile.displayName,
        targetBedtime: snapshot.profile.targetBedtime,
        wakeTimeTarget: snapshot.profile.wakeTimeTarget,
        chronotype: snapshot.profile.chronotype,
        morning8amDays: snapshot.profile.morning8amDays,
        chosenHelpers: snapshot.profile.chosenHelpers,
        meTimeMinutes: snapshot.profile.meTimeMinutes,
        pilotPhase: snapshot.profile.pilotPhase,
        pilotStartDate: snapshot.profile.pilotStartDate,
      },
      summary,
      dailyRows,
      pilotSurveys: snapshot.pilotSurveys ?? [],
      deadlinesCount: snapshot.deadlines.length,
    }),
    visitor,
  );
}
