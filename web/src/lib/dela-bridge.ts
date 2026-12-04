import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { tChoice } from "./i18n";
import { getShanghaiHourMinute } from "./sleep-metrics";
import type {
  DeadlineItem,
  DelaPushCourse,
  DelaPushLesson,
  DelaPushPayload,
  DelaPushTodo,
  DelaStatusResponse,
  DelaSyncCounts,
  Locale,
  SleepStoreSnapshot,
  TimetableLesson,
  TomorrowClassAdvice,
  UserProfile,
} from "./types";

const PERIOD_START_TIMES: Record<number, string> = {
  1: "08:00",
  2: "08:55",
  3: "10:00",
  4: "10:55",
  5: "12:55",
  6: "13:50",
  7: "14:00",
  8: "14:55",
  9: "16:00",
  10: "16:55",
  11: "18:00",
  12: "18:55",
  13: "19:50",
};

const PERIOD_END_TIMES: Record<number, string> = {
  1: "08:45",
  2: "09:40",
  3: "10:45",
  4: "11:40",
  5: "13:40",
  6: "14:35",
  7: "14:45",
  8: "15:40",
  9: "16:45",
  10: "17:40",
  11: "18:45",
  12: "19:40",
  13: "20:35",
};

export function resolvePeriodStartTime(period: number): string {
  return PERIOD_START_TIMES[period] ?? `${String(Math.min(22, 7 + period)).padStart(2, "0")}:00`;
}

export function resolvePeriodEndTime(period: number): string {
  return PERIOD_END_TIMES[period] ?? `${String(Math.min(23, 7 + period)).padStart(2, "0")}:45`;
}

export function resolveDelaDbPath(): string {
  return (
    process.env.DELA_DB_PATH?.trim() ||
    path.join(os.homedir(), "Library", "Application Support", "dela", "dela.db")
  );
}

export function extractShortCourseCode(rawCode?: string | null): string | undefined {
  if (!rawCode) return undefined;
  const trimmed = rawCode.trim();
  if (!trimmed) return undefined;
  const match = /\b([A-Z]{2,6}\d{3,5})\b/.exec(trimmed) || /-([A-Z]{2,6}\d{3,5})-/.exec(trimmed);
  if (match) return match[1];
  return trimmed.slice(0, 24);
}

export function delaWeekdayToJsDay(weekday: number): number {
  // Dela: 1=Mon..7=Sun -> JS: 0=Sun..6=Sat
  return weekday === 7 ? 0 : Math.max(0, Math.min(6, weekday));
}

export function jsDayToDelaWeekday(jsDay: number): number {
  return jsDay === 0 ? 7 : jsDay;
}

export function computeMorning8amDays(lessons: TimetableLesson[]): number[] {
  const days = new Set<number>();
  for (const lesson of lessons) {
    if (lesson.startPeriod === 1) {
      days.add(delaWeekdayToJsDay(lesson.weekday));
    }
  }
  return Array.from(days).sort((a, b) => a - b);
}

export function getFirstClassForJsDay(
  lessons: TimetableLesson[],
  jsDay: number,
): TimetableLesson | null {
  const targetWeekday = jsDayToDelaWeekday(jsDay);
  const dayLessons = lessons
    .filter((l) => l.weekday === targetWeekday)
    .sort((a, b) => a.startPeriod - b.startPeriod);
  return dayLessons[0] ?? null;
}

export function getTodayFirstClass(
  lessons: TimetableLesson[],
  now = new Date(),
): TimetableLesson | null {
  if (lessons.length === 0) return null;
  const { dayOfWeek } = getShanghaiHourMinute(now);
  return getFirstClassForJsDay(lessons, dayOfWeek);
}

export function computeTomorrowClassAdvice(
  lessons: TimetableLesson[],
  profile: UserProfile,
  now = new Date(),
  locale: Locale = profile.locale === "en" ? "en" : "zh",
): TomorrowClassAdvice | null {
  if (lessons.length === 0) return null;
  const { dayOfWeek } = getShanghaiHourMinute(now);
  const tomorrowJsDay = (dayOfWeek + 1) % 7;
  const tomorrowWeekday = jsDayToDelaWeekday(tomorrowJsDay);
  const firstClass = getFirstClassForJsDay(lessons, tomorrowJsDay);

  if (!firstClass) {
    return {
      tomorrowWeekday,
      hasEarlyClass: false,
      firstClass: null,
      recommendedBedtime: profile.targetBedtime,
      recommendedWakeTime: profile.wakeTimeTarget,
      headline: tChoice(
        locale,
        "明日无课表早课 · 按目标节律安心入睡",
        "No classes scheduled tomorrow · sleep at your natural target",
      ),
      detail: tChoice(
        locale,
        `明天全天没有已排课程，无需额外早起，守住「${profile.targetBedtime}」左右舒缓入睡即可。`,
        `Your schedule is clear tomorrow—no early rush needed, just wind down calmly around ${profile.targetBedtime}.`,
      ),
    };
  }

  if (firstClass.startPeriod === 1) {
    const recommendedBedtime =
      profile.chronotype === "early"
        ? "23:00"
        : profile.chronotype === "intermediate"
          ? "23:15"
          : "23:30";
    const recommendedWakeTime = "07:05";
    const place = firstClass.classroom
      ? `${firstClass.campus ? `${firstClass.campus} · ` : ""}${firstClass.classroom}`
      : "";

    return {
      tomorrowWeekday,
      hasEarlyClass: true,
      firstClass,
      recommendedBedtime,
      recommendedWakeTime,
      headline: tChoice(
        locale,
        `明日早八：${firstClass.courseName}（${firstClass.startTime}${place ? ` @ ${place}` : ""}）`,
        `8 AM Class Tomorrow: ${firstClass.courseName} (${firstClass.startTime}${place ? ` @ ${place}` : ""})`,
      ),
      detail: tChoice(
        locale,
        `建议 ${recommendedBedtime} 前结束今天任务、${recommendedWakeTime} 起床留足洗漱通勤时间；做不完的部分先停泊给明天，别和早八硬刚。`,
        `Aim to wrap up by ${recommendedBedtime} and wake around ${recommendedWakeTime} for morning prep. Park unfinished work for tomorrow instead of fighting an 8 AM.`,
      ),
    };
  }

  const recommendedWakeTime = firstClass.startPeriod <= 4 ? "08:30" : profile.wakeTimeTarget;
  const place = firstClass.classroom
    ? locale === "en"
      ? ` (${firstClass.classroom})`
      : `（${firstClass.classroom}）`
    : "";

  return {
    tomorrowWeekday,
    hasEarlyClass: false,
    firstClass,
    recommendedBedtime: profile.targetBedtime,
    recommendedWakeTime,
    headline: tChoice(
      locale,
      `明日无早八 · 首节 ${firstClass.startTime} ${firstClass.courseName}${place}`,
      `No 8 AM tomorrow · First class ${firstClass.startTime} ${firstClass.courseName}${place}`,
    ),
    detail: tChoice(
      locale,
      `明天不用赶 08:00 早课，按自己的目标时间「${profile.targetBedtime}」从容收尾，明早 ${recommendedWakeTime} 左右起床精神刚好。`,
      `No 8:00 AM rush tomorrow—wind down gently near ${profile.targetBedtime} and wake refreshed around ${recommendedWakeTime}.`,
    ),
  };
}

interface RawDelaExtraction {
  semester: string | null;
  timetableSyncedAt: string | null;
  courses: DelaPushCourse[];
  todos: DelaPushTodo[];
  lessons: DelaPushLesson[];
}

function safeParseWeekNumbers(raw: unknown): number[] {
  if (Array.isArray(raw)) {
    return raw.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(Number).filter((n) => Number.isInteger(n) && n > 0);
      }
    } catch {
      return [];
    }
  }
  return [];
}

interface SqliteStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
}

interface SqliteDatabase {
  prepare(sql: string): SqliteStatement;
  close(): void;
}

const require = createRequire(import.meta.url);

/**
 * Strictly READ-ONLY extraction from local Dela SQLite DB.
 * Reads ONLY `timetable_sync`, `timetable_lessons`, `canvas_courses`, and `todo_items`.
 */
export function readLocalDelaDatabase(): RawDelaExtraction | null {
  if (process.env.VERCEL === "1" && !process.env.DELA_DB_PATH) {
    return null;
  }

  const dbPath = resolveDelaDbPath();
  if (!existsSync(/*turbopackIgnore: true*/ dbPath)) {
    return null;
  }

  let db: SqliteDatabase | null = null;
  try {
    const sqlite = require("node:sqlite") as {
      DatabaseSync: new (path: string, options?: { readOnly?: boolean }) => SqliteDatabase;
    };
    db = new sqlite.DatabaseSync(dbPath, { readOnly: true });

    const syncRow = db
      .prepare(
        "SELECT semester, last_synced_at, semester_start FROM timetable_sync ORDER BY last_synced_at DESC LIMIT 1",
      )
      .get() as { semester?: string; last_synced_at?: string } | undefined;

    const lessonRows = db
      .prepare(
        "SELECT id, semester, course_code, course_name, classroom, campus, weekday, start_period, end_period, periods_text, week_numbers FROM timetable_lessons",
      )
      .all() as Array<{
      id: number | string;
      semester: string;
      course_code: string;
      course_name: string;
      classroom?: string | null;
      campus?: string | null;
      weekday: number;
      start_period: number;
      end_period: number;
      periods_text?: string | null;
      week_numbers?: string | null;
    }>;

    const courseRows = db
      .prepare("SELECT id, data FROM canvas_courses")
      .all() as Array<{ id: number | string; data: string }>;

    const todoRows = db
      .prepare("SELECT id, owner, data FROM todo_items")
      .all() as Array<{ id: string; owner?: string; data: string }>;

    const courses: DelaPushCourse[] = courseRows.map((row) => {
      try {
        const d = JSON.parse(row.data) as {
          id?: number | string;
          name?: string;
          code?: string;
          term?: string;
          archived?: boolean;
        };
        return {
          id: d.id ?? row.id,
          name: d.name,
          code: d.code,
          term: d.term,
          archived: d.archived,
        };
      } catch {
        return { id: row.id };
      }
    });

    const todos: DelaPushTodo[] = [];
    for (const row of todoRows) {
      try {
        const d = JSON.parse(row.data) as {
          id?: string;
          title?: string;
          time?: { kind?: string; at?: string } | null;
          status?: string;
          statusLabel?: string;
          completedAt?: string | null;
          url?: string | null;
          source?: string;
          group?: { id?: string | number; label?: string } | null;
        };
        todos.push({
          id: d.id || row.id,
          title: d.title || "未命名任务",
          dueAt: d.time?.at ?? null,
          status: d.status || "open",
          statusLabel: d.statusLabel,
          completedAt: d.completedAt ?? null,
          url: d.url ?? null,
          source: d.source || "canvas",
          groupId: d.group?.id != null ? String(d.group.id) : null,
          groupLabel: d.group?.label ?? null,
        });
      } catch {
        // skip malformed JSON row
      }
    }

    const lessons: DelaPushLesson[] = lessonRows.map((row) => ({
      id: row.id,
      semester: row.semester,
      courseCode: row.course_code,
      courseName: row.course_name,
      classroom: row.classroom ?? null,
      campus: row.campus ?? null,
      weekday: Number(row.weekday),
      startPeriod: Number(row.start_period),
      endPeriod: Number(row.end_period),
      periodsText: row.periods_text ?? `${row.start_period}-${row.end_period}节`,
      weekNumbers: safeParseWeekNumbers(row.week_numbers),
    }));

    return {
      semester: syncRow?.semester ?? lessons[0]?.semester ?? null,
      timetableSyncedAt: syncRow?.last_synced_at ?? null,
      courses,
      todos,
      lessons,
    };
  } catch (err) {
    console.warn("[dela-bridge] Read-only dela.db probe failed:", err);
    return null;
  } finally {
    db?.close();
  }
}

export function normalizeDelaPayload(
  raw: DelaPushPayload,
  now = new Date(),
): {
  semester: string | null;
  deadlines: DeadlineItem[];
  lessons: TimetableLesson[];
  morning8amDays: number[];
  counts: DelaSyncCounts;
} {
  const courses = Array.isArray(raw.courses) ? raw.courses : [];
  const todos = Array.isArray(raw.todos) ? raw.todos : [];
  const rawLessons = Array.isArray(raw.lessons) ? raw.lessons : [];

  const courseMap = new Map<string, DelaPushCourse>();
  for (const c of courses) {
    courseMap.set(String(c.id), c);
  }

  const nowIso = now.toISOString();
  let openCanvasDdls = 0;
  let doneCanvasDdls = 0;

  const deadlines: DeadlineItem[] = todos.map((t) => {
    const course = t.groupId ? courseMap.get(String(t.groupId)) : undefined;
    const isCanvas = t.source === "canvas" || String(t.id).startsWith("canvas:");
    const isDone = t.status === "done";
    if (isDone) doneCanvasDdls++;
    else openCanvasDdls++;

    let dueAt: string | null = null;
    if (t.dueAt) {
      const parsed = Date.parse(t.dueAt);
      dueAt = Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
    }

    return {
      id: `dela_${randomUUID().slice(0, 8)}`,
      uid: String(t.id),
      title: (t.title || "未命名任务").trim().slice(0, 180),
      courseCode: extractShortCourseCode(course?.code) || undefined,
      courseName: course?.name || t.groupLabel || undefined,
      dueAt,
      url: t.url || undefined,
      source: isCanvas ? "dela_canvas" : "dela_todo",
      status: isDone ? "done" : "active",
      delaStatusLabel: t.statusLabel || (isDone ? "已完成" : "未完成"),
      completedAt: isDone ? t.completedAt || nowIso : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  const semester = raw.semester ?? rawLessons[0]?.semester ?? null;

  const lessons: TimetableLesson[] = rawLessons
    .filter(
      (l) =>
        Number.isInteger(Number(l.weekday)) &&
        Number.isInteger(Number(l.startPeriod)) &&
        Number.isInteger(Number(l.endPeriod)),
    )
    .map((l, idx) => {
      const startPeriod = Number(l.startPeriod);
      const endPeriod = Number(l.endPeriod);
      const weekday = Number(l.weekday);
      return {
        id: `lesson_${l.id ?? idx + 1}`,
        semester: l.semester || semester || "当前学期",
        courseCode: l.courseCode || "",
        courseName: l.courseName || "未命名课程",
        classroom: l.classroom || undefined,
        campus: l.campus || undefined,
        weekday,
        startPeriod,
        endPeriod,
        periodsText: l.periodsText || `${startPeriod}-${endPeriod}节`,
        startTime: resolvePeriodStartTime(startPeriod),
        endTime: resolvePeriodEndTime(endPeriod),
        weekNumbers: Array.isArray(l.weekNumbers)
          ? l.weekNumbers.map(Number).filter((n) => Number.isInteger(n) && n > 0)
          : [],
      };
    });

  const morning8amDays = computeMorning8amDays(lessons);

  return {
    semester,
    deadlines,
    lessons,
    morning8amDays,
    counts: {
      courses: courses.length,
      totalTodos: todos.length,
      openCanvasDdls,
      doneCanvasDdls,
      lessons: lessons.length,
    },
  };
}

export function buildDelaStatus(
  snapshot: SleepStoreSnapshot,
  now = new Date(),
  locale: Locale = snapshot.profile.locale === "en" ? "en" : "zh",
): DelaStatusResponse {
  const localRaw = readLocalDelaDatabase();
  if (localRaw) {
    const normalized = normalizeDelaPayload(localRaw, now);
    const tomorrowClassAdvice = computeTomorrowClassAdvice(
      normalized.lessons,
      snapshot.profile,
      now,
      locale,
    );
    return {
      available: true,
      sourceMode: "local_db",
      lastSyncedAt: snapshot.profile.delaLastSyncedAt ?? localRaw.timetableSyncedAt ?? null,
      semester: normalized.semester ?? snapshot.profile.delaSemester ?? null,
      counts: normalized.counts,
      morning8amDays: normalized.morning8amDays,
      tomorrowClassAdvice,
      lessons: normalized.lessons,
    };
  }

  // Fallback to previously pushed Dela data stored in snapshot (e.g. cloud deployment)
  const delaDeadlines = snapshot.deadlines.filter(
    (d) => d.source === "dela_canvas" || d.source === "dela_todo",
  );
  const lessons = snapshot.timetableLessons ?? [];
  const hasPushedData =
    Boolean(snapshot.profile.delaLastSyncedAt) || delaDeadlines.length > 0 || lessons.length > 0;

  if (hasPushedData) {
    const morning8amDays =
      lessons.length > 0 ? computeMorning8amDays(lessons) : snapshot.profile.morning8amDays;
    const openCanvasDdls = delaDeadlines.filter((d) => d.status !== "done").length;
    const doneCanvasDdls = delaDeadlines.filter((d) => d.status === "done").length;
    const courseNames = new Set(
      delaDeadlines.map((d) => d.courseName || d.courseCode).filter(Boolean),
    );
    return {
      available: true,
      sourceMode: "pushed",
      lastSyncedAt: snapshot.profile.delaLastSyncedAt ?? null,
      semester: snapshot.profile.delaSemester ?? lessons[0]?.semester ?? null,
      counts: {
        courses: courseNames.size,
        totalTodos: delaDeadlines.length,
        openCanvasDdls,
        doneCanvasDdls,
        lessons: lessons.length,
      },
      morning8amDays,
      tomorrowClassAdvice: computeTomorrowClassAdvice(lessons, snapshot.profile, now, locale),
      lessons,
    };
  }

  return {
    available: false,
    sourceMode: "unavailable",
    lastSyncedAt: null,
    semester: null,
    counts: {
      courses: 0,
      totalTodos: 0,
      openCanvasDdls: 0,
      doneCanvasDdls: 0,
      lessons: 0,
    },
    morning8amDays: snapshot.profile.morning8amDays,
    tomorrowClassAdvice: null,
    lessons: [],
  };
}
