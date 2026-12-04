"use client";

import { useEffect, useMemo, useState } from "react";
import { GraduationCap, Moon, Sparkles, Sun } from "lucide-react";
import type { InsightsAnalytics, TomorrowClassAdvice } from "@/lib/types";
import { getShanghaiPartsFromIso } from "./types-ui";

interface EnergyCurveHeroProps {
  insights: InsightsAnalytics;
  tomorrowClassAdvice: TomorrowClassAdvice | null;
  targetBedtime: string;
  serverNowIso: string;
}

type WindowKey = "peak" | "dip" | "melatonin" | "early";

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function EnergyCurveHero({
  insights,
  tomorrowClassAdvice,
  targetBedtime,
  serverNowIso,
}: EnergyCurveHeroProps) {
  const [nowIso, setNowIso] = useState(serverNowIso);
  const [activePill, setActivePill] = useState<WindowKey>("peak");

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowIso(new Date().toISOString());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  const nowParts = getShanghaiPartsFromIso(nowIso);
  const nowHourFloat = nowParts.hour + nowParts.minute / 60;

  const { linePath, areaPath, nowX, nowY, zoneHighlights } = useMemo(() => {
    const W = 560;
    const H = 160;
    const padX = 18;
    const padTop = 22;
    const padBottom = 26;
    const plotW = W - padX * 2;
    const plotH = H - padTop - padBottom;

    const pts = insights.energyCurve.map((pt) => {
      const x = padX + (pt.hour / 23) * plotW;
      const y = padTop + (1 - Math.max(0, Math.min(100, pt.energy)) / 100) * plotH;
      return { x, y, pt };
    });

    const d = buildSmoothPath(pts);
    const firstX = pts[0]?.x ?? padX;
    const lastX = pts[pts.length - 1]?.x ?? W - padX;
    const baselineY = H - padBottom;
    const area = `${d} L ${lastX.toFixed(1)} ${baselineY} L ${firstX.toFixed(1)} ${baselineY} Z`;

    const clampedHour = Math.max(0, Math.min(23, nowHourFloat));
    const idxLow = Math.floor(clampedHour);
    const idxHigh = Math.min(23, idxLow + 1);
    const frac = clampedHour - idxLow;
    const eLow = insights.energyCurve[idxLow]?.energy ?? 50;
    const eHigh = insights.energyCurve[idxHigh]?.energy ?? eLow;
    const interpE = eLow + (eHigh - eLow) * frac;

    const nx = padX + (clampedHour / 23) * plotW;
    const ny = padTop + (1 - interpE / 100) * plotH;

    const findBand = (zone: string) => {
      const matching = pts.filter((p) => p.pt.zone === zone);
      if (matching.length === 0) return null;
      const minX = Math.max(padX, matching[0].x - 8);
      const maxX = Math.min(W - padX, matching[matching.length - 1].x + 8);
      return { x: minX, width: Math.max(24, maxX - minX) };
    };

    return {
      linePath: d,
      areaPath: area,
      nowX: nx,
      nowY: ny,
      zoneHighlights: {
        peak: findBand("morning_peak"),
        dip: findBand("afternoon_dip"),
        melatonin: findBand("melatonin") || findBand("wind_down"),
        early: findBand("wake_ramp"),
      },
    };
  }, [insights.energyCurve, nowHourFloat]);

  const pills: Array<{ key: WindowKey; label: string; value: string; hint: string }> = [
    {
      key: "peak",
      label: "深度攻坚",
      value: insights.energyWindows.morningPeak,
      hint: "前额叶清醒度最高，适合写代码、推导与高难度课程任务",
    },
    {
      key: "dip",
      label: "午后小睡",
      value: insights.energyWindows.afternoonDip,
      hint: "昼夜节律自然低谷，留 20 分钟闭目小憩可拉回下午状态",
    },
    {
      key: "melatonin",
      label: "褪黑素窗口",
      value: insights.energyWindows.melatoninWindow,
      hint: `褪黑素开始稳步分泌，在 ${targetBedtime} 前降档收尾最省力`,
    },
    {
      key: "early",
      label: "明日早八",
      value: tomorrowClassAdvice?.hasEarlyClass
        ? `${tomorrowClassAdvice.firstClass?.startTime ?? "08:00"}`
        : "无早八",
      hint: tomorrowClassAdvice
        ? tomorrowClassAdvice.detail
        : "明天没有 08:00 早课，按自己舒适的节奏慢慢入睡",
    },
  ];

  const selectedBand = zoneHighlights[activePill];
  const selectedPillObj = pills.find((p) => p.key === activePill) ?? pills[0];

  return (
    <section className="rounded-[28px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05] sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-[#E0A458]">
            <Sun className="h-3.5 w-3.5" />
            <span>{insights.energyWindows.currentZoneLabel}</span>
          </div>
          <h1 className="font-sanctuary mt-1 text-xl font-semibold text-[#F2EDE4] sm:text-[22px]">
            24 小时精力与泊岸节律
          </h1>
        </div>
        <span className="rounded-full bg-white/[0.05] px-3 py-1 text-xs tabular-nums text-[#F2EDE4]">
          此刻 {nowParts.hhmm}
        </span>
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-[#ABA7A0]">
        {insights.energyWindows.currentAdvice}
      </p>

      {/* 24h Rise x Oura Style SVG Curve */}
      <div className="mt-4">
        <svg
          viewBox="0 0 560 164"
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label="今日 00:00 至 24:00 昼夜精力曲线"
        >
          <defs>
            <linearGradient id="v4CurveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#9A9ED6" />
              <stop offset="38%" stopColor="#E0A458" />
              <stop offset="68%" stopColor="#7CA98E" />
              <stop offset="100%" stopColor="#E0A458" />
            </linearGradient>
            <linearGradient id="v4CurveFill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(224, 164, 88, 0.24)" />
              <stop offset="65%" stopColor="rgba(124, 169, 142, 0.08)" />
              <stop offset="100%" stopColor="rgba(19, 22, 36, 0)" />
            </linearGradient>
          </defs>

          {/* Highlight band for selected window */}
          {selectedBand && (
            <rect
              x={selectedBand.x}
              y={14}
              width={selectedBand.width}
              height={120}
              rx={12}
              fill={
                activePill === "dip"
                  ? "rgba(124, 169, 142, 0.10)"
                  : activePill === "early"
                    ? "rgba(154, 158, 214, 0.10)"
                    : "rgba(224, 164, 88, 0.10)"
              }
            />
          )}

          {/* Subtle midline */}
          <line
            x1="18"
            y1="82"
            x2="542"
            y2="82"
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="4 4"
          />

          <path d={areaPath} fill="url(#v4CurveFill)" />
          <path
            d={linePath}
            fill="none"
            stroke="url(#v4CurveStroke)"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Glowing "此刻" vertical marker */}
          <line
            x1={nowX}
            y1={16}
            x2={nowX}
            y2={134}
            stroke="rgba(242, 237, 228, 0.35)"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
          <circle cx={nowX} cy={nowY} r="9" fill="rgba(224, 164, 88, 0.22)" />
          <circle
            cx={nowX}
            cy={nowY}
            r="4.5"
            fill="#F2EDE4"
            stroke="#090B12"
            strokeWidth="1.5"
          />
          <text
            x={Math.max(36, Math.min(524, nowX))}
            y={12}
            textAnchor="middle"
            fill="#F2EDE4"
            fontSize="10"
            className="tabular-nums"
          >
            此刻
          </text>

          {/* X Axis Ticks */}
          {[
            { label: "00:00", x: 18 },
            { label: "06:00", x: 154 },
            { label: "12:00", x: 291 },
            { label: "18:00", x: 428 },
            { label: "24:00", x: 542 },
          ].map((tick) => (
            <text
              key={tick.label}
              x={tick.x}
              y={154}
              textAnchor={
                tick.x === 18 ? "start" : tick.x === 542 ? "end" : "middle"
              }
              fill="#74727A"
              fontSize="10"
              className="tabular-nums"
            >
              {tick.label}
            </text>
          ))}
        </svg>
      </div>

      {/* Interactive Window Pills */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {pills.map((pill) => {
          const active = activePill === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => setActivePill(pill.key)}
              className={`rounded-2xl px-3 py-2 text-left transition-colors ${
                active
                  ? "bg-[#E0A458]/16 ring-1 ring-[#E0A458]/35"
                  : "bg-[#090B12]/45 hover:bg-white/[0.04]"
              }`}
            >
              <div className="text-[11px] text-[#ABA7A0]">{pill.label}</div>
              <div className="mt-0.5 truncate text-xs font-medium tabular-nums text-[#F2EDE4]">
                {pill.value}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-start gap-2 rounded-2xl bg-[#090B12]/45 px-3.5 py-2.5 text-xs text-[#ABA7A0]">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E0A458]" />
        <span>{selectedPillObj.hint}</span>
      </div>

      {/* Tomorrow First Class Anchor */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-3 text-xs">
        <div className="flex items-center gap-2 text-[#F2EDE4]">
          {tomorrowClassAdvice?.hasEarlyClass ? (
            <GraduationCap className="h-4 w-4 text-[#E0A458]" />
          ) : (
            <Moon className="h-4 w-4 text-[#7CA98E]" />
          )}
          <span>
            {tomorrowClassAdvice?.headline ||
              "明早无课表早课 · 按自己的节奏安心入睡"}
          </span>
        </div>
        <span className="tabular-nums text-[11px] text-[#7CA98E]">
          建议 {tomorrowClassAdvice?.recommendedBedtime ?? targetBedtime} 入睡
        </span>
      </div>
    </section>
  );
}
