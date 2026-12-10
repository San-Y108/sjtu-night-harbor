import { shanghaiDateKey } from "./early-classes";
import type {
  AppDdlItem,
  CampusEvent,
  ReviewDetails,
  ReviewImportPatch,
} from "./types";

const SHANGHAI_OFFSET_MS = 8 * 3_600_000;
const STRICT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STRICT_TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

type ReviewableItem = Partial<AppDdlItem> & Partial<CampusEvent>;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatShanghaiDateTime(iso?: string | null): string {
  if (!iso || typeof iso !== "string") return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const shifted = new Date(ms + SHANGHAI_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = pad2(shifted.getUTCMonth() + 1);
  const d = pad2(shifted.getUTCDate());
  const hh = pad2(shifted.getUTCHours());
  const mm = pad2(shifted.getUTCMinutes());
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function toShanghaiDateInput(iso?: string | null, fallbackDate?: string): string {
  if (iso && typeof iso === "string") {
    const ms = Date.parse(iso);
    if (Number.isFinite(ms)) {
      return shanghaiDateKey(new Date(ms));
    }
  }
  if (fallbackDate && STRICT_DATE_RE.test(fallbackDate.trim())) {
    return fallbackDate.trim();
  }
  return "";
}

export function toShanghaiTimeInput(iso?: string | null): string {
  if (!iso || typeof iso === "string") {
    if (!iso) return "";
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return "";
    const shifted = new Date(ms + SHANGHAI_OFFSET_MS);
    return `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`;
  }
  return "";
}

export function combineShanghaiDateTimeToIso(dateStr: string, timeStr: string): string | null {
  const cleanDate = dateStr.trim();
  const cleanTime = timeStr.trim();
  if (!STRICT_DATE_RE.test(cleanDate) || !STRICT_TIME_RE.test(cleanTime)) {
    return null;
  }
  const ms = Date.parse(`${cleanDate}T${cleanTime}:00+08:00`);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export function isRangedCampusItem(item: ReviewableItem | null | undefined): boolean {
  if (!item) return false;
  return item.kind === "exam" || item.kind === "venue" || item.kind === "reservation";
}

/**
 * Deterministic fingerprint of upstream scraped fields so upstream edits can re-trigger review.
 */
export function importedSnapshotKey(item: ReviewableItem | null | undefined): string {
  if (!item) return "";
  return [
    (item.title || "").trim(),
    (item.courseOrGroup || "").trim(),
    (item.dueAt || "").trim(),
    (item.startsAt || "").trim(),
    (item.endsAt || "").trim(),
    (item.eventDate || item.date || "").trim(),
    (item.location || "").trim(),
  ].join("|");
}

/**
 * Gate preventing unverified campus scrapes from triggering reminders, DDL panic, or auto-parking.
 * Manual / Canvas items without `reviewRequired` or `reviewSource` always return `false`.
 */
export function needsReview(item: ReviewableItem | null | undefined): boolean {
  if (!item) return false;
  if (item.reviewRequired === true) return true;
  const reviewSource = typeof item.reviewSource === "string" ? item.reviewSource.trim() : "";
  if (!reviewSource) return false;
  const isCampusImported = Boolean(
    item.campusItem || item.source === "chaoxing" || item.source === "sjtu",
  );
  if (isCampusImported && item.reviewedSource !== reviewSource) {
    return true;
  }
  if (!item.reviewedAt) {
    return true;
  }
  if (item.reviewedSource !== reviewSource) {
    return true;
  }
  return false;
}

function normalizeReviewEditsCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.floor(value));
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.keys(value as Record<string, unknown>).length > 0 ? 1 : 0;
  }
  return 0;
}

/**
 * Apply user edits to an imported item and mark it verified against its current upstream snapshot.
 */
export function markItemReviewed<T extends AppDdlItem | CampusEvent>(
  item: T,
  patch: ReviewImportPatch = {},
  nowIso: string = new Date().toISOString(),
): T {
  const updated: T = { ...item };

  if (typeof patch.title === "string") {
    const cleanTitle = patch.title.trim().slice(0, 140);
    if (cleanTitle) {
      updated.title = cleanTitle;
    }
  }
  if (typeof patch.courseOrGroup === "string") {
    const cleanGroup = patch.courseOrGroup.trim().slice(0, 64);
    if (cleanGroup) {
      updated.courseOrGroup = cleanGroup;
    }
  }
  if (typeof patch.location === "string") {
    const cleanLoc = patch.location.trim().slice(0, 120);
    updated.location = cleanLoc || undefined;
  }

  if (patch.clearDue) {
    updated.dueAt = "";
    updated.startsAt = undefined;
    updated.endsAt = undefined;
    updated.eventDate = undefined;
  } else {
    if (typeof patch.startsAt === "string") {
      const ms = Date.parse(patch.startsAt);
      if (Number.isFinite(ms)) {
        const iso = new Date(ms).toISOString();
        updated.startsAt = iso;
        updated.eventDate = shanghaiDateKey(new Date(ms));
        if (patch.dueAt === undefined) {
          updated.dueAt = iso;
        }
      }
    }
    if (typeof patch.endsAt === "string") {
      const ms = Date.parse(patch.endsAt);
      if (Number.isFinite(ms)) {
        updated.endsAt = new Date(ms).toISOString();
      }
    }
    if (typeof patch.dueAt === "string") {
      const trimmed = patch.dueAt.trim();
      if (!trimmed) {
        updated.dueAt = "";
      } else {
        const ms = Date.parse(trimmed);
        if (Number.isFinite(ms)) {
          const iso = new Date(ms).toISOString();
          updated.dueAt = iso;
          if (!updated.eventDate && isRangedCampusItem(updated)) {
            updated.eventDate = shanghaiDateKey(new Date(ms));
          }
        }
      }
    }
  }

  const upstreamSource =
    typeof item.reviewSource === "string" && item.reviewSource.trim()
      ? item.reviewSource.trim()
      : "";

  updated.reviewRequired = false;
  updated.reviewedSource = upstreamSource || importedSnapshotKey(updated);
  updated.reviewedAt = nowIso;
  updated.reviewEdits = normalizeReviewEditsCount(item.reviewEdits) + 1;

  return updated;
}

function resolveSourceLabel(item: ReviewableItem): string {
  if (item.source === "chaoxing" || item.origin === "chaoxing" || item.campusOrigin === "chaoxing") {
    return "超星学习通";
  }
  if (item.kind === "venue" || item.kind === "reservation" || item.origin === "venues") {
    return "交大体育场馆";
  }
  if (item.source === "sjtu" || item.campusItem) {
    return "学在交大";
  }
  if (item.source === "canvas") return "Canvas";
  if (item.source === "apple") return "苹果提醒";
  if (item.source === "xiaomi") return "小米待办";
  if (item.source === "huawei") return "华为备忘";
  return "手动添加";
}

function resolveKindLabel(item: ReviewableItem): string {
  if (item.kind === "exam") return "考试";
  if (item.kind === "venue" || item.kind === "reservation") return "场馆预约";
  if (item.kind === "course" || item.kind === "class") return "课程";
  if (item.kind === "assignment" || item.source === "chaoxing") return "作业";
  return "待办";
}

/**
 * Build structured human-readable review metadata for UI rendering (strictly 0 U+00B7).
 */
export function reviewDetails(item: ReviewableItem): ReviewDetails {
  const sourceLabel = resolveSourceLabel(item);
  const kindLabel = resolveKindLabel(item);
  const readAtLabel = formatShanghaiDateTime(item.sourceReadAt) || null;
  const locationLabel = (item.location || "").trim() || null;
  const editsCount = normalizeReviewEditsCount(item.reviewEdits);
  const pending = needsReview(item);

  let timeLabel: string;
  if (isRangedCampusItem(item)) {
    const startText = formatShanghaiDateTime(item.startsAt || item.dueAt);
    const endText = formatShanghaiDateTime(item.endsAt);
    if (startText && endText) {
      const sameDay = startText.slice(0, 10) === endText.slice(0, 10);
      timeLabel = sameDay
        ? `${startText} - ${endText.slice(11)}`
        : `${startText} 至 ${endText}`;
    } else if (startText) {
      timeLabel = `${startText}（结束时间待补）`;
    } else if (item.eventDate || item.date) {
      timeLabel = `${item.eventDate || item.date}（具体时刻待补）`;
    } else {
      timeLabel = "时间未读取，请核对";
    }
  } else {
    const dueText = formatShanghaiDateTime(item.dueAt);
    timeLabel = dueText ? `截止 ${dueText}` : "截止时间待确认";
  }

  const parts: string[] = [sourceLabel, kindLabel];
  if (locationLabel) parts.push(locationLabel);
  if (readAtLabel) parts.push(`读取于 ${readAtLabel}`);
  if (editsCount > 0) parts.push(`已核对 ${editsCount} 次`);

  return {
    sourceLabel,
    kindLabel,
    readAtLabel,
    locationLabel,
    timeLabel,
    editsCount,
    needsReview: pending,
    summaryLine: parts.join(" / "),
  };
}
