import { randomUUID } from "node:crypto";
import { getBedtimeStepLabel, normalizeBedtimeFlowSteps } from "./bedtime-flow";
import type { DeadlineItem, UserProfile } from "./types";

export interface ParsedIcsEvent {
  uid: string;
  title: string;
  courseCode?: string;
  courseName?: string;
  dueAt: string; // ISO-8601
  url?: string;
  description?: string;
}

export interface IcsSyncFetchResult {
  notModified: boolean;
  etag?: string;
  events: ParsedIcsEvent[];
}

/**
 * Unfold RFC 5545 folded lines (CRLF/LF followed by single space or tab)
 * and unescape RFC 5545 text escapes.
 */
export function unfoldIcsLines(raw: string): string[] {
  const unfolded = raw.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
  return unfolded.split(/\r?\n/);
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

/**
 * Resolve an IANA timezone offset in minutes (e.g. +480 for Asia/Shanghai)
 * for a given local date/time using Intl.DateTimeFormat.
 */
function getTzOffsetMinutes(timeZone: string, approxUtcMs: number): number {
  try {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const parts = dtf.formatToParts(new Date(approxUtcMs));
    const map: Record<string, number> = {};
    for (const p of parts) {
      if (p.type !== "literal") map[p.type] = Number(p.value);
    }
    const h = map.hour === 24 ? 0 : map.hour;
    const asUtc = Date.UTC(map.year, map.month - 1, map.day, h, map.minute, map.second);
    return Math.round((asUtc - approxUtcMs) / 60000);
  } catch {
    // Fallback to Asia/Shanghai (+08:00) if unknown TZID like "China Standard Time"
    if (/china|shanghai|beijing|cst/i.test(timeZone)) return 480;
    return 480;
  }
}

/**
 * Parse RFC 5545 DATE or DATE-TIME value with optional TZID param into ISO-8601 UTC string.
 */
export function parseIcsTimestamp(rawValue: string, tzid?: string): string | null {
  const val = rawValue.trim();
  // All-day DATE: YYYYMMDD -> treat Canvas assignment all-day due date as 23:59:00 Asia/Shanghai
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(val);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    const utcGuess = Date.UTC(Number(y), Number(m) - 1, Number(d), 23, 59, 0);
    const offsetMin = getTzOffsetMinutes(tzid || "Asia/Shanghai", utcGuess);
    return new Date(utcGuess - offsetMin * 60000).toISOString();
  }

  // DATE-TIME: YYYYMMDDTHHMMSS(Z)?
  const dt = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i.exec(val);
  if (!dt) return null;
  const [, y, m, d, hh, mm, ss, zFlag] = dt;
  const baseUtc = Date.UTC(
    Number(y),
    Number(m) - 1,
    Number(d),
    Number(hh),
    Number(mm),
    Number(ss),
  );
  if (zFlag) {
    return new Date(baseUtc).toISOString();
  }
  const offsetMin = getTzOffsetMinutes(tzid || "Asia/Shanghai", baseUtc);
  return new Date(baseUtc - offsetMin * 60000).toISOString();
}

/**
 * Extract course code / name if Canvas SUMMARY carries "[CS2309]" or "(CS2309-01)".
 */
export function extractCanvasCourseMeta(summary: string): {
  title: string;
  courseCode?: string;
} {
  const trailingBracket = /^(.*?)\s*\[([A-Za-z0-9._-]+)\]\s*$/.exec(summary);
  if (trailingBracket) {
    return {
      title: trailingBracket[1].trim(),
      courseCode: trailingBracket[2].trim(),
    };
  }
  const leadingBracket = /^\[([A-Za-z0-9._-]+)\]\s*(.+)$/.exec(summary);
  if (leadingBracket) {
    return {
      courseCode: leadingBracket[1].trim(),
      title: leadingBracket[2].trim(),
    };
  }
  return { title: summary.trim() };
}

/**
 * Parse an RFC 5545 .ics calendar payload (e.g. oc.sjtu.edu.cn/feeds/calendars/user_xxx.ics).
 */
export function parseCanvasIcs(rawIcs: string): ParsedIcsEvent[] {
  const lines = unfoldIcsLines(rawIcs);
  const events: ParsedIcsEvent[] = [];

  let inEvent = false;
  let uid = "";
  let summary = "";
  let dtStart: string | null = null;
  let dtEnd: string | null = null;
  let due: string | null = null;
  let url: string | undefined;
  let description: string | undefined;

  const reset = () => {
    uid = "";
    summary = "";
    dtStart = null;
    dtEnd = null;
    due = null;
    url = undefined;
    description = undefined;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed === "BEGIN:VEVENT") {
      inEvent = true;
      reset();
      continue;
    }
    if (trimmed === "END:VEVENT") {
      if (inEvent) {
        const dueIso = due || dtEnd || dtStart;
        if (dueIso && summary) {
          const meta = extractCanvasCourseMeta(summary);
          events.push({
            uid: uid || `${meta.title}-${dueIso}`,
            title: meta.title,
            courseCode: meta.courseCode,
            dueAt: dueIso,
            url,
            description,
          });
        }
      }
      inEvent = false;
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const left = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const [propRaw, ...paramParts] = left.split(";");
    const prop = propRaw.toUpperCase();

    let tzid: string | undefined;
    for (const p of paramParts) {
      const [k, v] = p.split("=");
      if (k?.toUpperCase() === "TZID" && v) {
        tzid = v.replace(/^"|"$/g, "");
      }
    }

    switch (prop) {
      case "UID":
        uid = unescapeIcsText(value);
        break;
      case "SUMMARY":
        summary = unescapeIcsText(value);
        break;
      case "DTSTART":
        dtStart = parseIcsTimestamp(value, tzid);
        break;
      case "DTEND":
        dtEnd = parseIcsTimestamp(value, tzid);
        break;
      case "DUE":
        due = parseIcsTimestamp(value, tzid);
        break;
      case "URL":
        url = value.trim();
        break;
      case "DESCRIPTION":
        description = unescapeIcsText(value).slice(0, 600);
        break;
      default:
        break;
    }
  }

  return events.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

/**
 * Fetch and parse a remote Canvas .ics URL with ETag support and strict HTTP(S) check.
 */
export async function fetchAndParseCanvasIcs(
  icsUrl: string,
  previousEtag?: string,
): Promise<IcsSyncFetchResult> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(icsUrl.trim());
  } catch {
    throw new Error("无效的 Canvas 日历链接格式");
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("仅支持 HTTP/HTTPS Canvas 日历订阅链接");
  }

  const headers: Record<string, string> = {
    Accept: "text/calendar, text/plain;q=0.9",
    "User-Agent": "SJTU-SleepHarbor/0.1 (Canvas ICS Sync)",
  };
  if (previousEtag) {
    headers["If-None-Match"] = previousEtag;
  }

  const res = await fetch(parsedUrl.toString(), {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(10000),
  });

  if (res.status === 304) {
    return { notModified: true, etag: previousEtag, events: [] };
  }
  if (!res.ok) {
    throw new Error(`Canvas 日历拉取失败 (HTTP ${res.status})`);
  }

  const text = await res.text();
  if (!text.includes("BEGIN:VCALENDAR")) {
    throw new Error("返回内容不是有效的 .ics 日历格式（请检查是否复制了日历订阅链接）");
  }

  const etag = res.headers.get("etag") ?? undefined;
  return {
    notModified: false,
    etag,
    events: parseCanvasIcs(text),
  };
}

/**
 * Realistic built-in SJTU Demo DDL Seeder for immediate testing before pasting personal .ics.
 */
export function buildDemoSjtuDeadlines(now = new Date()): DeadlineItem[] {
  const iso = now.toISOString();
  const plusHours = (h: number) => new Date(now.getTime() + h * 3600 * 1000).toISOString();

  return [
    {
      id: `demo_${randomUUID().slice(0, 8)}`,
      uid: "sjtu-demo-cs2309-lab3",
      title: "Lab 3: 并发内存分配器实验报告",
      courseCode: "CS2309",
      courseName: "问题求解与实践",
      dueAt: plusHours(22),
      url: "https://oc.sjtu.edu.cn",
      description: "提交实验源码压缩包与 PDF 测试报告",
      source: "canvas_demo",
      status: "active",
      createdAt: iso,
      updatedAt: iso,
    },
    {
      id: `demo_${randomUUID().slice(0, 8)}`,
      uid: "sjtu-demo-math1202-hw8",
      title: "第8周习题课作业：多元函数微分学",
      courseCode: "MATH1202",
      courseName: "高等数学 (A)",
      dueAt: plusHours(46),
      url: "https://oc.sjtu.edu.cn",
      description: "教材第9章习题 1-12，拍照合并 PDF 上传",
      source: "canvas_demo",
      status: "active",
      createdAt: iso,
      updatedAt: iso,
    },
    {
      id: `demo_${randomUUID().slice(0, 8)}`,
      uid: "sjtu-demo-phys1601-report",
      title: "霍尔效应测量与数据处理报告",
      courseCode: "PHYS1601",
      courseName: "大学物理实验",
      dueAt: plusHours(72),
      url: "https://oc.sjtu.edu.cn",
      description: "完成不确定度计算与 Origin 拟合图",
      source: "canvas_demo",
      status: "active",
      createdAt: iso,
      updatedAt: iso,
    },
    {
      id: `demo_${randomUUID().slice(0, 8)}`,
      uid: "sjtu-demo-ice2604-ps4",
      title: "Problem Set 4: 傅里叶变换与采样定理",
      courseCode: "ICE2604",
      courseName: "信号与系统",
      dueAt: plusHours(110),
      url: "https://oc.sjtu.edu.cn",
      description: "包含 MATLAB 仿真题第 3 小问",
      source: "canvas_demo",
      status: "active",
      createdAt: iso,
      updatedAt: iso,
    },
  ];
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function addMinutesToHHmm(hhmm: string, deltaMin: number): { hh: number; mm: number } {
  const [hStr, mStr] = hhmm.split(":");
  const total = ((Number(hStr) * 60 + Number(mStr) + deltaMin) % 1440 + 1440) % 1440;
  return { hh: Math.floor(total / 60), mm: total % 60 };
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Generate a subscribable RFC 5545 .ics calendar feed for Layer-2 native OS bedtime reminders,
 * personalized with the user's 1–3 bedtime flow steps and Finals Shield anchor if enabled.
 */
export function generateWinddownIcs(profile: UserProfile, now = new Date()): string {
  const locale = profile.locale === "en" ? "en" : "zh";
  const meTime = Math.max(5, Math.min(60, profile.meTimeMinutes || 15));
  const winddownStart = addMinutesToHHmm(profile.targetBedtime || "23:30", -(meTime + 15));
  const [bedH, bedM] = (profile.targetBedtime || "23:30").split(":").map(Number);

  // Format anchor date in Asia/Shanghai (YYYYMMDD)
  const shanghaiDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const ymd = shanghaiDate.replace(/-/g, "");
  const dtstamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const startStr = `${ymd}T${pad2(winddownStart.hh)}${pad2(winddownStart.mm)}00`;
  const endStr = `${ymd}T${pad2(bedH)}${pad2(bedM)}00`;

  const steps = normalizeBedtimeFlowSteps(profile.bedtimeFlowSteps);
  const stepsSummary = steps
    .map((key, idx) => `${idx + 1}. ${getBedtimeStepLabel(key, locale)}`)
    .join(" · ");

  let finalsNote = "";
  if (profile.finalsMode) {
    const anchorHours = profile.finalsAnchorHours === 4.5 ? 4.5 : 6.0;
    const lightsOut = addMinutesToHHmm(
      profile.wakeTimeTarget || "07:30",
      -Math.round(anchorHours * 60),
    );
    const lightsOutStr = `${pad2(lightsOut.hh)}:${pad2(lightsOut.mm)}`;
    finalsNote =
      locale === "en"
        ? `\nFinals Shield: lights out by ${lightsOutStr} to protect ${anchorHours}h core sleep.`
        : `\n期末护航底线：最晚 ${lightsOutStr} 关灯保住 ${anchorHours}h 连续周期。`;
  }

  const calName =
    locale === "en"
      ? "Night Harbor · Bedtime Wind-Down"
      : "夜泊 (Night Harbor) · 睡前缓冲与明日停泊";
  const summaryLine =
    locale === "en"
      ? `🌙 Night Harbor Wind-Down + ${meTime}m Me-Time`
      : `🌙 Safe Harbor 睡前停泊 + ${meTime}分钟无愧自我时间`;
  const descriptionRaw =
    locale === "en"
      ? `Your ${steps.length}-step wind-down flow: ${stepsSummary}.${finalsNote}\nEven on late nights, open Bedtime Zen for gentle closure.`
      : `你的今晚 ${steps.length} 步睡前流程：${stepsSummary}。${finalsNote}\n即使今晚较晚也没关系，随时可切到极简模式安心收尾。`;
  const alarmDesc =
    locale === "en"
      ? "🌙 Time to begin your Night Harbor wind-down"
      : "🌙 准备进入 Safe Harbor 睡前缓冲";

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SJTU Sleep Harbor//Winddown Calendar//ZH",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${calName}`,
    "X-WR-TIMEZONE:Asia/Shanghai",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Shanghai",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0800",
    "TZOFFSETTO:+0800",
    "TZNAME:CST",
    "DTSTART:19700101T000000",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:sjtu-sleep-winddown-${profile.id}@sleepharbor.local`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;TZID=Asia/Shanghai:${startStr}`,
    `DTEND;TZID=Asia/Shanghai:${endStr}`,
    "RRULE:FREQ=DAILY",
    `SUMMARY:${summaryLine}`,
    `DESCRIPTION:${escapeIcsText(descriptionRaw)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${alarmDesc}`,
    "TRIGGER:-PT10M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
