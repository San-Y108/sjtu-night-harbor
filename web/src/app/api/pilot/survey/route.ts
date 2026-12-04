import { NextRequest, NextResponse } from "next/server";
import {
  computePilotSurveyDelta,
  isValidPilotCheckpoint,
  scorePilotBattery,
} from "@/lib/pilot-battery";
import { getSleepRepository } from "@/lib/store";
import type { PilotSurveyEntry } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const surveys = await repo.listPilotSurveys();
  const latestDelta = computePilotSurveyDelta(surveys);

  return attachVisitorCookie(
    NextResponse.json({
      surveys,
      latestDelta,
    }),
    visitor,
  );
}

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json().catch(() => null)) as {
      checkpoint?: unknown;
      consentAccepted?: unknown;
      bps9Raw?: unknown;
      wsps6Raw?: unknown;
      isi3Raw?: unknown;
    } | null;

    if (!body) {
      return NextResponse.json({ error: "请求体不能为空" }, { status: 400 });
    }
    if (body.consentAccepted !== true) {
      return NextResponse.json(
        { error: "需先阅读并勾选研究试测知情同意 / Informed consent must be accepted." },
        { status: 400 },
      );
    }
    if (!isValidPilotCheckpoint(body.checkpoint)) {
      return NextResponse.json(
        { error: "请提供有效的 checkpoint: day0 | day18 | day28" },
        { status: 400 },
      );
    }

    const scored = scorePilotBattery({
      bps9Raw: body.bps9Raw,
      wsps6Raw: body.wsps6Raw,
      isi3Raw: body.isi3Raw,
    });

    const entry: PilotSurveyEntry = {
      id: `pilot_${body.checkpoint}`,
      checkpoint: body.checkpoint,
      completedAt: new Date().toISOString(),
      consentAccepted: true,
      ...scored,
    };

    const repo = getSleepRepository(visitor.userId);
    const surveys = await repo.upsertPilotSurvey(entry);
    const latestDelta = computePilotSurveyDelta(surveys);

    return attachVisitorCookie(
      NextResponse.json({
        ok: true,
        entry,
        surveys,
        latestDelta,
      }),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存试测量表失败" },
      { status: 400 },
    );
  }
}
