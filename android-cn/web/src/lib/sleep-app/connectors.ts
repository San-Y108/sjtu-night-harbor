import { randomUUID } from "node:crypto";
import { syncSjtuCanvasWithToken } from "@/lib/canvas-api";
import { normalizeAppleShortcutPayload } from "@/lib/health-merger";
import {
  fetchAndParseCanvasIcs,
  parseCanvasIcs,
  parseIcsTimestamp,
  unfoldIcsLines,
} from "@/lib/ics-parser";
import { getShanghaiDateStr, getShanghaiHourMinute } from "@/lib/sleep-metrics";
import type { AppleShortcutIngestPayload } from "@/lib/types";
import type { AppDdlItem, DdlSource, WearableSource } from "./types";
import {
  encodeRfc2047Utf8,
  escapeIcsText,
  isBedtimeOnTime,
  isValidHHmm,
  isValidIsoDate,
  unescapeIcsText,
  validateSafeOutboundUrl,
} from "./validation";

function toIsoInShanghai(dateStr: string, hhmm = "23:59", fallbackNow = new Date()): string {
  const safeDate = isValidIsoDate(dateStr)
    ? dateStr
    : addDaysShanghai(fallbackNow, 1);
  const safeTime = isValidHHmm(hhmm) ? hhmm : "23:59";
  return new Date(`${safeDate}T${safeTime}:00+08:00`).toISOString();
}

function addDaysShanghai(base: Date, days: number): string {
  const shifted = new Date(base.getTime() + days * 24 * 3600 * 1000);
  return getShanghaiDateStr(shifted);
}

function extractRelativeDateIso(line: string, now = new Date()): string {
  const timeMatch = line.match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  const hhmm = timeMatch
    ? `${String(Math.min(23, Number(timeMatch[1]))).padStart(2, "0")}:${String(
        Math.min(59, Number(timeMatch[2])),
      ).padStart(2, "0")}`
    : "23:59";

  const fullDateMatch = line.match(/(?<!\d)(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/);
  if (fullDateMatch) {
    const y = fullDateMatch[1];
    const m = fullDateMatch[2].padStart(2, "0");
    const d = fullDateMatch[3].padStart(2, "0");
    const candidate = `${y}-${m}-${d}`;
    if (isValidIsoDate(candidate)) {
      return toIsoInShanghai(candidate, hhmm, now);
    }
  }

  const cnMdMatch = line.match(/(?<!\d)(\d{1,2})\s*月\s*(\d{1,2})\s*日?(?!\d)/);
  if (cnMdMatch) {
    const nowY = getShanghaiDateStr(now).slice(0, 4);
    const m = cnMdMatch[1].padStart(2, "0");
    const d = cnMdMatch[2].padStart(2, "0");
    const candidate = `${nowY}-${m}-${d}`;
    if (isValidIsoDate(candidate)) {
      return toIsoInShanghai(candidate, hhmm, now);
    }
  }

  if (/今天|今晚|今早/.test(line)) {
    return toIsoInShanghai(addDaysShanghai(now, 0), hhmm, now);
  }
  if (/明天|明晚/.test(line)) {
    return toIsoInShanghai(addDaysShanghai(now, 1), hhmm, now);
  }
  if (/后天/.test(line)) {
    return toIsoInShanghai(addDaysShanghai(now, 2), hhmm, now);
  }

  const slashMdMatch = line.match(/(?<![\d第.])(\d{1,2})\s*[/]\s*(\d{1,2})(?![\d.题页章])/);
  if (slashMdMatch) {
    const nowY = getShanghaiDateStr(now).slice(0, 4);
    const m = slashMdMatch[1].padStart(2, "0");
    const d = slashMdMatch[2].padStart(2, "0");
    const candidate = `${nowY}-${m}-${d}`;
    if (isValidIsoDate(candidate)) {
      return toIsoInShanghai(candidate, hhmm, now);
    }
  }

  const weekMap: Record<string, number> = {
    日: 0,
    天: 0,
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
  };
  const weekMatch = line.match(/周([一二三四五六日天])/);
  if (weekMatch) {
    const targetDow = weekMap[weekMatch[1]];
    const { dayOfWeek } = getShanghaiHourMinute(now);
    let diff = (targetDow - dayOfWeek + 7) % 7;
    if (diff === 0 && line.includes("下周")) diff = 7;
    return toIsoInShanghai(addDaysShanghai(now, diff), hhmm, now);
  }

  return toIsoInShanghai(addDaysShanghai(now, 1), hhmm, now);
}

/**
 * Parse RFC 5545 .ics VEVENT and VTODO blocks (covers Apple Calendar/Reminders,
 * Xiaomi Calendar, Huawei Calendar, and Canvas feeds).
 */
export function parseGenericIcsTasks(
  rawIcs: string,
  source: DdlSource,
  now = new Date(),
): AppDdlItem[] {
  const fromEvents = parseCanvasIcs(rawIcs).map<AppDdlItem>((ev) => ({
    id: `imp_${randomUUID().slice(0, 8)}`,
    uid: ev.uid,
    title: ev.title,
    courseOrGroup: ev.courseCode || (source === "canvas" ? "Canvas 课程" : "日历日程"),
    dueAt: ev.dueAt,
    source,
    completed: false,
    completedAt: null,
    scheduledToday: false,
    url: ev.url,
  }));

  // Also parse VTODO blocks commonly exported by Apple Reminders / CalDAV clients
  const lines = unfoldIcsLines(rawIcs);
  const vtodos: AppDdlItem[] = [];
  let inTodo = false;
  let uid = "";
  let summary = "";
  let dueIso: string | null = null;
  let dtStart: string | null = null;
  let completed = false;

  const reset = () => {
    uid = "";
    summary = "";
    dueIso = null;
    dtStart = null;
    completed = false;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "BEGIN:VTODO") {
      inTodo = true;
      reset();
      continue;
    }
    if (trimmed === "END:VTODO") {
      if (inTodo && summary) {
        vtodos.push({
          id: `imp_${randomUUID().slice(0, 8)}`,
          uid: uid || `${summary}-${dueIso || dtStart || ""}`,
          title: summary,
          courseOrGroup:
            source === "apple"
              ? "苹果提醒事项"
              : source === "xiaomi"
                ? "小米日历待办"
                : source === "huawei"
                  ? "华为日程待办"
                  : "日历待办",
          dueAt: dueIso || dtStart || toIsoInShanghai(addDaysShanghai(now, 1), "23:59"),
          source,
          completed,
          completedAt: completed ? now.toISOString() : null,
          scheduledToday: false,
        });
      }
      inTodo = false;
      continue;
    }
    if (!inTodo) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const left = line.slice(0, colonIdx);
    const val = line.slice(colonIdx + 1).trim();
    const [propRaw, ...params] = left.split(";");
    const prop = propRaw.toUpperCase();
    let tzid: string | undefined;
    for (const p of params) {
      const [k, v] = p.split("=");
      if (k?.toUpperCase() === "TZID" && v) tzid = v.replace(/^"|"$/g, "");
    }

    if (prop === "UID") uid = unescapeIcsText(val);
    else if (prop === "SUMMARY") summary = unescapeIcsText(val);
    else if (prop === "DUE") dueIso = parseIcsTimestamp(val, tzid);
    else if (prop === "DTSTART") dtStart = parseIcsTimestamp(val, tzid);
    else if (prop === "STATUS" && val.toUpperCase() === "COMPLETED") completed = true;
  }

  return [...fromEvents, ...vtodos];
}

/**
 * Parse tasks exported/pasted from Apple Reminders/Notes, Xiaomi Todo/Notes, or Huawei Memo.
 * Accepts:
 *  - .ics content (BEGIN:VCALENDAR)
 *  - JSON array/object from iOS Shortcut or Xiaomi/Huawei export
 *  - Multi-line plain checklist text ("[ ] ...", "- [x] ...", "明天 18:00 提交实验报告")
 */
export function parseEcosystemTasks(input: {
  source: Exclude<DdlSource, "canvas" | "manual">;
  text?: string;
  items?: Array<{ title: string; dueAt?: string; group?: string; completed?: boolean }>;
  now?: Date;
}): AppDdlItem[] {
  const now = input.now ?? new Date();
  const groupFallback =
    input.source === "apple"
      ? "苹果待办 / 日历"
      : input.source === "xiaomi"
        ? "小米待办 / 笔记"
        : "华为备忘 / 日历";

  if (Array.isArray(input.items) && input.items.length > 0) {
    return input.items
      .filter((it) => typeof it.title === "string" && it.title.trim())
      .map((it) => ({
        id: `eco_${randomUUID().slice(0, 8)}`,
        title: it.title.trim(),
        courseOrGroup: (it.group || groupFallback).trim(),
        dueAt:
          it.dueAt && Number.isFinite(Date.parse(it.dueAt))
            ? new Date(it.dueAt).toISOString()
            : extractRelativeDateIso(it.title, now),
        source: input.source,
        completed: Boolean(it.completed),
        completedAt: it.completed ? now.toISOString() : null,
        scheduledToday: false,
      }));
  }

  const rawText = (input.text || "").trim();
  if (!rawText) return [];

  if (rawText.includes("BEGIN:VCALENDAR")) {
    return parseGenericIcsTasks(rawText, input.source, now);
  }

  if (rawText.startsWith("[") || rawText.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawText) as unknown;
      const arr = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)
          ? (parsed as { items: unknown[] }).items
          : [];
      if (arr.length > 0) {
        const mapped: Array<AppDdlItem | null> = arr.map((row) => {
          const r = row as Record<string, unknown>;
          const title = String(r.title || r.name || r.summary || "").trim();
          if (!title) return null;
          const dueRaw = String(r.dueAt || r.due || r.dueDate || "");
          const dueAt =
            dueRaw && Number.isFinite(Date.parse(dueRaw))
              ? new Date(dueRaw).toISOString()
              : extractRelativeDateIso(title, now);
          const item: AppDdlItem = {
            id: `eco_${randomUUID().slice(0, 8)}`,
            title,
            courseOrGroup: String(r.group || r.list || r.course || groupFallback).trim(),
            dueAt,
            source: input.source,
            completed: Boolean(r.completed || r.isCompleted || r.done),
            completedAt: Boolean(r.completed || r.isCompleted || r.done)
              ? now.toISOString()
              : null,
            scheduledToday: false,
          };
          return item;
        });
        return mapped.filter((x): x is AppDdlItem => x !== null);
      }
    } catch {
      // Fallback to checklist line parser below
    }
  }

  const lines = rawText.split(/\r?\n/);
  const out: AppDdlItem[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const isChecked = /^[-*•]?\s*\[[xX✓✔]\]|^已[完做]/.test(trimmed);
    const cleanedTitle = trimmed
      .replace(/^[-*•]?\s*\[[\sxX✓✔]?\]\s*/, "")
      .replace(/^\d+[.)、]\s*/, "")
      .trim();
    if (!cleanedTitle) continue;
    out.push({
      id: `eco_${randomUUID().slice(0, 8)}`,
      title: cleanedTitle,
      courseOrGroup: groupFallback,
      dueAt: extractRelativeDateIso(cleanedTitle, now),
      source: input.source,
      completed: isChecked,
      completedAt: isChecked ? now.toISOString() : null,
      scheduledToday: false,
    });
  }
  return out;
}

export async function importSjtuCanvasTasks(params: {
  mode: "canvas_token" | "canvas_ics";
  token?: string;
  icsUrl?: string;
  rawIcsText?: string;
  dryRun?: boolean;
  now?: Date;
}): Promise<{
  ok: boolean;
  dryRun: boolean;
  coursesCount: number;
  items: AppDdlItem[];
  message: string;
}> {
  const now = params.now ?? new Date();
  if (params.mode === "canvas_token") {
    const token = (params.token || "").trim();
    if (!token) {
      throw new Error("请先填入从 oc.sjtu.edu.cn 生成的个人访问令牌（Token）");
    }
    const res = await syncSjtuCanvasWithToken(token, now, "zh");
    const items: AppDdlItem[] = res.deadlines
      .filter((d) => Boolean(d.dueAt))
      .map((d) => ({
        id: `cv_${randomUUID().slice(0, 8)}`,
        uid: d.uid || d.id,
        title: d.title,
        courseOrGroup: d.courseCode || d.courseName || "Canvas 课程",
        dueAt: d.dueAt as string,
        source: "canvas",
        completed: d.status === "done" || d.delaStatusLabel === "已提交" || d.delaStatusLabel === "已批改",
        completedAt:
          d.status === "done" || d.delaStatusLabel === "已提交" ? now.toISOString() : null,
        scheduledToday: false,
        url: d.url,
      }));
    return {
      ok: true,
      dryRun: Boolean(params.dryRun),
      coursesCount: res.coursesCount,
      items,
      message: params.dryRun
        ? `测试连接成功：已连通 oc.sjtu.edu.cn（发现 ${res.coursesCount} 门课程，未修改当前列表）`
        : `已从交大 Canvas 同步 ${items.length} 条近期 DDL`,
    };
  }

  let parsed: AppDdlItem[] = [];
  if (params.rawIcsText && params.rawIcsText.trim()) {
    parsed = parseGenericIcsTasks(params.rawIcsText, "canvas", now);
  } else if (params.icsUrl && params.icsUrl.trim()) {
    const urlCheck = validateSafeOutboundUrl(params.icsUrl.trim(), { requireHttps: true });
    if (!urlCheck.ok) {
      throw new Error(`Canvas 日历链接校验未通过：${urlCheck.reason}`);
    }
    const res = await fetchAndParseCanvasIcs(urlCheck.url.toString());
    parsed = res.events.map((ev) => ({
      id: `cv_${randomUUID().slice(0, 8)}`,
      uid: ev.uid,
      title: ev.title,
      courseOrGroup: ev.courseCode || "Canvas 日历",
      dueAt: ev.dueAt,
      source: "canvas",
      completed: false,
      completedAt: null,
      scheduledToday: false,
      url: ev.url,
    }));
  } else {
    throw new Error("请填写交大 Canvas 日历订阅链接（.ics）或粘贴日历文本");
  }

  return {
    ok: true,
    dryRun: Boolean(params.dryRun),
    coursesCount: 0,
    items: parsed,
    message: `已从 Canvas 日历解析 ${parsed.length} 条近期截止事项`,
  };
}

export function mergeDdlItems(existing: AppDdlItem[], incoming: AppDdlItem[]): {
  merged: AppDdlItem[];
  addedCount: number;
} {
  const byKey = new Map<string, AppDdlItem>();
  const makeKey = (item: AppDdlItem) =>
    item.uid ? `${item.source}:${item.uid}` : `${item.source}:${item.title}:${item.dueAt.slice(0, 13)}`;

  for (const item of existing) {
    byKey.set(makeKey(item), item);
  }

  let addedCount = 0;
  for (const item of incoming) {
    const k = makeKey(item);
    const prev = byKey.get(k);
    if (prev) {
      byKey.set(k, {
        ...prev,
        dueAt: item.dueAt,
        courseOrGroup: item.courseOrGroup || prev.courseOrGroup,
        completed: prev.completed || item.completed,
      });
    } else {
      byKey.set(k, item);
      addedCount += 1;
    }
  }

  const merged = Array.from(byKey.values()).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return { merged, addedCount };
}

export interface WearableWakeIngestInput {
  brand: WearableSource;
  date?: string;
  bedtime?: string;
  wakeTime?: string;
  totalSleepMin?: number;
  perceivedQuality?: "good" | "suboptimal";
  appleShortcutPayload?: AppleShortcutIngestPayload;
}

/**
 * Normalizes Apple Watch, Xiaomi Band, Huawei Band, or phone wake events into
 * a non-anxiety wake status without exposing frightening deep-sleep/HRV deficit alerts.
 */
export function normalizeWearableWakeInput(
  input: WearableWakeIngestInput,
  targetBedtime: string,
  now = new Date(),
): {
  date: string;
  bedtime: string;
  wakeTime: string;
  isEarlySleep: boolean;
  sleepQuality: "good" | "suboptimal";
  wearableSource: WearableSource;
} {
  if (
    input.appleShortcutPayload &&
    Array.isArray(input.appleShortcutPayload.sleepSamples) &&
    input.appleShortcutPayload.sleepSamples.length > 0
  ) {
    const normalized = normalizeAppleShortcutPayload(input.appleShortcutPayload, now);
    const bedParts = getShanghaiHourMinute(normalized.bedtimeStart);
    const wakeParts = getShanghaiHourMinute(normalized.wakeTime);
    const bedtime = `${String(bedParts.hour).padStart(2, "0")}:${String(bedParts.minute).padStart(2, "0")}`;
    const wakeTime = `${String(wakeParts.hour).padStart(2, "0")}:${String(wakeParts.minute).padStart(2, "0")}`;
    const isEarlySleep = isBedtimeOnTime(bedtime, targetBedtime);
    const sleepQuality: "good" | "suboptimal" =
      normalized.totalSleepMin >= 390 && isEarlySleep ? "good" : "suboptimal";
    return {
      date: normalized.sleepDate,
      bedtime,
      wakeTime,
      isEarlySleep,
      sleepQuality,
      wearableSource: input.brand || "apple_watch",
    };
  }

  const date = isValidIsoDate(input.date)
    ? input.date
    : getShanghaiDateStr(now);
  const { hour, minute } = getShanghaiHourMinute(now);
  const fallbackWake = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const wakeTime = isValidHHmm(input.wakeTime) ? input.wakeTime : fallbackWake;
  const bedtime = isValidHHmm(input.bedtime)
    ? input.bedtime
    : input.perceivedQuality === "good"
      ? targetBedtime
      : "01:15";
  const isEarlySleep = isBedtimeOnTime(bedtime, targetBedtime);

  let sleepQuality: "good" | "suboptimal";
  if (input.perceivedQuality) {
    sleepQuality = input.perceivedQuality;
  } else if (typeof input.totalSleepMin === "number") {
    sleepQuality = input.totalSleepMin >= 390 && isEarlySleep ? "good" : "suboptimal";
  } else {
    sleepQuality = isEarlySleep ? "good" : "suboptimal";
  }

  return {
    date,
    bedtime,
    wakeTime,
    isEarlySleep,
    sleepQuality,
    wearableSource: input.brand || "xiaomi_band",
  };
}

export function buildBedtimeAlarmIcs(params: {
  windDownTime: string;
  actionLabel: string;
  reasonLabel: string;
  now?: Date;
}): string {
  const now = params.now ?? new Date();
  const today = getShanghaiDateStr(now);
  const safeWindDown = isValidHHmm(params.windDownTime) ? params.windDownTime : "23:00";
  const [hh, mm] = safeWindDown.split(":");
  const dateCompact = today.replace(/-/g, "");
  const hhmm = `${hh}${mm}00`;
  const uid = `sleep-winddown-${today}@sjtu-sleep-support`;
  const safeAction = escapeIcsText(params.actionLabel);
  const safeReason = escapeIcsText(params.reasonLabel);

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SJTU Sleep Support//Bedtime Reminder//ZH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dateCompact}T000000Z`,
    `DTSTART;TZID=Asia/Shanghai:${dateCompact}T${hhmm}`,
    "DURATION:PT15M",
    `SUMMARY:睡前收尾小动作：${safeAction}`,
    `DESCRIPTION:今早预设应对「${safeReason}」：我们一起来完成今晚最后的收尾动作吧。`,
    "RRULE:FREQ=DAILY",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:我们一起来完成今晚最后的收尾动作：${safeAction}`,
    "TRIGGER:-PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export async function dispatchCrossPlatformPush(params: {
  title: string;
  body: string;
  barkUrl?: string;
  ntfyTopic?: string;
}): Promise<{
  delivered: Array<{ channel: string; ok: boolean; detail: string }>;
}> {
  const delivered: Array<{ channel: string; ok: boolean; detail: string }> = [
    {
      channel: "browser_pwa",
      ok: true,
      detail: "已生成移动端 / 桌面端实时消息横幅",
    },
  ];

  const barkRaw = (typeof params.barkUrl === "string" ? params.barkUrl : "").trim().replace(/\/+$/, "");
  if (barkRaw) {
    const barkCheck = validateSafeOutboundUrl(barkRaw, { requireHttps: true });
    if (!barkCheck.ok) {
      delivered.push({
        channel: "bark",
        ok: false,
        detail: barkCheck.reason,
      });
    } else {
      try {
        const cleanBase = barkCheck.url.toString().replace(/\/+$/, "");
        const url = `${cleanBase}/${encodeURIComponent(params.title)}/${encodeURIComponent(params.body)}?group=SleepSupport`;
        const res = await fetch(url, {
          method: "GET",
          redirect: "error",
          signal: AbortSignal.timeout(4000),
        });
        delivered.push({
          channel: "bark",
          ok: res.ok,
          detail: res.ok ? "Bark 已推送到苹果设备" : `Bark 返回状态 ${res.status}`,
        });
      } catch (err) {
        delivered.push({
          channel: "bark",
          ok: false,
          detail: err instanceof Error ? err.message : "Bark 网络不可达",
        });
      }
    }
  }

  const ntfyTopic = (typeof params.ntfyTopic === "string" ? params.ntfyTopic : "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
  if (ntfyTopic) {
    try {
      const url = `https://ntfy.sh/${ntfyTopic}`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Title: encodeRfc2047Utf8(params.title),
          Tags: "moon,bed",
        },
        body: params.body,
        redirect: "error",
        signal: AbortSignal.timeout(4000),
      });
      delivered.push({
        channel: "ntfy",
        ok: res.ok,
        detail: res.ok
          ? `ntfy (${ntfyTopic}) 已送达安卓/平板/电脑订阅端`
          : `ntfy 返回状态 ${res.status}`,
      });
    } catch (err) {
      delivered.push({
        channel: "ntfy",
        ok: false,
        detail: err instanceof Error ? err.message : "ntfy 网络不可达",
      });
    }
  }

  return { delivered };
}
