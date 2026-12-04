import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { resolveRequestLocale } from "@/lib/i18n";
import {
  computeInsightsAnalytics,
  getShanghaiDateStr,
  getShanghaiHourMinute,
  getTodayCaffeineLogs,
} from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import type { CaffeineLogEntry, CaffeinePresetKey } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

const PRESET_DEFAULTS: Record<
  CaffeinePresetKey,
  { mg: number; labelZh: string; labelEn: string }
> = {
  americano: { mg: 140, labelZh: "美式咖啡", labelEn: "Americano" },
  milk_tea: { mg: 65, labelZh: "霸王茶姬 / 奶茶", labelEn: "Milk Tea" },
  espresso: { mg: 180, labelZh: "浓缩双份", labelEn: "Double Espresso" },
  matcha: { mg: 50, labelZh: "抹茶拿铁", labelEn: "Matcha Latte" },
  custom: { mg: 100, labelZh: "自定义饮品", labelEn: "Custom Drink" },
};

const VALID_PRESETS = new Set<CaffeinePresetKey>([
  "americano",
  "milk_tea",
  "espresso",
  "matcha",
  "custom",
]);

function normalizeTimeHHmm(raw: unknown, now: Date): string | null {
  if (typeof raw !== "string" || !raw.trim()) {
    const { hour, minute } = getShanghaiHourMinute(now);
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  }
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const now = new Date();
  const rawSnapshot = await repo.getSnapshot();
  const locale = resolveRequestLocale(request, rawSnapshot.profile);
  const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
  const todayLogs = getTodayCaffeineLogs(snapshot, now);
  const insights = computeInsightsAnalytics(snapshot, now, locale);

  return attachVisitorCookie(
    NextResponse.json({
      todayLogs,
      caffeineImpact: insights.caffeineImpact,
      insights,
    }),
    visitor,
  );
}

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json()) as {
      timeHHmm?: string;
      mg?: number;
      presetKey?: CaffeinePresetKey;
      labelZh?: string;
      labelEn?: string;
    };

    const now = new Date();
    const timeHHmm = normalizeTimeHHmm(body.timeHHmm, now);
    if (!timeHHmm) {
      return NextResponse.json(
        { error: "请提供有效的时间格式 HH:mm (00:00–23:59)" },
        { status: 400 },
      );
    }

    const presetKey: CaffeinePresetKey =
      body.presetKey && VALID_PRESETS.has(body.presetKey) ? body.presetKey : "custom";
    const presetMeta = PRESET_DEFAULTS[presetKey];

    const mgRaw =
      typeof body.mg === "number" && Number.isFinite(body.mg) ? body.mg : presetMeta.mg;
    if (mgRaw <= 0 || mgRaw > 800) {
      return NextResponse.json(
        { error: "咖啡因含量需在 1–800 mg 之间" },
        { status: 400 },
      );
    }

    const labelZh =
      typeof body.labelZh === "string" && body.labelZh.trim()
        ? body.labelZh.trim().slice(0, 40)
        : presetMeta.labelZh;
    const labelEn =
      typeof body.labelEn === "string" && body.labelEn.trim()
        ? body.labelEn.trim().slice(0, 40)
        : presetMeta.labelEn;

    const entry: CaffeineLogEntry = {
      id: `caf_${randomUUID().slice(0, 8)}`,
      date: getShanghaiDateStr(now),
      timeHHmm,
      mg: Math.round(mgRaw),
      presetKey,
      labelZh,
      labelEn,
      createdAt: now.toISOString(),
    };

    const repo = getSleepRepository(visitor.userId);
    const saved = await repo.addCaffeineLog(entry);
    const rawSnapshot = await repo.getSnapshot();
    const locale = resolveRequestLocale(request, rawSnapshot.profile);
    const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
    const todayLogs = getTodayCaffeineLogs(snapshot, now);
    const insights = computeInsightsAnalytics(snapshot, now, locale);

    return attachVisitorCookie(
      NextResponse.json(
        {
          entry: saved,
          todayLogs,
          caffeineImpact: insights.caffeineImpact,
          insights,
        },
        { status: 201 },
      ),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "记录咖啡因失败" },
      { status: 400 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    let id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
    if (!id) {
      const body = (await request.json().catch(() => ({}))) as { id?: string };
      id = typeof body.id === "string" ? body.id.trim() : "";
    }
    if (!id) {
      return NextResponse.json({ error: "缺少要删除的记录 id" }, { status: 400 });
    }

    const repo = getSleepRepository(visitor.userId);
    const deleted = await repo.deleteCaffeineLog(id);
    if (!deleted) {
      return NextResponse.json({ error: "未找到该咖啡因记录" }, { status: 404 });
    }

    const now = new Date();
    const rawSnapshot = await repo.getSnapshot();
    const locale = resolveRequestLocale(request, rawSnapshot.profile);
    const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
    const todayLogs = getTodayCaffeineLogs(snapshot, now);
    const insights = computeInsightsAnalytics(snapshot, now, locale);

    return attachVisitorCookie(
      NextResponse.json({
        ok: true,
        todayLogs,
        caffeineImpact: insights.caffeineImpact,
        insights,
      }),
      visitor,
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "删除咖啡因记录失败" },
      { status: 400 },
    );
  }
}
