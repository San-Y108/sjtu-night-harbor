import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { buildDemoSjtuDeadlines, fetchAndParseCanvasIcs } from "@/lib/ics-parser";
import { resolveRequestLocale } from "@/lib/i18n";
import { computeInsightsAnalytics } from "@/lib/sleep-metrics";
import { getSleepRepository } from "@/lib/store";
import type { DeadlineItem } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json().catch(() => ({}))) as {
      icsUrl?: string;
      useDemo?: boolean;
    };

    const repo = getSleepRepository(visitor.userId);
    const profile = await repo.getProfile();

    if (body.useDemo) {
      const demoItems = buildDemoSjtuDeadlines();
      const deadlines = await repo.replaceCanvasDeadlines("canvas_demo", demoItems);
      const updatedProf = await repo.updateProfile({
        canvasLastSyncedAt: new Date().toISOString(),
      });
      const snapshot = await repo.getSnapshot();
      const locale = resolveRequestLocale(request, updatedProf);
      return attachVisitorCookie(
        NextResponse.json({
          mode: "demo",
          notModified: false,
          count: demoItems.length,
          deadlines,
          profile: updatedProf,
          insights: computeInsightsAnalytics(snapshot, new Date(), locale),
        }),
        visitor,
      );
    }

    const targetUrl = (body.icsUrl ?? profile.canvasIcsUrl ?? "").trim();
    if (!targetUrl) {
      return attachVisitorCookie(
        NextResponse.json(
          { error: "请先粘贴 SJTU Canvas 日历订阅 (.ics) 链接，或点击「加载交大演示 DDL」" },
          { status: 400 },
        ),
        visitor,
      );
    }

    const prevEtag = targetUrl === profile.canvasIcsUrl ? profile.canvasEtag : undefined;
    const result = await fetchAndParseCanvasIcs(targetUrl, prevEtag);

    if (result.notModified) {
      await repo.updateProfile({
        canvasIcsUrl: targetUrl,
        canvasLastSyncedAt: new Date().toISOString(),
      });
      const deadlines = await repo.listDeadlines();
      return attachVisitorCookie(
        NextResponse.json({
          mode: "ics",
          notModified: true,
          count: deadlines.filter((d) => d.source === "canvas_ics").length,
          deadlines,
        }),
        visitor,
      );
    }

    const nowIso = new Date().toISOString();
    const items: DeadlineItem[] = result.events.map((ev) => ({
      id: `ics_${randomUUID().slice(0, 8)}`,
      uid: ev.uid,
      title: ev.title,
      courseCode: ev.courseCode,
      courseName: ev.courseName,
      dueAt: ev.dueAt,
      url: ev.url,
      description: ev.description,
      source: "canvas_ics",
      status: "active",
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    const deadlines = await repo.replaceCanvasDeadlines("canvas_ics", items);
    const updatedProf = await repo.updateProfile({
      canvasIcsUrl: targetUrl,
      canvasLastSyncedAt: nowIso,
      canvasEtag: result.etag,
    });
    const snapshot = await repo.getSnapshot();
    const locale = resolveRequestLocale(request, updatedProf);

    return attachVisitorCookie(
      NextResponse.json({
        mode: "ics",
        notModified: false,
        count: items.length,
        deadlines,
        profile: updatedProf,
        insights: computeInsightsAnalytics(snapshot, new Date(), locale),
      }),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Canvas 日历同步失败" },
      { status: 400 },
    );
  }
}
