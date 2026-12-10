import { NextRequest, NextResponse } from "next/server";
import { CanvasAuthError, CanvasUpstreamError } from "@/lib/canvas-api";
import {
  importSjtuCanvasTasks,
  mergeDdlItems,
  parseEcosystemTasks,
} from "@/lib/sleep-app/connectors";
import { buildAllDailyNotifications } from "@/lib/sleep-app/copy-engine";
import { getSleepAppState, updateSleepAppState } from "@/lib/sleep-app/store";
import type { AppDdlItem } from "@/lib/sleep-app/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const body = (await request.json().catch(() => ({}))) as {
    source: "canvas_token" | "canvas_ics" | "apple" | "xiaomi" | "huawei";
    token?: string;
    icsUrl?: string;
    rawIcsText?: string;
    text?: string;
    items?: Array<{ title: string; dueAt?: string; group?: string; completed?: boolean }>;
    dryRun?: boolean;
  };

  const now = new Date();
  const headerToken = request.headers.get("x-canvas-token") || body.token || "";

  try {
    let incomingItems: AppDdlItem[] = [];
    let message = "";
    let coursesCount = 0;

    if (body.source === "canvas_token" || body.source === "canvas_ics") {
      const result = await importSjtuCanvasTasks({
        mode: body.source,
        token: headerToken,
        icsUrl: body.icsUrl,
        rawIcsText: body.rawIcsText,
        dryRun: body.dryRun,
        now,
      });
      incomingItems = result.items;
      message = result.message;
      coursesCount = result.coursesCount;

      if (body.dryRun) {
        const current = await getSleepAppState(visitor.userId, now);
        const resp = NextResponse.json({
          ok: true,
          dryRun: true,
          coursesCount,
          importedCount: incomingItems.length,
          message,
          state: current,
          notifications: buildAllDailyNotifications(current, now),
        });
        return attachVisitorCookie(resp, visitor);
      }
    } else if (
      body.source === "apple" ||
      body.source === "xiaomi" ||
      body.source === "huawei"
    ) {
      incomingItems = parseEcosystemTasks({
        source: body.source,
        text: body.text || body.rawIcsText,
        items: body.items,
        now,
      });
      if (incomingItems.length === 0) {
        return NextResponse.json(
          { ok: false, error: "没有识别出有效的待办或日历条目，请检查粘贴内容或 .ics 格式" },
          { status: 400 },
        );
      }
      const brandName =
        body.source === "apple"
          ? "苹果日历 / 提醒"
          : body.source === "xiaomi"
            ? "小米待办 / 笔记"
            : "华为备忘 / 日历";
      message = `已从${brandName}解析 ${incomingItems.length} 条事项`;
    } else {
      return NextResponse.json(
        { ok: false, error: "不支持的数据来源类型" },
        { status: 400 },
      );
    }

    let addedCount = 0;
    const nextState = await updateSleepAppState(
      visitor.userId,
      (current) => {
        const { merged, addedCount: delta } = mergeDdlItems(current.ddlItems, incomingItems);
        addedCount = delta;
        return {
          ...current,
          ddlItems: merged,
        };
      },
      now,
    );

    const response = NextResponse.json({
      ok: true,
      dryRun: false,
      coursesCount,
      importedCount: incomingItems.length,
      addedCount,
      message: `${message}（新增 ${addedCount} 条）`,
      state: nextState,
      notifications: buildAllDailyNotifications(nextState, now),
    });
    return attachVisitorCookie(response, visitor);
  } catch (err) {
    if (err instanceof CanvasAuthError) {
      return NextResponse.json({ ok: false, error: err.message, code: err.code }, { status: 401 });
    }
    if (err instanceof CanvasUpstreamError) {
      return NextResponse.json(
        { ok: false, error: err.message, code: err.code, fallbackSuggested: "ics" },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "DDL 导入失败" },
      { status: 400 },
    );
  }
}
