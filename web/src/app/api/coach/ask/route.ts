import { NextRequest, NextResponse } from "next/server";
import { buildDelaStatus, computeTomorrowClassAdvice } from "@/lib/dela-bridge";
import { resolveRequestLocale } from "@/lib/i18n";
import { answerCoachQuestion, isValidCoachQuestionId } from "@/lib/sleep-coach";
import { computeInsightsAnalytics } from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import type { CoachQuestionId } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json().catch(() => ({}))) as {
      questionId?: CoachQuestionId;
      customText?: string;
    };

    const repo = getSleepRepository(visitor.userId);
    const now = new Date();
    const rawSnapshot = await repo.getSnapshot();
    const locale = resolveRequestLocale(request, rawSnapshot.profile);
    const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
    const insights = computeInsightsAnalytics(snapshot, now, locale);
    const delaStatus = buildDelaStatus(snapshot, now, locale);
    const tomorrowClassAdvice =
      snapshot.timetableLessons.length > 0
        ? computeTomorrowClassAdvice(snapshot.timetableLessons, snapshot.profile, now, locale)
        : delaStatus.tomorrowClassAdvice;

    const answer = answerCoachQuestion({
      snapshot,
      insights,
      tomorrowClassAdvice,
      questionId: isValidCoachQuestionId(body.questionId) ? body.questionId : undefined,
      customText: typeof body.customText === "string" ? body.customText.slice(0, 300) : undefined,
      now,
    });

    return attachVisitorCookie(NextResponse.json(answer), visitor);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "睡眠助手暂时无法回答" },
      { status: 400 },
    );
  }
}
