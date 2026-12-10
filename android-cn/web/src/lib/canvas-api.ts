import { tChoice } from "./i18n";
import { getShanghaiHourMinute } from "./sleep-metrics";
import type { DeadlineItem, Locale, TimetableLesson } from "./types";

const DEFAULT_CANVAS_BASE_URL = "https://oc.sjtu.edu.cn";

export class CanvasAuthError extends Error {
  readonly status = 401;
  readonly code = "INVALID_TOKEN";

  constructor(
    message = "Canvas Token 无效或已过期，请在 oc.sjtu.edu.cn 重新生成个人访问令牌。 / Invalid or expired Canvas access token.",
  ) {
    super(message);
    this.name = "CanvasAuthError";
  }
}

export class CanvasUpstreamError extends Error {
  readonly status = 502;
  readonly code = "UPSTREAM_UNREACHABLE";
  readonly fallbackSuggested = "ics" as const;

  constructor(
    message = "当前网络暂无法直连交大 Canvas 服务器，可先改用 .ics 日历订阅链接导入 DDL。 / Unable to reach SJTU Canvas right now—try the .ics calendar feed fallback.",
  ) {
    super(message);
    this.name = "CanvasUpstreamError";
  }
}

class CanvasHttpStatusError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "CanvasHttpStatusError";
  }
}

interface RawCanvasCourse {
  id: number | string;
  name?: string;
  course_code?: string;
}

interface RawCanvasAssignment {
  id?: number | string;
  name?: string;
  due_at?: string | null;
  html_url?: string;
  course_id?: number | string;
  description?: string | null;
}

interface RawCanvasTodoItem {
  type?: string;
  assignment?: RawCanvasAssignment;
  course_id?: number | string;
  context_name?: string;
  html_url?: string;
}

interface RawCanvasPlannerItem {
  plannable_id?: number | string;
  plannable_type?: string;
  plannable_date?: string | null;
  course_id?: number | string;
  context_name?: string;
  html_url?: string;
  plannable?: {
    id?: number | string;
    title?: string;
    name?: string;
    due_at?: string | null;
    todo_date?: string | null;
  };
  submissions?:
    | false
    | {
        submitted?: boolean;
        graded?: boolean;
        excused?: boolean;
      };
}

interface RawCanvasCalendarEvent {
  id: number | string;
  title?: string;
  start_at?: string | null;
  end_at?: string | null;
  html_url?: string;
  context_code?: string;
  location_name?: string | null;
  description?: string | null;
  type?: string;
  assignment?: RawCanvasAssignment;
}

export interface CanvasApiSyncResult {
  deadlines: DeadlineItem[];
  lessons: TimetableLesson[];
  coursesCount: number;
  skippedArchivedCourses: number;
  morning8amDays: number[];
}

function resolveCanvasBaseUrl(): string {
  const envBase = process.env.CANVAS_API_BASE_URL?.trim();
  if (envBase) {
    return envBase.replace(/\/+$/, "");
  }
  return DEFAULT_CANVAS_BASE_URL;
}

function parseNextLink(linkHeader: string | null, baseUrl: string): string | null {
  if (!linkHeader) return null;
  const baseOrigin = new URL(baseUrl).origin;
  const parts = linkHeader.split(",");
  for (const part of parts) {
    const match = /<([^>]+)>\s*;\s*[^"]*rel\s*=\s*["']?next["']?/i.exec(part.trim());
    if (!match?.[1]) continue;
    try {
      const resolved = new URL(match[1], baseUrl);
      if (resolved.origin === baseOrigin) {
        return resolved.toString();
      }
    } catch {
      continue;
    }
  }
  return null;
}

function buildInitialPageUrl(baseUrl: string, path: string, perPage: number): string {
  const url = new URL(path, baseUrl);
  if (url.origin !== new URL(baseUrl).origin) {
    throw new CanvasUpstreamError();
  }
  if (!url.searchParams.has("per_page")) {
    url.searchParams.set("per_page", String(perPage));
  }
  return url.toString();
}

export async function fetchCanvasPaginated<T>(
  path: string,
  token: string,
  opts: { perPage?: number; maxPages?: number; timeoutMs?: number; tolerate403?: boolean } = {},
): Promise<T[]> {
  const baseUrl = resolveCanvasBaseUrl();
  const perPage = opts.perPage ?? 50;
  const maxPages = opts.maxPages ?? 8;
  const timeoutMs = opts.timeoutMs ?? 10000;

  let nextUrl: string | null = buildInitialPageUrl(baseUrl, path, perPage);
  const collected: T[] = [];

  for (let page = 0; page < maxPages && nextUrl; page++) {
    let res: Response;
    try {
      res = await fetch(nextUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new CanvasUpstreamError();
    }

    if (res.status === 401) {
      throw new CanvasAuthError();
    }
    if (res.status === 403) {
      throw new CanvasHttpStatusError(403, "Canvas course or endpoint forbidden (403)");
    }
    if (!res.ok) {
      throw new CanvasUpstreamError(
        `Canvas 服务器返回异常状态 (${res.status})，可改用 .ics 日历链接导入。 / Canvas returned HTTP ${res.status}.`,
      );
    }

    let payload: unknown;
    try {
      payload = await res.json();
    } catch {
      throw new CanvasUpstreamError(
        "Canvas 返回了无法解析的响应格式。 / Canvas returned an unreadable JSON payload.",
      );
    }

    if (Array.isArray(payload)) {
      collected.push(...(payload as T[]));
    } else {
      break;
    }

    nextUrl = parseNextLink(res.headers.get("link"), baseUrl);
  }

  return collected;
}

function extractCourseCode(rawCode?: string, rawName?: string): string | undefined {
  const combined = `${rawCode || ""} ${rawName || ""}`;
  const match = /\b([A-Z]{2,6}\d{3,5}[A-Z]?)\b/.exec(combined);
  if (match?.[1]) return match[1];
  const cleaned = rawCode?.trim();
  return cleaned && cleaned.length <= 24 ? cleaned : undefined;
}

function parseCourseIdFromContext(contextCode?: string): string | undefined {
  if (!contextCode) return undefined;
  const match = /^course_(\d+)$/.exec(contextCode.trim());
  return match?.[1];
}

function toFullUrl(rawUrl: string | undefined, baseUrl: string): string | undefined {
  if (!rawUrl) return undefined;
  try {
    return new URL(rawUrl, baseUrl).toString();
  } catch {
    return undefined;
  }
}

function formatShanghaiHHmm(iso: string): string {
  const { hour, minute } = getShanghaiHourMinute(iso);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/**
 * Stateless SJTU Canvas REST API sync using user's Bearer token in memory only.
 * Never persists, caches, or logs the token.
 */
export async function syncSjtuCanvasWithToken(
  rawToken: string,
  now = new Date(),
  locale: Locale = "zh",
): Promise<CanvasApiSyncResult> {
  const token = rawToken.trim();
  if (!token) {
    throw new CanvasAuthError();
  }

  const baseUrl = resolveCanvasBaseUrl();
  const nowIso = now.toISOString();
  const startIso = new Date(now.getTime() - 3 * 24 * 3600 * 1000).toISOString();
  const endIso = new Date(now.getTime() + 21 * 24 * 3600 * 1000).toISOString();

  // 1. Active courses (root 401 -> invalid token; network -> 502 upstream)
  const courses = await fetchCanvasPaginated<RawCanvasCourse>(
    "/api/v1/courses?enrollment_state=active",
    token,
    { perPage: 50, maxPages: 8, timeoutMs: 10000 },
  );

  const courseMap = new Map<string, { courseCode?: string; courseName: string }>();
  for (const c of courses) {
    if (c?.id === undefined || c?.id === null) continue;
    const key = String(c.id);
    const courseName = (c.name || c.course_code || `Course ${key}`).trim();
    courseMap.set(key, {
      courseCode: extractCourseCode(c.course_code, courseName),
      courseName,
    });
  }

  // 2. Root user todo (401 -> invalid token)
  const todos = await fetchCanvasPaginated<RawCanvasTodoItem>(
    "/api/v1/users/self/todo",
    token,
    { perPage: 50, maxPages: 6, timeoutMs: 10000 },
  );

  // 3. Planner items (-3d..+21d)
  let plannerItems: RawCanvasPlannerItem[] = [];
  try {
    plannerItems = await fetchCanvasPaginated<RawCanvasPlannerItem>(
      `/api/v1/planner/items?start_date=${encodeURIComponent(startIso)}&end_date=${encodeURIComponent(endIso)}`,
      token,
      { perPage: 50, maxPages: 8, timeoutMs: 10000 },
    );
  } catch (err) {
    if (err instanceof CanvasHttpStatusError && err.status === 403) {
      plannerItems = [];
    } else {
      throw err;
    }
  }

  // 4. Upcoming events
  let upcomingEvents: RawCanvasCalendarEvent[] = [];
  try {
    upcomingEvents = await fetchCanvasPaginated<RawCanvasCalendarEvent>(
      "/api/v1/users/self/upcoming_events",
      token,
      { perPage: 50, maxPages: 6, timeoutMs: 10000 },
    );
  } catch (err) {
    if (err instanceof CanvasHttpStatusError && err.status === 403) {
      upcomingEvents = [];
    } else {
      throw err;
    }
  }

  // 5. Per-course calendar events (up to 20 courses; tolerate 401/403 on archived/locked courses)
  let skippedArchivedCourses = 0;
  const courseEvents: RawCanvasCalendarEvent[] = [];
  const courseIds = Array.from(courseMap.keys()).slice(0, 20);
  for (const cid of courseIds) {
    try {
      const evs = await fetchCanvasPaginated<RawCanvasCalendarEvent>(
        `/api/v1/calendar_events?type=event&start_date=${encodeURIComponent(startIso)}&end_date=${encodeURIComponent(endIso)}&context_codes[]=${encodeURIComponent(`course_${cid}`)}`,
        token,
        { perPage: 50, maxPages: 4, timeoutMs: 10000 },
      );
      courseEvents.push(...evs);
    } catch (err) {
      if (
        err instanceof CanvasAuthError ||
        (err instanceof CanvasHttpStatusError && (err.status === 401 || err.status === 403))
      ) {
        skippedArchivedCourses++;
        continue;
      }
      throw err;
    }
  }

  // Deduplicate & normalize DDLs
  const deadlineMap = new Map<string, DeadlineItem>();

  const upsertDeadline = (item: DeadlineItem) => {
    const key = item.uid || item.id;
    const prev = deadlineMap.get(key);
    if (!prev) {
      deadlineMap.set(key, item);
      return;
    }
    const mergedStatus =
      prev.status === "done" || item.status === "done" ? "done" : prev.status;
    deadlineMap.set(key, {
      ...prev,
      ...item,
      id: prev.id,
      dueAt: item.dueAt ?? prev.dueAt,
      courseCode: item.courseCode ?? prev.courseCode,
      courseName: item.courseName ?? prev.courseName,
      url: item.url ?? prev.url,
      status: mergedStatus,
      delaStatusLabel:
        mergedStatus === "done"
          ? tChoice(locale, "已提交", "Submitted")
          : item.delaStatusLabel ?? prev.delaStatusLabel,
      completedAt:
        mergedStatus === "done" ? item.completedAt ?? prev.completedAt ?? nowIso : undefined,
    });
  };

  for (const p of plannerItems) {
    const pType = (p.plannable_type || "planner").toLowerCase();
    const rawId = p.plannable_id ?? p.plannable?.id;
    if (rawId === undefined || rawId === null) continue;
    if (pType === "calendar_event") continue; // Handled in events/timetable below

    const title = (p.plannable?.title || p.plannable?.name || "").trim();
    if (!title) continue;
    const courseId = p.course_id !== undefined ? String(p.course_id) : undefined;
    const meta = courseId ? courseMap.get(courseId) : undefined;
    const dueRaw = p.plannable?.due_at || p.plannable?.todo_date || p.plannable_date || null;
    const dueMs = dueRaw ? Date.parse(dueRaw) : NaN;
    const sub = p.submissions && typeof p.submissions === "object" ? p.submissions : null;
    const isDone = Boolean(sub?.submitted || sub?.graded || sub?.excused);

    const stableId = `canvas_${pType}_${rawId}`;
    upsertDeadline({
      id: stableId,
      uid: `canvas_api:${pType}:${rawId}`,
      title,
      courseCode: meta?.courseCode,
      courseName: meta?.courseName ?? p.context_name?.trim(),
      dueAt: Number.isFinite(dueMs) ? new Date(dueMs).toISOString() : null,
      url: toFullUrl(p.html_url, baseUrl),
      source: "canvas_api",
      status: isDone ? "done" : "active",
      delaStatusLabel: isDone
        ? tChoice(locale, "已提交", "Submitted")
        : tChoice(locale, "未完成", "Pending"),
      completedAt: isDone ? nowIso : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  for (const td of todos) {
    const asg = td.assignment;
    if (!asg?.id || !asg?.name) continue;
    const courseId =
      asg.course_id !== undefined
        ? String(asg.course_id)
        : td.course_id !== undefined
          ? String(td.course_id)
          : undefined;
    const meta = courseId ? courseMap.get(courseId) : undefined;
    const dueMs = asg.due_at ? Date.parse(asg.due_at) : NaN;
    const stableId = `canvas_assignment_${asg.id}`;

    upsertDeadline({
      id: stableId,
      uid: `canvas_api:assignment:${asg.id}`,
      title: asg.name.trim(),
      courseCode: meta?.courseCode,
      courseName: meta?.courseName ?? td.context_name?.trim(),
      dueAt: Number.isFinite(dueMs) ? new Date(dueMs).toISOString() : null,
      url: toFullUrl(asg.html_url || td.html_url, baseUrl),
      source: "canvas_api",
      status: "active",
      delaStatusLabel: tChoice(locale, "未完成", "Pending"),
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  const allEvents = [...upcomingEvents, ...courseEvents];
  const lessonMap = new Map<string, TimetableLesson>();
  const earlyDaySet = new Set<number>();

  for (const ev of allEvents) {
    const courseId =
      parseCourseIdFromContext(ev.context_code) ??
      (ev.assignment?.course_id !== undefined ? String(ev.assignment.course_id) : undefined);
    const meta = courseId ? courseMap.get(courseId) : undefined;

    if (ev.assignment?.id && ev.assignment.name) {
      const dueMs = ev.assignment.due_at ? Date.parse(ev.assignment.due_at) : NaN;
      upsertDeadline({
        id: `canvas_assignment_${ev.assignment.id}`,
        uid: `canvas_api:assignment:${ev.assignment.id}`,
        title: ev.assignment.name.trim(),
        courseCode: meta?.courseCode,
        courseName: meta?.courseName,
        dueAt: Number.isFinite(dueMs) ? new Date(dueMs).toISOString() : null,
        url: toFullUrl(ev.assignment.html_url || ev.html_url, baseUrl),
        source: "canvas_api",
        status: "active",
        delaStatusLabel: tChoice(locale, "未完成", "Pending"),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      continue;
    }

    const startMs = ev.start_at ? Date.parse(ev.start_at) : NaN;
    const endMs = ev.end_at ? Date.parse(ev.end_at) : NaN;
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      continue;
    }

    const durationMin = Math.round((endMs - startMs) / 60000);
    // Timed class / lab sessions (30..240 min) -> normalize into TimetableLesson
    if (durationMin >= 30 && durationMin <= 240 && ev.title) {
      const { dayOfWeek } = getShanghaiHourMinute(startMs);
      const weekday = dayOfWeek === 0 ? 7 : dayOfWeek;
      const startTime = formatShanghaiHHmm(new Date(startMs).toISOString());
      const endTime = formatShanghaiHHmm(new Date(endMs).toISOString());
      const courseName = meta?.courseName ?? ev.title.trim();
      const courseCode = meta?.courseCode ?? extractCourseCode(undefined, ev.title) ?? "CANVAS";
      const slotKey = `${courseId || courseCode}_${weekday}_${startTime}_${endTime}`;

      if (!lessonMap.has(slotKey)) {
        lessonMap.set(slotKey, {
          id: `canvas_lesson_${slotKey}`,
          semester: "canvas-live",
          courseCode,
          courseName,
          classroom: ev.location_name?.trim() || undefined,
          weekday,
          startPeriod: 1,
          endPeriod: 2,
          periodsText: `${startTime}–${endTime}`,
          startTime,
          endTime,
          weekNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
        });
      }

      if (startTime >= "07:45" && startTime <= "08:30") {
        earlyDaySet.add(dayOfWeek);
      }
    } else if (ev.title && durationMin < 30) {
      // Point-in-time event (deadline/quiz reminder)
      upsertDeadline({
        id: `canvas_event_${ev.id}`,
        uid: `canvas_api:event:${ev.id}`,
        title: ev.title.trim(),
        courseCode: meta?.courseCode,
        courseName: meta?.courseName,
        dueAt: new Date(endMs).toISOString(),
        url: toFullUrl(ev.html_url, baseUrl),
        source: "canvas_api",
        status: "active",
        delaStatusLabel: tChoice(locale, "未完成", "Pending"),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  return {
    deadlines: Array.from(deadlineMap.values()),
    lessons: Array.from(lessonMap.values()).sort((a, b) =>
      a.weekday === b.weekday ? a.startTime.localeCompare(b.startTime) : a.weekday - b.weekday,
    ),
    coursesCount: courses.length,
    skippedArchivedCourses,
    morning8amDays: Array.from(earlyDaySet).sort((a, b) => a - b),
  };
}
