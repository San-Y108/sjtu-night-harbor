import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  CanvasAuthError,
  CanvasUpstreamError,
  syncSjtuCanvasWithToken,
} from "@/lib/canvas-api";
import { buildTomorrowTimeBlocks } from "@/lib/day-planner";
import { buildDemoSjtuDeadlines, fetchAndParseCanvasIcs } from "@/lib/ics-parser";
import { resolveRequestLocale } from "@/lib/i18n";
import { computeInsightsAnalytics } from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import type { DeadlineItem } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json().catch(() => ({}))) as {
      icsUrl?: string;
      useDemo?: boolean;
      canvasToken?: string;
      dryRun?: boolean;
    };

    const repo = getSleepRepository(visitor.userId);
    const profile = await repo.getProfile();
    const now = new Date();
    const locale = resolveRequestLocale(request, profile);

    // 1. Stateless SJTU Canvas REST API Token Sync (Bearer in memory only; never stored/logged)
    const rawHeaderToken = request.headers.get("x-canvas-token")?.trim();
    const rawBodyToken = typeof body.canvasToken === "string" ? body.canvasToken.trim() : "";
    const canvasToken = rawHeaderToken || rawBodyToken;

    if (body.dryRun === true && !canvasToken) {
      return attachVisitorCookie(
        NextResponse.json(
          { error: "请先输入 SJTU Canvas 个人访问令牌再测试连接 / Enter your Canvas token first to test connectivity." },
          { status: 400 },
        ),
        visitor,
      );
    }

    if (canvasToken) {
      const synced = await syncSjtuCanvasWithToken(canvasToken, now, locale);
      const openCount = synced.deadlines.filter((d) => d.status !== "done").length;

      if (body.dryRun === true) {
        return attachVisitorCookie(
          NextResponse.json({
            ok: true,
            dryRun: true,
            mode: "canvas_api",
            coursesCount: synced.coursesCount,
            count: synced.deadlines.length,
            openCount,
            lessonsCount: synced.lessons.length,
            skippedArchivedCourses: synced.skippedArchivedCourses,
          }),
          visitor,
        );
      }

      const syncedAt = now.toISOString();
      const replaced = await repo.replaceCanvasApiData({
        items: synced.deadlines,
        lessons: synced.lessons,
        coursesCount: synced.coursesCount,
        morning8amDays: synced.morning8amDays,
        syncedAt,
      });

      const rawSnapshot = await repo.getSnapshot();
      const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
      const insights = computeInsightsAnalytics(snapshot, now, locale);
      const plannerBlocks = buildTomorrowTimeBlocks(snapshot, now, locale);
      const savedOpenCount = replaced.deadlines.filter((d) => d.status !== "done").length;

      return attachVisitorCookie(
        NextResponse.json({
          mode: "canvas_api",
          notModified: false,
          count: synced.deadlines.length,
          openCount: savedOpenCount,
          coursesCount: synced.coursesCount,
          lessonsCount: synced.lessons.length,
          skippedArchivedCourses: synced.skippedArchivedCourses,
          deadlines: replaced.deadlines,
          lessons: replaced.lessons,
          profile: replaced.profile,
          insights,
          plannerBlocks,
        }),
        visitor,
      );
    }

    // 2. Demo Showcase Fallback
    if (body.useDemo) {
      const demoItems = buildDemoSjtuDeadlines();
      const deadlines = await repo.replaceCanvasDeadlines("canvas_demo", demoItems);
      const updatedProf = await repo.updateProfile({
        canvasLastSyncedAt: now.toISOString(),
        canvasSyncMode: "demo",
      });
      const rawSnapshot = await repo.getSnapshot();
      const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
      return attachVisitorCookie(
        NextResponse.json({
          mode: "demo",
          notModified: false,
          count: demoItems.length,
          openCount: deadlines.filter((d) => d.status !== "done").length,
          deadlines,
          profile: updatedProf,
          insights: computeInsightsAnalytics(snapshot, now, locale),
          plannerBlocks: buildTomorrowTimeBlocks(snapshot, now, locale),
        }),
        visitor,
      );
    }

    // 3. Canvas .ics Feed Fallback
    const targetUrl = (body.icsUrl ?? profile.canvasIcsUrl ?? "").trim();
    if (!targetUrl) {
      return attachVisitorCookie(
        NextResponse.json(
          { error: "请先粘贴 SJTU Canvas 个人访问令牌、.ics 订阅链接，或点击「加载演示 DDL」" },
          { status: 400 },
        ),
        visitor,
      );
    }

    const prevEtag = targetUrl === profile.canvasIcsUrl ? profile.canvasEtag : undefined;
    const result = await fetchAndParseCanvasIcs(targetUrl, prevEtag);

    if (result.notModified) {
      const updatedProf = await repo.updateProfile({
        canvasIcsUrl: targetUrl,
        canvasLastSyncedAt: now.toISOString(),
        canvasSyncMode: "ics",
      });
      const rawSnapshot = await repo.getSnapshot();
      const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
      const deadlines = snapshot.deadlines;
      return attachVisitorCookie(
        NextResponse.json({
          mode: "ics",
          notModified: true,
          count: deadlines.filter((d) => d.source === "canvas_ics").length,
          openCount: deadlines.filter((d) => d.status !== "done").length,
          deadlines,
          profile: updatedProf,
          insights: computeInsightsAnalytics(snapshot, now, locale),
          plannerBlocks: buildTomorrowTimeBlocks(snapshot, now, locale),
        }),
        visitor,
      );
    }

    const nowIso = now.toISOString();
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
      canvasSyncMode: "ics",
    });
    const rawSnapshot = await repo.getSnapshot();
    const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);

    return attachVisitorCookie(
      NextResponse.json({
        mode: "ics",
        notModified: false,
        count: items.length,
        openCount: deadlines.filter((d) => d.status !== "done").length,
        deadlines,
        profile: updatedProf,
        insights: computeInsightsAnalytics(snapshot, now, locale),
        plannerBlocks: buildTomorrowTimeBlocks(snapshot, now, locale),
      }),
      visitor,
    );
  } catch (err) {
    if (err instanceof CanvasAuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: 401 },
      );
    }
    if (err instanceof CanvasUpstreamError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          fallbackSuggested: err.fallbackSuggested,
        },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Canvas 日历同步失败" },
      { status: 400 },
    );
  }
}
