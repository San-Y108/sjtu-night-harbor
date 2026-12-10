import { isCourse } from "./campus-todos";
import { addDaysDateKey, shanghaiDateKey } from "./early-classes";
import { needsReview } from "./import-review";
import type { AppDdlItem } from "./types";

const STRICT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type DdlSectionKey =
  | "needsReview"
  | "today"
  | "nextTwoDays"
  | "nextWeek"
  | "later"
  | "overdue"
  | "undated"
  | "completed";

export interface PartitionedDdlSections {
  needsReview: AppDdlItem[];
  today: AppDdlItem[];
  nextTwoDays: AppDdlItem[];
  nextWeek: AppDdlItem[];
  later: AppDdlItem[];
  overdue: AppDdlItem[];
  undated: AppDdlItem[];
  completed: AppDdlItem[];
}

export const DDL_SECTION_META: ReadonlyArray<{
  key: DdlSectionKey;
  label: string;
}> = [
  { key: "needsReview", label: "导入待核对" },
  { key: "today", label: "今天" },
  { key: "nextTwoDays", label: "未来两天" },
  { key: "nextWeek", label: "未来一周" },
  { key: "later", label: "更远一些" },
  { key: "overdue", label: "之前未完成" },
  { key: "undated", label: "时间待确认" },
  { key: "completed", label: "已完成" },
] as const;

export function isScheduledForToday(
  item: Pick<AppDdlItem, "scheduledToday" | "scheduledForDate">,
  todayDateKey: string,
): boolean {
  return (
    item.scheduledForDate === todayDateKey ||
    Boolean(item.scheduledToday && !item.scheduledForDate)
  );
}

function resolveDueDateKey(item: AppDdlItem): string | null {
  if (typeof item.dueAt === "string" && item.dueAt.trim()) {
    const ms = Date.parse(item.dueAt);
    if (Number.isFinite(ms)) {
      return shanghaiDateKey(new Date(ms));
    }
  }
  if (typeof item.startsAt === "string" && item.startsAt.trim()) {
    const ms = Date.parse(item.startsAt);
    if (Number.isFinite(ms)) {
      return shanghaiDateKey(new Date(ms));
    }
  }
  if (typeof item.eventDate === "string" && STRICT_DATE_RE.test(item.eventDate.trim())) {
    return item.eventDate.trim();
  }
  return null;
}

function sortTimestampMs(item: AppDdlItem): number {
  for (const raw of [item.dueAt, item.startsAt]) {
    if (typeof raw === "string" && raw.trim()) {
      const ms = Date.parse(raw);
      if (Number.isFinite(ms)) return ms;
    }
  }
  if (typeof item.eventDate === "string" && STRICT_DATE_RE.test(item.eventDate.trim())) {
    const ms = Date.parse(`${item.eventDate.trim()}T23:59:59+08:00`);
    if (Number.isFinite(ms)) return ms;
  }
  return Number.MAX_SAFE_INTEGER;
}

/**
 * Partition visible (non-hidden, non-course) DDL items into 8 strictly disjoint arrays.
 */
export function partitionDdlSections(
  items: AppDdlItem[],
  now: Date = new Date(),
): PartitionedDdlSections {
  const safeNow = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  const todayKey = shanghaiDateKey(safeNow);
  const plus2Key = addDaysDateKey(todayKey, 2);
  const plus7Key = addDaysDateKey(todayKey, 7);

  const sections: PartitionedDdlSections = {
    needsReview: [],
    today: [],
    nextTwoDays: [],
    nextWeek: [],
    later: [],
    overdue: [],
    undated: [],
    completed: [],
  };

  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item.id !== "string" || !item.id || seen.has(item.id)) {
      continue;
    }
    if (item.hidden || item.sourceMissing === true || isCourse(item)) {
      continue;
    }
    seen.add(item.id);

    const completed = item.completed === true;
    if (completed) {
      sections.completed.push(item);
      continue;
    }

    if (needsReview(item)) {
      sections.needsReview.push(item);
      continue;
    }

    const scheduledToday = isScheduledForToday(item, todayKey);
    const dueDateKey = resolveDueDateKey(item);

    if (scheduledToday || dueDateKey === todayKey) {
      sections.today.push(item);
    } else if (!dueDateKey) {
      sections.undated.push(item);
    } else if (dueDateKey < todayKey) {
      sections.overdue.push(item);
    } else if (dueDateKey <= plus2Key) {
      sections.nextTwoDays.push(item);
    } else if (dueDateKey <= plus7Key) {
      sections.nextWeek.push(item);
    } else {
      sections.later.push(item);
    }
  }

  const ascSort = (a: AppDdlItem, b: AppDdlItem) => {
    const diff = sortTimestampMs(a) - sortTimestampMs(b);
    if (diff !== 0) return diff;
    return a.title.localeCompare(b.title);
  };

  sections.needsReview.sort(ascSort);
  sections.today.sort(ascSort);
  sections.nextTwoDays.sort(ascSort);
  sections.nextWeek.sort(ascSort);
  sections.later.sort(ascSort);
  sections.undated.sort((a, b) => a.title.localeCompare(b.title));
  sections.overdue.sort((a, b) => sortTimestampMs(b) - sortTimestampMs(a));
  sections.completed.sort((a, b) =>
    (b.completedAt || b.dueAt || "").localeCompare(a.completedAt || a.dueAt || ""),
  );

  return sections;
}
