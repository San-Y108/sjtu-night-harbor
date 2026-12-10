import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { buildAllDailyNotifications } from "@/lib/sleep-app/copy-engine";
import { shanghaiDateKey } from "@/lib/sleep-app/early-classes";
import { isRangedCampusItem, markItemReviewed } from "@/lib/sleep-app/import-review";
import { updateSleepAppState } from "@/lib/sleep-app/store";
import type { AppDdlItem, CampusEvent, DdlSource } from "@/lib/sleep-app/types";
import { isValidDdlSource } from "@/lib/sleep-app/validation";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

type DdlRouteAction =
  | "add"
  | "toggle"
  | "delete"
  | "clear_completed"
  | "schedule_today"
  | "review_import"
  | "set_due"
  | "hide_campus";

function sortByDueAt(a: AppDdlItem, b: AppDdlItem): number {
  const aDue = a.dueAt || "";
  const bDue = b.dueAt || "";
  if (!aDue && !bDue) return a.title.localeCompare(b.title);
  if (!aDue) return 1;
  if (!bDue) return -1;
  return aDue.localeCompare(bDue);
}

export async function POST(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const body = (await request.json().catch(() => ({}))) as {
    action: DdlRouteAction;
    id?: string;
    title?: string;
    courseOrGroup?: string;
    location?: string;
    dueAt?: string;
    startsAt?: string;
    endsAt?: string;
    clearDue?: boolean;
    scheduled?: boolean;
    source?: DdlSource;
  };

  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = shanghaiDateKey(now);

  try {
    const nextState = await updateSleepAppState(
      visitor.userId,
      (current) => {
        let ddlItems = [...current.ddlItems];
        let campusEvents: CampusEvent[] | undefined = Array.isArray(current.campusEvents)
          ? [...current.campusEvents]
          : undefined;
        const targetId = typeof body.id === "string" ? body.id.trim() : "";

        if (body.action === "add") {
          const title = (body.title || "").trim();
          if (!title) {
            throw new Error("请填写待办或 DDL 名称");
          }
          const dueAt = body.clearDue
            ? ""
            : body.dueAt && Number.isFinite(Date.parse(body.dueAt))
              ? new Date(body.dueAt).toISOString()
              : new Date(now.getTime() + 24 * 3600 * 1000).toISOString();
          const newItem: AppDdlItem = {
            id: `ddl_${randomUUID().slice(0, 8)}`,
            title: title.slice(0, 140),
            courseOrGroup: (body.courseOrGroup || "手动添加").trim().slice(0, 48),
            dueAt,
            source: isValidDdlSource(body.source) ? body.source : "manual",
            completed: false,
            completedAt: null,
            scheduledToday: false,
          };
          ddlItems = [...ddlItems, newItem].sort(sortByDueAt);
        } else if (body.action === "toggle" && targetId) {
          const ddlTarget = ddlItems.find((item) => item.id === targetId);
          const campusTarget = campusEvents?.find((ev) => ev.id === targetId);
          if (ddlTarget) {
            const nextCompleted = !ddlTarget.completed;
            if (nextCompleted && current.profile.ddlDeleteOnComplete && !ddlTarget.campusItem) {
              ddlItems = ddlItems.filter((item) => item.id !== targetId);
            } else {
              ddlItems = ddlItems.map((item) =>
                item.id === targetId
                  ? {
                      ...item,
                      completed: nextCompleted,
                      completedAt: nextCompleted ? nowIso : null,
                      ...(nextCompleted && current.profile.ddlDeleteOnComplete && item.campusItem
                        ? { hidden: true }
                        : {}),
                      ...(nextCompleted
                        ? { parkedForMorningDate: null, parkedFromCycleDate: null }
                        : {}),
                    }
                  : item,
              );
            }
          }
          if (campusTarget && campusEvents) {
            const nextCompleted = ddlTarget ? !ddlTarget.completed : !campusTarget.completed;
            campusEvents = campusEvents.map((ev) =>
              ev.id === targetId
                ? {
                    ...ev,
                    completed: nextCompleted,
                    completedAt: nextCompleted ? nowIso : null,
                    ...(nextCompleted && current.profile.ddlDeleteOnComplete
                      ? { hidden: true }
                      : {}),
                    ...(nextCompleted
                      ? { parkedForMorningDate: null, parkedFromCycleDate: null }
                      : {}),
                  }
                : ev,
            );
          }
        } else if (body.action === "delete" && targetId) {
          const ddlTarget = ddlItems.find((item) => item.id === targetId);
          if (ddlTarget) {
            if (ddlTarget.campusItem) {
              ddlItems = ddlItems.map((item) =>
                item.id === targetId ? { ...item, hidden: true } : item,
              );
            } else {
              ddlItems = ddlItems.filter((item) => item.id !== targetId);
            }
          }
          if (campusEvents?.some((ev) => ev.id === targetId)) {
            campusEvents = campusEvents.map((ev) =>
              ev.id === targetId ? { ...ev, hidden: true } : ev,
            );
          }
        } else if (body.action === "hide_campus" && targetId) {
          ddlItems = ddlItems.map((item) =>
            item.id === targetId ? { ...item, hidden: true } : item,
          );
          if (campusEvents) {
            campusEvents = campusEvents.map((ev) =>
              ev.id === targetId ? { ...ev, hidden: true } : ev,
            );
          }
        } else if (body.action === "clear_completed") {
          ddlItems = ddlItems.reduce<AppDdlItem[]>((acc, item) => {
            if (!item.completed) {
              acc.push(item);
            } else if (item.campusItem) {
              acc.push({ ...item, hidden: true });
            }
            return acc;
          }, []);
          if (campusEvents) {
            campusEvents = campusEvents.map((ev) =>
              ev.completed ? { ...ev, hidden: true } : ev,
            );
          }
        } else if (body.action === "schedule_today" && targetId) {
          const nextVal = body.scheduled !== false;
          const nextDate = nextVal ? todayKey : undefined;
          ddlItems = ddlItems.map((item) =>
            item.id === targetId
              ? {
                  ...item,
                  scheduledToday: nextVal,
                  scheduledForDate: nextDate,
                  ...(nextVal ? { parkedForMorningDate: null, parkedFromCycleDate: null } : {}),
                }
              : item,
          );
          if (campusEvents) {
            campusEvents = campusEvents.map((ev) =>
              ev.id === targetId
                ? {
                    ...ev,
                    scheduledToday: nextVal,
                    scheduledForDate: nextDate,
                    ...(nextVal ? { parkedForMorningDate: null, parkedFromCycleDate: null } : {}),
                  }
                : ev,
            );
          }
        } else if (body.action === "review_import" && targetId) {
          const inDdl = ddlItems.some((item) => item.id === targetId);
          const inCampus = Boolean(campusEvents?.some((ev) => ev.id === targetId));
          if (!inDdl && !inCampus) {
            throw new Error("未找到需要核对的导入事项");
          }
          if (body.title !== undefined && !body.title.trim()) {
            throw new Error("请填写事项名称");
          }
          if (!body.clearDue && body.startsAt && body.endsAt) {
            const startMs = Date.parse(body.startsAt);
            const endMs = Date.parse(body.endsAt);
            if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
              throw new Error("结束时间需要晚于开始时间");
            }
          }
          const patch = {
            title: body.title,
            courseOrGroup: body.courseOrGroup,
            location: body.location,
            dueAt: body.dueAt,
            startsAt: body.startsAt,
            endsAt: body.endsAt,
            clearDue: body.clearDue,
          };
          if (inDdl) {
            ddlItems = ddlItems.map((item) =>
              item.id === targetId ? markItemReviewed(item, patch, nowIso) : item,
            );
          }
          if (inCampus && campusEvents) {
            campusEvents = campusEvents.map((ev) =>
              ev.id === targetId ? markItemReviewed(ev, patch, nowIso) : ev,
            );
          }
        } else if (body.action === "set_due" && targetId) {
          const inDdl = ddlItems.some((item) => item.id === targetId);
          const inCampus = Boolean(campusEvents?.some((ev) => ev.id === targetId));
          if (!inDdl && !inCampus) {
            throw new Error("未找到对应的待办事项");
          }
          let normalizedIso = "";
          if (!body.clearDue) {
            if (typeof body.dueAt !== "string" || !Number.isFinite(Date.parse(body.dueAt))) {
              throw new Error("请提供有效的时间格式");
            }
            normalizedIso = new Date(body.dueAt).toISOString();
          }
          const applyDue = <T extends AppDdlItem | CampusEvent>(item: T): T => {
            if (body.clearDue) {
              return {
                ...item,
                dueAt: "",
                startsAt: undefined,
                endsAt: undefined,
                eventDate: undefined,
              };
            }
            return {
              ...item,
              dueAt: normalizedIso,
              ...(isRangedCampusItem(item)
                ? { startsAt: normalizedIso, eventDate: shanghaiDateKey(new Date(normalizedIso)) }
                : {}),
            };
          };
          if (inDdl) {
            ddlItems = ddlItems.map((item) => (item.id === targetId ? applyDue(item) : item));
          }
          if (inCampus && campusEvents) {
            campusEvents = campusEvents.map((ev) => (ev.id === targetId ? applyDue(ev) : ev));
          }
        } else {
          throw new Error("不支持的待办操作或缺少条目 ID");
        }

        return {
          ...current,
          ddlItems,
          ...(campusEvents !== undefined ? { campusEvents } : {}),
        };
      },
      now,
    );

    const response = NextResponse.json({
      ok: true,
      state: nextState,
      notifications: buildAllDailyNotifications(nextState, now),
    });
    return attachVisitorCookie(response, visitor);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "待办操作失败" },
      { status: 400 },
    );
  }
}
