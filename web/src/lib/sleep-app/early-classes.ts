import { isCourse } from "./campus-todos";
import type { CampusEvent, SleepAppState } from "./types";

const SHANGHAI_OFFSET_MS = 8 * 3_600_000;
const DAY_MS = 24 * 3_600_000;
const STRICT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STRICT_TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Format a Date into YYYY-MM-DD in Asia/Shanghai (UTC+8, no DST).
 */
export function shanghaiDateKey(date: Date = new Date()): string {
  const safe = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
  const shifted = new Date(safe.getTime() + SHANGHAI_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth() + 1;
  const d = shifted.getUTCDate();
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/**
 * Shift a YYYY-MM-DD date key by `days` calendar days in Asia/Shanghai.
 */
export function addDaysDateKey(dateKey: string, days: number): string {
  const baseMs = STRICT_DATE_RE.test(dateKey)
    ? Date.parse(`${dateKey}T12:00:00+08:00`)
    : Date.now();
  const safeBase = Number.isFinite(baseMs) ? baseMs : Date.now();
  const safeDays = typeof days === "number" && Number.isFinite(days) ? Math.trunc(days) : 0;
  return shanghaiDateKey(new Date(safeBase + safeDays * DAY_MS));
}

function isoWeekdayForDateKey(dateKey: string): number | null {
  if (!STRICT_DATE_RE.test(dateKey)) return null;
  const ms = Date.parse(`${dateKey}T12:00:00+08:00`);
  if (!Number.isFinite(ms)) return null;
  const shifted = new Date(ms + SHANGHAI_OFFSET_MS);
  const dow = shifted.getUTCDay(); // 0=Sun..6=Sat
  return dow === 0 ? 7 : dow; // 1=Mon..7=Sun
}

export function resolveEventStartMinutes(event: CampusEvent): number | null {
  if (typeof event.startTime === "string") {
    const match = STRICT_TIME_RE.exec(event.startTime.trim());
    if (match) {
      return Number(match[1]) * 60 + Number(match[2]);
    }
  }
  if (typeof event.startsAt === "string" && event.startsAt.trim()) {
    const ms = Date.parse(event.startsAt);
    if (Number.isFinite(ms)) {
      const shifted = new Date(ms + SHANGHAI_OFFSET_MS);
      return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
    }
  }
  return null;
}

export function formatEventStartHHmm(event: CampusEvent): string {
  const mins = resolveEventStartMinutes(event);
  if (mins === null) return "";
  const hh = Math.floor(mins / 60);
  const mm = mins % 60;
  return `${pad2(hh)}:${pad2(mm)}`;
}

/**
 * Parse week specifications from either numeric arrays or CampusData week strings
 * such as "1-16", "1-8,10-16", "1-15(单)", "2-16(双)".
 * Returns null when no week constraint is specified (empty/absent).
 */
export function parseWeekNumbers(weeks: number[] | string | undefined): number[] | null {
  if (Array.isArray(weeks)) {
    if (weeks.length === 0) return null;
    const out: number[] = [];
    for (const n of weeks) {
      if (typeof n === "number" && Number.isFinite(n)) {
        const v = Math.trunc(n);
        if (v >= 1 && v <= 40 && !out.includes(v)) {
          out.push(v);
        }
      }
    }
    return out;
  }

  if (typeof weeks === "string") {
    const trimmed = weeks.trim();
    if (!trimmed) return null;
    const set = new Set<number>();
    for (const part of trimmed.split(/[,，、;；]+/)) {
      const odd = part.includes("单");
      const even = part.includes("双");
      const rangeRe = /(\d+)(?:\s*[-~～—]\s*(\d+))?/g;
      let match: RegExpExecArray | null;
      while ((match = rangeRe.exec(part)) !== null) {
        const from = Number(match[1]);
        const to = match[2] !== undefined ? Number(match[2]) : from;
        if (!Number.isFinite(from) || !Number.isFinite(to) || to < from || to - from > 100) {
          continue;
        }
        for (let n = from; n <= to; n += 1) {
          if (n >= 1 && n <= 40 && (!odd || n % 2 === 1) && (!even || n % 2 === 0)) {
            set.add(n);
          }
        }
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  return null;
}

function matchesCourseDate(
  event: CampusEvent,
  dateKey: string,
  termStartDate?: string,
): boolean {
  const explicitDate = (event.eventDate || event.date || "").trim();
  if (explicitDate && STRICT_DATE_RE.test(explicitDate)) {
    return explicitDate === dateKey;
  }

  const targetDow =
    typeof event.dayOfWeek === "number" && Number.isFinite(event.dayOfWeek)
      ? event.dayOfWeek === 0
        ? 7
        : Math.trunc(event.dayOfWeek)
      : typeof event.weekday === "number" && Number.isFinite(event.weekday)
        ? Math.trunc(event.weekday)
        : null;

  if (targetDow !== null) {
    if (targetDow < 1 || targetDow > 7) return false;
    const dateDow = isoWeekdayForDateKey(dateKey);
    if (dateDow !== targetDow) return false;

    const parsedWeeks = parseWeekNumbers(event.weeks);
    if (parsedWeeks !== null) {
      const cleanTermStart = typeof termStartDate === "string" ? termStartDate.trim() : "";
      if (STRICT_DATE_RE.test(cleanTermStart)) {
        const termMs = Date.parse(`${cleanTermStart}T12:00:00+08:00`);
        const targetMs = Date.parse(`${dateKey}T12:00:00+08:00`);
        if (!Number.isFinite(termMs) || !Number.isFinite(targetMs)) return false;
        const diffDays = Math.round((targetMs - termMs) / DAY_MS);
        if (diffDays < 0) return false;
        const weekNum = Math.floor(diffDays / 7) + 1;
        return parsedWeeks.includes(weekNum);
      }
      if (typeof event.startsAt === "string" && Number.isFinite(Date.parse(event.startsAt))) {
        return shanghaiDateKey(new Date(event.startsAt)) === dateKey;
      }
      return false;
    }

    return true;
  }

  if (typeof event.startsAt === "string" && event.startsAt.trim()) {
    const ms = Date.parse(event.startsAt);
    if (Number.isFinite(ms)) {
      return shanghaiDateKey(new Date(ms)) === dateKey;
    }
  }

  return false;
}

function isActiveEarlyCourse(event: CampusEvent): boolean {
  if (!event || !isCourse(event)) return false;
  if (
    event.hidden ||
    event.completed ||
    event.sourceMissing ||
    event.userMuted ||
    event.status === "cancelled"
  ) {
    return false;
  }
  const startMin = resolveEventStartMinutes(event);
  return startMin !== null && startMin >= 0 && startMin < 9 * 60;
}

/**
 * Return all active early-morning courses (< 09:00 Asia/Shanghai) on `dateKey` (YYYY-MM-DD),
 * supporting both dated course instances (`eventDate`/`startsAt`) and recurring weekly courses
 * (`kind === "course"`, `dayOfWeek` 1..7, `weeks` resolved against `campusTerm.termStartDate`).
 */
export function earlyClassesForDate(
  state: Pick<SleepAppState, "campusEvents" | "campusTerm">,
  dateKey: string,
): CampusEvent[] {
  if (!STRICT_DATE_RE.test(dateKey)) return [];
  const raw = Array.isArray(state.campusEvents) ? state.campusEvents : [];
  const termStartDate = state.campusTerm?.termStartDate;
  const seen = new Set<string>();
  const matched: CampusEvent[] = [];

  for (const ev of raw) {
    if (!ev || typeof ev.id !== "string" || !ev.id || seen.has(ev.id)) continue;
    if (!isActiveEarlyCourse(ev)) continue;
    if (!matchesCourseDate(ev, dateKey, termStartDate)) continue;
    seen.add(ev.id);
    matched.push(ev);
  }

  matched.sort((a, b) => {
    const am = resolveEventStartMinutes(a) ?? 9999;
    const bm = resolveEventStartMinutes(b) ?? 9999;
    if (am !== bm) return am - bm;
    return (a.title || "").localeCompare(b.title || "");
  });

  return matched;
}

/**
 * Return the earliest morning class (< 09:00) for the upcoming morning relative to `now`.
 * Respects the 05:00 Asia/Shanghai sleep-cycle cutoff so 00:00-04:59 checks the imminent
 * same-day morning rather than skipping a day ahead.
 */
export function tomorrowEarlyClass(
  state: Pick<SleepAppState, "campusEvents" | "campusTerm">,
  now: Date = new Date(),
): CampusEvent | null {
  const safeNow = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  const sleepCycleDate = shanghaiDateKey(new Date(safeNow.getTime() - 5 * 3_600_000));
  const upcomingMorningKey = addDaysDateKey(sleepCycleDate, 1);
  return earlyClassesForDate(state, upcomingMorningKey)[0] ?? null;
}

/**
 * Format a calm, zero-U+00B7 summary string for an early class.
 */
export function formatEarlyClassSummary(event: CampusEvent): string {
  const hhmm = formatEventStartHHmm(event) || "08:00";
  const title = (event.title || "早课").trim();
  const location = (event.location || "").trim();
  return location ? `${hhmm} ${title}（${location}）` : `${hhmm} ${title}`;
}
