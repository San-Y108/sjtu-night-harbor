import type { AppDdlItem, CampusEvent, DdlSource, SleepAppState } from "./types";

const COURSE_ID_RE = /^course-(?:pattern-)?/;

export function isCourse(
  item: Partial<Pick<CampusEvent, "id" | "kind" | "origin" | "campusOrigin">> | null | undefined,
): boolean {
  if (!item) return false;
  return (
    item.kind === "course" ||
    item.kind === "class" ||
    item.origin === "courses" ||
    item.campusOrigin === "courses" ||
    COURSE_ID_RE.test(item.id || "")
  );
}

function inferCampusSource(ev: CampusEvent): DdlSource {
  if (ev.source) return ev.source;
  const origin = (ev.campusOrigin || ev.origin || "").toLowerCase();
  if (origin === "chaoxing") return "chaoxing";
  return "sjtu";
}

function normalizeCampusEventToTodo(ev: CampusEvent): AppDdlItem {
  const source = inferCampusSource(ev);
  const dueAt = (ev.dueAt || ev.startsAt || "").trim();
  const eventDate = (ev.eventDate || ev.date || "").trim() || undefined;
  const defaultGroup =
    source === "chaoxing"
      ? "超星学习通"
      : ev.kind === "venue" || ev.kind === "reservation" || ev.origin === "venues"
        ? "交大体育场馆"
        : ev.kind === "exam" || ev.origin === "exams"
          ? "学在交大考试"
          : "交大校园";
  const courseOrGroup =
    (ev.courseOrGroup || "").trim() || (ev.location || "").trim() || defaultGroup;

  return {
    ...ev,
    id: ev.id,
    title: (ev.title || "").trim(),
    courseOrGroup,
    dueAt,
    source,
    completed: Boolean(ev.completed),
    completedAt: ev.completedAt ?? null,
    scheduledToday: Boolean(ev.scheduledToday),
    eventDate,
    campusItem: true,
  };
}

/**
 * Merge manual/Canvas ddlItems with non-course, non-hidden campusEvents.
 * Deduplicates by `id`, preferring the `ddlItems` entry when duplicated
 * while preserving `campusItem: true` when the id comes from campus sync.
 */
export function mergeCampusTodos(state: Pick<SleepAppState, "ddlItems" | "campusEvents">): AppDdlItem[] {
  const campusIds = new Set<string>();
  const rawCampus = Array.isArray(state.campusEvents) ? state.campusEvents : [];
  for (const ev of rawCampus) {
    if (ev && typeof ev.id === "string" && ev.id) {
      campusIds.add(ev.id);
    }
  }

  const seen = new Set<string>();
  const merged: AppDdlItem[] = [];

  const rawDdl = Array.isArray(state.ddlItems) ? state.ddlItems : [];
  for (const item of rawDdl) {
    if (!item || typeof item.id !== "string" || !item.id || seen.has(item.id)) {
      continue;
    }
    if (item.sourceMissing === true) {
      seen.add(item.id);
      continue;
    }
    seen.add(item.id);
    if (campusIds.has(item.id) && item.campusItem !== true) {
      merged.push({ ...item, campusItem: true });
    } else {
      merged.push(item);
    }
  }

  for (const ev of rawCampus) {
    if (!ev || typeof ev.id !== "string" || !ev.id || seen.has(itemId(ev))) {
      continue;
    }
    if (ev.hidden || ev.sourceMissing === true || ev.status === "cancelled" || isCourse(ev)) {
      continue;
    }
    seen.add(ev.id);
    merged.push(normalizeCampusEventToTodo(ev));
  }

  return merged;
}
