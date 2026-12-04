"use client";

import { useMemo, useState } from "react";
import { Sliders } from "lucide-react";
import type { Locale, UserProfile } from "@/lib/types";
import { t } from "./types-ui";

interface WhatIfSimulatorCardProps {
  profile: UserProfile;
  locale: Locale;
}

function minToHHmm(totalMin: number): string {
  const normalized = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function WhatIfSimulatorCard({ profile, locale }: WhatIfSimulatorCardProps) {
  // Bedtime offset from 22:00 (0 = 22:00 .. 16 = 02:00 next day, 15m steps)
  const [bedStep, setBedStep] = useState(6); // default 23:30
  // Caffeine step: -1 = None, 0..20 = 10:00..20:00 (30m steps)
  const [caffeineStep, setCaffeineStep] = useState(11); // default 15:30

  const sim = useMemo(() => {
    const bedMinFromMidnight = 22 * 60 + bedStep * 15; // 1320 .. 1560 (02:00)
    const bedHHmm = minToHHmm(bedMinFromMidnight);

    const [whStr, wmStr] = (profile.wakeTimeTarget || "07:30").split(":");
    const wakeMin = 24 * 60 + (Number(whStr) || 7) * 60 + (Number(wmStr) || 30);

    let residualMg = 0;
    let cafHHmm: string | null = null;
    if (caffeineStep >= 0) {
      const cafMin = 10 * 60 + caffeineStep * 30;
      cafHHmm = minToHHmm(cafMin);
      const elapsedHours = Math.max(0, (bedMinFromMidnight - cafMin) / 60);
      residualMg = Math.round(140 * Math.pow(0.5, elapsedHours / 5));
    }

    const onsetMin = Math.min(48, 12 + Math.round(residualMg * 0.42));
    const sleepMin = Math.max(180, wakeMin - bedMinFromMidnight - onsetMin);
    const sleepHours = Math.round((sleepMin / 60) * 10) / 10;

    // Morning peak readiness (0-100) reflecting sleep length + low residual caffeine
    const durationScore = Math.min(82, Math.max(35, Math.round((sleepHours / 8) * 78)));
    const penalty = Math.min(18, Math.round(residualMg * 0.25));
    const morningPeakScore = Math.max(30, Math.min(98, durationScore + 18 - penalty));

    return {
      bedHHmm,
      cafHHmm,
      residualMg,
      onsetMin,
      sleepHours,
      morningPeakScore,
    };
  }, [bedStep, caffeineStep, profile.wakeTimeTarget]);

  const compareEarlierCaffeine = useMemo(() => {
    if (caffeineStep <= 6) return null; // already <= 13:00
    const bedMin = 22 * 60 + bedStep * 15;
    const curCafMin = 10 * 60 + caffeineStep * 30;
    const earlyCafMin = 13 * 60;
    const curRes = 140 * Math.pow(0.5, Math.max(0, (bedMin - curCafMin) / 60) / 5);
    const earlyRes = 140 * Math.pow(0.5, Math.max(0, (bedMin - earlyCafMin) / 60) / 5);
    const savedOnset = Math.max(5, Math.round((curRes - earlyRes) * 0.42));
    return savedOnset;
  }, [bedStep, caffeineStep]);

  return (
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Sliders className="h-4 w-4 text-[var(--accent-amber)]" />
            <span>
              {t(locale, "作息与咖啡因「假设推演」模拟器", "Bedtime & Caffeine What-If Simulator")}
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {t(
              locale,
              "拖动滑块，提前预演今天最后一口咖啡和上床时间对明早精力的真实影响",
              "Slide to preview how tonight's bedtime and last caffeine timing shape tomorrow morning",
            )}
          </p>
        </div>
        <span className="rounded-full bg-[var(--accent-sage-soft)] px-3 py-1 text-xs font-medium tabular-nums text-[var(--accent-sage)]">
          {t(locale, "明早高峰状态", "Morning Peak")} {sim.morningPeakScore}/100
        </span>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {/* Slider 1: Simulated Bedtime */}
        <div className="space-y-1.5 rounded-2xl bg-[var(--bg-subtle)] p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-primary)]">
              {t(locale, "模拟上床时间", "Simulated Bedtime")}
            </span>
            <span className="rounded-full bg-[var(--accent-amber-soft)] px-2.5 py-0.5 font-semibold tabular-nums text-[var(--accent-amber)]">
              {sim.bedHHmm}
            </span>
          </div>
          <div className="relative flex h-9 items-center">
            <div className="pointer-events-none absolute inset-x-0 h-2 rounded-full bg-[var(--border-hairline)]" />
            <div
              className="pointer-events-none absolute left-0 h-2 rounded-full bg-[var(--accent-amber)]"
              style={{ width: `${(bedStep / 16) * 100}%` }}
            />
            <input
              type="range"
              min={0}
              max={16}
              step={1}
              value={bedStep}
              onChange={(e) => setBedStep(Number(e.target.value))}
              aria-label={t(locale, "模拟上床时间", "Simulated bedtime")}
              className="twilight-slider relative z-10 w-full"
            />
          </div>
          <div className="flex justify-between text-[10px] tabular-nums text-[var(--text-muted)]">
            <span>22:00</span>
            <span>23:30</span>
            <span>01:00</span>
            <span>02:00</span>
          </div>
        </div>

        {/* Slider 2: Simulated Last Caffeine Time */}
        <div className="space-y-1.5 rounded-2xl bg-[var(--bg-subtle)] p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-primary)]">
              {t(locale, "模拟最后一杯咖啡/奶茶", "Last Caffeine (140mg)")}
            </span>
            <span className="rounded-full bg-[var(--accent-lavender-soft)] px-2.5 py-0.5 font-semibold tabular-nums text-[var(--accent-lavender)]">
              {sim.cafHHmm ?? t(locale, "今日不喝", "No caffeine")}
            </span>
          </div>
          <div className="relative flex h-9 items-center">
            <div className="pointer-events-none absolute inset-x-0 h-2 rounded-full bg-[var(--border-hairline)]" />
            <div
              className="pointer-events-none absolute left-0 h-2 rounded-full bg-[var(--accent-lavender)]"
              style={{ width: `${((caffeineStep + 1) / 21) * 100}%` }}
            />
            <input
              type="range"
              min={-1}
              max={20}
              step={1}
              value={caffeineStep}
              onChange={(e) => setCaffeineStep(Number(e.target.value))}
              aria-label={t(locale, "模拟最后摄入咖啡因时间", "Simulated last caffeine time")}
              className="twilight-slider relative z-10 w-full"
            />
          </div>
          <div className="flex justify-between text-[10px] tabular-nums text-[var(--text-muted)]">
            <span>{t(locale, "不喝", "None")}</span>
            <span>12:00</span>
            <span>16:00</span>
            <span>20:00</span>
          </div>
        </div>
      </div>

      {/* Live Output Strip */}
      <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-2xl bg-[var(--bg-subtle)] px-3 py-2.5">
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(locale, "睡前咖啡因残留", "Bedtime Residual")}
          </div>
          <div className="mt-0.5 text-base font-semibold tabular-nums text-[var(--accent-dusk)]">
            {sim.residualMg} mg
          </div>
        </div>
        <div className="rounded-2xl bg-[var(--bg-subtle)] px-3 py-2.5">
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(locale, "预计入睡耗时", "Est. Fall Asleep")}
          </div>
          <div className="mt-0.5 text-base font-semibold tabular-nums text-[var(--accent-amber)]">
            {sim.onsetMin} min
          </div>
        </div>
        <div className="rounded-2xl bg-[var(--bg-subtle)] px-3 py-2.5">
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(locale, "明早可获睡眠", "Sleep Duration")}
          </div>
          <div className="mt-0.5 text-base font-semibold tabular-nums text-[var(--accent-sage)]">
            {sim.sleepHours} h
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
        {compareEarlierCaffeine
          ? t(
              locale,
              `推演提示：如果把这杯咖啡提前到 13:00 前喝完，${sim.bedHHmm} 躺下时可减少约 ${compareEarlierCaffeine} 分钟辗转入睡时间。`,
              `Preview: moving caffeine before 13:00 cuts ~${compareEarlierCaffeine} min of restless sleep onset at ${sim.bedHHmm}.`,
            )
          : t(
              locale,
              `当前推演很温和：${sim.bedHHmm} 上床可稳稳守住 ${sim.sleepHours} 小时修复睡眠。`,
              `Smooth setup: turning in at ${sim.bedHHmm} protects ${sim.sleepHours}h of restorative sleep.`,
            )}
      </p>
    </section>
  );
}
