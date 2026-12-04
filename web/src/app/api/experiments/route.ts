import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  EXPERIMENT_PRESETS,
  computeTagDiscoveries,
  evaluateActiveExperiment,
  getActiveExperiment,
} from "@/lib/experiments";
import { resolveRequestLocale } from "@/lib/i18n";
import { computeInsightsAnalytics, getShanghaiDateStr } from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import type { SelfExperiment } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const now = new Date();
  const rawSnapshot = await repo.getSnapshot();
  const locale = resolveRequestLocale(request, rawSnapshot.profile);
  const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
  const experiments = snapshot.experiments ?? [];
  const activeExperiment = getActiveExperiment(experiments);
  const evaluation = evaluateActiveExperiment(snapshot, locale);
  const tagDiscoveries = computeTagDiscoveries(snapshot);
  const insights = computeInsightsAnalytics(snapshot, now, locale);

  return attachVisitorCookie(
    NextResponse.json({
      experiments,
      activeExperiment,
      evaluation,
      tagDiscoveries,
      presets: EXPERIMENT_PRESETS,
      insights,
    }),
    visitor,
  );
}

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json().catch(() => ({}))) as {
      action?: "start_preset" | "start_custom" | "log_today" | "stop";
      presetKey?: string;
      experimentId?: string;
      titleZh?: string;
      titleEn?: string;
      hypothesisZh?: string;
      hypothesisEn?: string;
      targetDays?: number;
      date?: string;
      adhered?: boolean;
    };

    const action = body.action;
    if (
      action !== "start_preset" &&
      action !== "start_custom" &&
      action !== "log_today" &&
      action !== "stop"
    ) {
      return NextResponse.json(
        { error: "请提供有效的 action: start_preset | start_custom | log_today | stop" },
        { status: 400 },
      );
    }

    const repo = getSleepRepository(visitor.userId);
    const now = new Date();
    const todayStr = getShanghaiDateStr(now);
    const currentList = await repo.listExperiments();
    let nextExperiments: SelfExperiment[];

    if (action === "start_preset") {
      const preset = EXPERIMENT_PRESETS.find((p) => p.presetKey === body.presetKey);
      if (!preset) {
        return NextResponse.json({ error: "未找到对应的预设实验" }, { status: 400 });
      }
      const created: SelfExperiment = {
        id: `exp_${randomUUID().slice(0, 8)}`,
        presetKey: preset.presetKey,
        titleZh: preset.titleZh,
        titleEn: preset.titleEn,
        hypothesisZh: preset.hypothesisZh,
        hypothesisEn: preset.hypothesisEn,
        targetDays: preset.targetDays,
        startDate: todayStr,
        active: true,
        logs: [],
      };
      nextExperiments = [
        created,
        ...currentList.map((e) => ({ ...e, active: false })),
      ];
    } else if (action === "start_custom") {
      const titleZh =
        typeof body.titleZh === "string" && body.titleZh.trim()
          ? body.titleZh.trim().slice(0, 60)
          : typeof body.titleEn === "string" && body.titleEn.trim()
            ? body.titleEn.trim().slice(0, 60)
            : "";
      if (!titleZh) {
        return NextResponse.json({ error: "请填写实验标题" }, { status: 400 });
      }
      const titleEn =
        typeof body.titleEn === "string" && body.titleEn.trim()
          ? body.titleEn.trim().slice(0, 60)
          : titleZh;
      const hypothesisZh =
        typeof body.hypothesisZh === "string" && body.hypothesisZh.trim()
          ? body.hypothesisZh.trim().slice(0, 140)
          : "坚持 7 天观察自己的入睡时间与晨起精神变化。";
      const hypothesisEn =
        typeof body.hypothesisEn === "string" && body.hypothesisEn.trim()
          ? body.hypothesisEn.trim().slice(0, 140)
          : "Try this habit for 7 days and watch how bedtime and morning energy respond.";
      const targetDays =
        typeof body.targetDays === "number" && Number.isFinite(body.targetDays)
          ? Math.max(3, Math.min(21, Math.round(body.targetDays)))
          : 7;

      const created: SelfExperiment = {
        id: `exp_${randomUUID().slice(0, 8)}`,
        presetKey: "custom",
        titleZh,
        titleEn,
        hypothesisZh,
        hypothesisEn,
        targetDays,
        startDate: todayStr,
        active: true,
        logs: [],
      };
      nextExperiments = [
        created,
        ...currentList.map((e) => ({ ...e, active: false })),
      ];
    } else if (action === "log_today") {
      const targetId =
        typeof body.experimentId === "string" && body.experimentId.trim()
          ? body.experimentId.trim()
          : getActiveExperiment(currentList)?.id;
      if (!targetId) {
        return NextResponse.json({ error: "当前没有进行中的 7 天小实验" }, { status: 404 });
      }
      const logDate =
        typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date.trim())
          ? body.date.trim()
          : todayStr;
      const adhered = Boolean(body.adhered ?? true);

      nextExperiments = currentList.map((exp) => {
        if (exp.id !== targetId) return exp;
        const filteredLogs = exp.logs.filter((l) => l.date !== logDate);
        const updatedLogs = [...filteredLogs, { date: logDate, adhered }].sort((a, b) =>
          a.date.localeCompare(b.date),
        );
        return { ...exp, logs: updatedLogs };
      });
    } else {
      // stop
      const targetId =
        typeof body.experimentId === "string" && body.experimentId.trim()
          ? body.experimentId.trim()
          : getActiveExperiment(currentList)?.id;
      nextExperiments = currentList.map((exp) =>
        !targetId || exp.id === targetId ? { ...exp, active: false } : exp,
      );
    }

    await repo.saveExperiments(nextExperiments);
    const rawSnapshot = await repo.getSnapshot();
    const locale = resolveRequestLocale(request, rawSnapshot.profile);
    const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
    const experiments = snapshot.experiments ?? [];
    const activeExperiment = getActiveExperiment(experiments);
    const evaluation = evaluateActiveExperiment(snapshot, locale);
    const tagDiscoveries = computeTagDiscoveries(snapshot);
    const insights = computeInsightsAnalytics(snapshot, now, locale);

    return attachVisitorCookie(
      NextResponse.json({
        ok: true,
        experiments,
        activeExperiment,
        evaluation,
        tagDiscoveries,
        insights,
      }),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "更新 7 天小实验失败" },
      { status: 400 },
    );
  }
}
