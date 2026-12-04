"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Clock,
  Coffee,
  Eye,
  GraduationCap,
  Moon,
  Sparkles,
  Sun,
  Utensils,
} from "lucide-react";
import type { InsightsAnalytics, Locale, TomorrowClassAdvice } from "@/lib/types";
import { getShanghaiPartsFromIso, t } from "./types-ui";

interface EnergyCurveHeroProps {
  insights: InsightsAnalytics;
  tomorrowClassAdvice: TomorrowClassAdvice | null;
  targetBedtime: string;
  serverNowIso: string;
  locale: Locale;
  hasCaffeineLogs: boolean;
  hasChronotypeCalibrated?: boolean;
  onOpenChronotypeQuiz?: () => void;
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
  locale,
  hasCaffeineLogs,
  hasChronotypeCalibrated = false,
  onOpenChronotypeQuiz,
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
  const energyCurve = insights.energyCurve;
  const caffeineImpact = insights.caffeineImpact;

  const { linePath, areaPath, caffeinePath, nowX, nowY, zoneHighlights } = useMemo(() => {
    const W = 560;
    const H = 160;
    const padX = 18;
    const padTop = 22;
    const padBottom = 26;
    const plotW = W - padX * 2;
    const plotH = H - padTop - padBottom;

    const toSvgPts = (curve: typeof energyCurve) =>
      curve.map((pt) => ({
        x: padX + (pt.hour / 23) * plotW,
        y: padTop + (1 - Math.max(0, Math.min(100, pt.energy)) / 100) * plotH,
        pt,
      }));

    const pts = toSvgPts(energyCurve);
    const d = buildSmoothPath(pts);
    const firstX = pts[0]?.x ?? padX;
    const lastX = pts[pts.length - 1]?.x ?? W - padX;
    const baselineY = H - padBottom;
    const area = `${d} L ${lastX.toFixed(1)} ${baselineY} L ${firstX.toFixed(1)} ${baselineY} Z`;

    const cafCurve = caffeineImpact?.adjustedEnergyCurve ?? [];
    const cafPath =
      hasCaffeineLogs && cafCurve.length === energyCurve.length
        ? buildSmoothPath(toSvgPts(cafCurve))
        : null;

    const clampedHour = Math.max(0, Math.min(23, nowHourFloat));
    const idxLow = Math.floor(clampedHour);
    const idxHigh = Math.min(23, idxLow + 1);
    const frac = clampedHour - idxLow;
    const eLow = energyCurve[idxLow]?.energy ?? 50;
    const eHigh = energyCurve[idxHigh]?.energy ?? eLow;
    const interpE = eLow + (eHigh - eLow) * frac;

    const nx = padX + (clampedHour / 23) * plotW;
    const ny = padTop + (1 - interpE / 100) * plotH;

    const findBand = (zone: string) => {
      const matching = pts.filter((p) => p.pt.zone === zone);
      if (matching.length === 0) return null;
      const minX = Math.max(padX, matching[0].x - 8);
      const maxX = Math.min(W - padX, matching[matching.length - 1].x + 8);
      return {
        x: Number(minX.toFixed(1)),
        width: Number(Math.max(24, maxX - minX).toFixed(1)),
      };
    };

    return {
      linePath: d,
      areaPath: area,
      caffeinePath: cafPath,
      nowX: Number(nx.toFixed(1)),
      nowY: Number(ny.toFixed(1)),
      zoneHighlights: {
        peak: findBand("morning_peak"),
        dip: findBand("afternoon_dip"),
        melatonin: findBand("melatonin") || findBand("wind_down"),
        early: findBand("wake_ramp"),
      },
    };
  }, [energyCurve, caffeineImpact, hasCaffeineLogs, nowHourFloat]);

  const pills: Array<{ key: WindowKey; label: string; value: string; hint: string }> = [
    {
      key: "peak",
      label: t(locale, "深度攻坚", "Deep Focus"),
      value: insights.energyWindows.morningPeak,
      hint: t(
        locale,
        "上午清醒度最高，适合写代码、推导与高难度课程任务",
        "Your sharpest cognitive window—best for coding, problem sets, and heavy reading.",
      ),
    },
    {
      key: "dip",
      label: t(locale, "午后小睡", "Midday Nap"),
      value: insights.energyWindows.afternoonDip,
      hint: t(
        locale,
        "昼夜节律自然低谷，留 20 分钟闭目小憩可稳稳拉回下午状态",
        "Natural circadian dip—a 20-minute rest restores afternoon clarity without grogginess.",
      ),
    },
    {
      key: "melatonin",
      label: t(locale, "褪黑素窗口", "Melatonin"),
      value: insights.energyWindows.melatoninWindow,
      hint: t(
        locale,
        `褪黑素开始稳步分泌，在 ${targetBedtime} 前降档收尾最省力`,
        `Melatonin rises here—dimming screens before ${targetBedtime} makes falling asleep effortless.`,
      ),
    },
    {
      key: "early",
      label: t(locale, "明日早八", "8 AM Class"),
      value: tomorrowClassAdvice?.hasEarlyClass
        ? `${tomorrowClassAdvice.firstClass?.startTime ?? "08:00"}`
        : t(locale, "无早八", "No 8 AM"),
      hint: tomorrowClassAdvice
        ? tomorrowClassAdvice.detail
        : t(
            locale,
            "明天没有 08:00 早课，按自己舒适的节奏慢慢入睡",
            "No 08:00 class tomorrow—wind down at your natural pace.",
          ),
    },
  ];

  const selectedBand = zoneHighlights[activePill];
  const selectedPillObj = pills.find((p) => p.key === activePill) ?? pills[0];

  return (
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 backdrop-blur-xl sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-amber)]">
            <Sun className="h-3.5 w-3.5" />
            <span>{insights.energyWindows.currentZoneLabel}</span>
          </div>
          <h1 className="font-sanctuary mt-1 text-xl font-semibold text-[var(--text-primary)] sm:text-[22px]">
            {t(locale, "24 小时精力与泊岸节律", "24h Energy & Wind-Down Rhythm")}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {hasChronotypeCalibrated && insights.circadianLifestyleWindows && (
            <span className="rounded-full bg-[var(--accent-sage-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-sage)]">
              {locale === "en"
                ? insights.circadianLifestyleWindows.chronotypeLabelEn
                : insights.circadianLifestyleWindows.chronotypeLabelZh}
            </span>
          )}
          {onOpenChronotypeQuiz && (
            <button
              type="button"
              onClick={onOpenChronotypeQuiz}
              className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Clock className="h-3 w-3 text-[var(--accent-amber)]" />
              <span>{t(locale, "校准生物钟", "Body Clock Check")}</span>
            </button>
          )}
          {hasCaffeineLogs && caffeineImpact && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-dusk-soft)] px-2.5 py-1 text-[11px] tabular-nums text-[var(--accent-dusk)]">
              <Coffee className="h-3 w-3" />
              <span>
                {t(
                  locale,
                  `${targetBedtime} 预计残留 ${caffeineImpact.bedtimeResidualMg} mg`,
                  `Est. ${caffeineImpact.bedtimeResidualMg} mg at ${targetBedtime}`,
                )}
              </span>
            </span>
          )}
          <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs tabular-nums text-[var(--text-primary)]">
            {t(locale, "此刻", "Now")} {nowParts.hhmm}
          </span>
        </div>
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        {insights.energyWindows.currentAdvice}
      </p>

      {/* 24h Rise x Oura Style SVG Curve */}
      <div className="mt-4">
        <svg
          viewBox="0 0 560 164"
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label={t(locale, "今日 00:00 至 24:00 昼夜精力曲线", "24-hour energy curve")}
        >
          <defs>
            <linearGradient id="v4CurveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--accent-lavender)" />
              <stop offset="38%" stopColor="var(--accent-amber)" />
              <stop offset="68%" stopColor="var(--accent-sage)" />
              <stop offset="100%" stopColor="var(--accent-amber)" />
            </linearGradient>
            <linearGradient id="v4CurveFill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--accent-amber)" stopOpacity="0.22" />
              <stop offset="65%" stopColor="var(--accent-sage)" stopOpacity="0.07" />
              <stop offset="100%" stopColor="var(--accent-sage)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {selectedBand && (
            <rect
              x={selectedBand.x}
              y={14}
              width={selectedBand.width}
              height={120}
              rx={12}
              fill={
                activePill === "dip"
                  ? "var(--accent-sage-soft)"
                  : activePill === "early"
                    ? "var(--accent-lavender-soft)"
                    : "var(--accent-amber-soft)"
              }
            />
          )}

          <line
            x1="18"
            y1="82"
            x2="542"
            y2="82"
            stroke="var(--border-hairline)"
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

          {/* Secondary Dashed Curve: Caffeine-Adjusted Alertness */}
          {caffeinePath && (
            <path
              d={caffeinePath}
              fill="none"
              stroke="var(--accent-dusk)"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
          )}

          <line
            x1={nowX}
            y1={16}
            x2={nowX}
            y2={134}
            stroke="var(--text-muted)"
            strokeWidth="1.25"
            strokeDasharray="3 3"
          />
          <circle cx={nowX} cy={nowY} r="9" fill="var(--accent-amber-soft)" />
          <circle
            cx={nowX}
            cy={nowY}
            r="4.5"
            fill="var(--text-primary)"
            stroke="var(--bg-canvas)"
            strokeWidth="1.5"
          />
          <text
            x={Math.max(36, Math.min(524, nowX))}
            y={12}
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            className="tabular-nums"
          >
            {t(locale, "此刻", "Now")}
          </text>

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
              fill="var(--text-muted)"
              fontSize="10"
              className="tabular-nums"
            >
              {tick.label}
            </text>
          ))}
        </svg>

        {hasCaffeineLogs && caffeineImpact && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 border-t-2 border-dashed border-[var(--accent-dusk)]" />
              <span>
                {t(locale, "虚线：咖啡因半衰期叠加唤醒曲线", "Dashed: Caffeine alertness overlay")}
              </span>
            </span>
            <span className="text-[var(--accent-dusk)]">
              {locale === "en" ? caffeineImpact.cutoffAdviceEn : caffeineImpact.cutoffAdviceZh}
            </span>
          </div>
        )}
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
                  ? "bg-[var(--accent-amber-soft)] ring-1 ring-[var(--accent-amber)]/35"
                  : "bg-[var(--bg-subtle)] hover:opacity-90"
              }`}
            >
              <div className="text-[11px] text-[var(--text-secondary)]">{pill.label}</div>
              <div className="mt-0.5 truncate text-xs font-medium tabular-nums text-[var(--text-primary)]">
                {pill.value}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-start gap-2 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />
        <span>{selectedPillObj.hint}</span>
      </div>

      {/* Subtle 90m Pre-Sleep Dim-Light Zeitgeber Cue */}
      {insights.zeitgeber && (
        <div
          className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-[11px] ${
            insights.zeitgeber.dimLightWindowActive
              ? "border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
              : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 shrink-0" />
            <span>
              {locale === "en"
                ? insights.zeitgeber.cueTextEn
                : insights.zeitgeber.cueTextZh}
            </span>
          </span>
          <span className="shrink-0 tabular-nums opacity-85">
            {t(
              locale,
              `调暗时刻 ${insights.zeitgeber.dimLightCueHHmm}`,
              `Dim at ${insights.zeitgeber.dimLightCueHHmm}`,
            )}
          </span>
        </div>
      )}

      {/* Quiet Circadian Workout & Dinner Timing Pills */}
      {insights.circadianLifestyleWindows && (
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
          <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-1.5 font-medium text-[var(--text-primary)]">
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                <span>{t(locale, "最佳运动窗", "Best Workout")}</span>
              </span>
              <span className="tabular-nums text-[var(--accent-sage)]">
                {insights.circadianLifestyleWindows.bestWorkoutWindow}
              </span>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-[var(--text-secondary)]">
              {t(
                locale,
                `剧烈运动 ${insights.circadianLifestyleWindows.lateWorkoutCutoff} 前停 · ${insights.circadianLifestyleWindows.workoutTipZh}`,
                `Cutoff ${insights.circadianLifestyleWindows.lateWorkoutCutoff} · ${insights.circadianLifestyleWindows.workoutTipEn}`,
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-1.5 font-medium text-[var(--text-primary)]">
              <span className="inline-flex items-center gap-1.5">
                <Utensils className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                <span>{t(locale, "正餐截止线", "Heavy Meal Cutoff")}</span>
              </span>
              <span className="tabular-nums text-[var(--accent-amber)]">
                {insights.circadianLifestyleWindows.heavyMealCutoff}
              </span>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-[var(--text-secondary)]">
              {locale === "en"
                ? insights.circadianLifestyleWindows.mealTipEn
                : insights.circadianLifestyleWindows.mealTipZh}
            </p>
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
        <div className="flex items-center gap-2 text-[var(--text-primary)]">
          {tomorrowClassAdvice?.hasEarlyClass ? (
            <GraduationCap className="h-4 w-4 text-[var(--accent-amber)]" />
          ) : (
            <Moon className="h-4 w-4 text-[var(--accent-sage)]" />
          )}
          <span>
            {tomorrowClassAdvice?.headline ||
              t(
                locale,
                "明早无课表早课 · 按自己的节奏安心入睡",
                "No early class tomorrow · wind down at your own pace",
              )}
          </span>
        </div>
        <span className="tabular-nums text-[11px] text-[var(--accent-sage)]">
          {t(locale, "建议", "Target")} {tomorrowClassAdvice?.recommendedBedtime ?? targetBedtime}{" "}
          {t(locale, "入睡", "bedtime")}
        </span>
      </div>
    </section>
  );
}
