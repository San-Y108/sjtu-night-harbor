"use client";

import type { Locale } from "@/lib/types";
import { t } from "../types-ui";

interface PeacefulnessSliderProps {
  value: number;
  locale: Locale;
  onChange: (val: number) => void;
}

export function PeacefulnessSlider({ value, locale, onChange }: PeacefulnessSliderProps) {
  const pct = (value / 10) * 100;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[var(--text-primary)]">
          {t(locale, "昨晚睡得踏实吗？", "How restful did last night feel?")}
        </span>
        <span className="rounded-full bg-[var(--accent-amber-soft)] px-2.5 py-0.5 font-medium tabular-nums text-[var(--accent-amber)]">
          {value} / 10
        </span>
      </div>

      <div className="relative flex h-10 items-center">
        <div className="pointer-events-none absolute inset-x-0 h-2 rounded-full bg-[var(--bg-subtle)]" />
        <div
          className="pointer-events-none absolute left-0 h-2 rounded-full"
          style={{
            width: `${pct}%`,
            background: "linear-gradient(90deg, var(--accent-lavender), var(--accent-amber))",
          }}
        />
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={t(locale, "昨晚睡得踏实程度 0 到 10", "Sleep restfulness from 0 to 10")}
          className="twilight-slider relative z-10 w-full"
        />
      </div>
    </div>
  );
}
