"use client";

import { useMemo } from "react";

interface EnergyWaveProps {
  totalSleepMin: number;
  morningEnergy: 1 | 2 | 3 | 4 | 5;
  targetBedtime: string;
}

export function EnergyWave({
  totalSleepMin,
  morningEnergy,
  targetBedtime,
}: EnergyWaveProps) {
  const isLightMode = totalSleepMin < 360 || morningEnergy <= 2;

  const { linePath, areaPath, dipY, peakY } = useMemo(() => {
    const yMorning = isLightMode ? 52 : 34;
    const yPeak = isLightMode ? 36 : 20;
    const yDip = isLightMode ? 88 : 74;
    const yAfternoon = isLightMode ? 56 : 36;
    const yEvening = 84;

    const d = [
      `M 14 ${yMorning}`,
      `C 46 ${yMorning - 10}, 74 ${yPeak}, 102 ${yPeak}`,
      `C 134 ${yPeak}, 152 ${yDip}, 182 ${yDip}`,
      `C 212 ${yDip}, 234 ${yAfternoon}, 264 ${yAfternoon}`,
      `C 294 ${yAfternoon}, 318 ${yEvening - 6}, 346 ${yEvening}`,
    ].join(" ");

    const area = `${d} L 346 108 L 14 108 Z`;
    return { linePath: d, areaPath: area, dipY: yDip, peakY: yPeak };
  }, [isLightMode]);

  return (
    <div className="rounded-2xl bg-[#090B12]/55 px-3.5 pt-3 pb-2">
      <div className="mb-1 flex items-center justify-between text-[11px] text-[#ABA7A0]">
        <span>今日精力节律预测</span>
        <span className="text-[#7CA98E]">
          {isLightMode ? "轻量护航节奏" : "稳态推进节奏"}
        </span>
      </div>

      <svg
        viewBox="0 0 360 124"
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="今日昼夜精力与午后小憩波峰曲线"
      >
        <defs>
          <linearGradient id="energyLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#E0A458" />
            <stop offset="50%" stopColor="#7CA98E" />
            <stop offset="100%" stopColor="#9298BE" />
          </linearGradient>
          <linearGradient id="energyAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(124, 169, 142, 0.24)" />
            <stop offset="100%" stopColor="rgba(124, 169, 142, 0.0)" />
          </linearGradient>
        </defs>

        <rect
          x="156"
          y="10"
          width="52"
          height="96"
          rx="10"
          fill="rgba(124, 169, 142, 0.06)"
        />
        <path d={areaPath} fill="url(#energyAreaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="url(#energyLineGrad)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        <circle cx="102" cy={peakY} r="3.5" fill="#E0A458" />
        <text x="102" y={peakY - 8} textAnchor="middle" fill="#E0A458" fontSize="9.5">
          黄金专注窗
        </text>

        <circle cx="182" cy={dipY} r="3.5" fill="#7CA98E" />
        <text x="182" y={dipY + 14} textAnchor="middle" fill="#7CA98E" fontSize="9.5">
          13:30 20m 小憩
        </text>

        <text x="16" y="118" fill="#74727A" fontSize="9.5" className="tabular-nums">
          08:00
        </text>
        <text x="102" y="118" textAnchor="middle" fill="#74727A" fontSize="9.5" className="tabular-nums">
          10:30
        </text>
        <text x="182" y="118" textAnchor="middle" fill="#74727A" fontSize="9.5" className="tabular-nums">
          13:30
        </text>
        <text x="264" y="118" textAnchor="middle" fill="#74727A" fontSize="9.5" className="tabular-nums">
          16:30
        </text>
        <text x="344" y="118" textAnchor="end" fill="#74727A" fontSize="9.5" className="tabular-nums">
          {targetBedtime}
        </text>
      </svg>
    </div>
  );
}

interface PeacefulnessSliderProps {
  value: number;
  onChange: (val: number) => void;
}

export function PeacefulnessSlider({ value, onChange }: PeacefulnessSliderProps) {
  const pct = (value / 10) * 100;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#F2EDE4]">昨晚睡得踏实吗？</span>
        <span className="rounded-full bg-[#E0A458]/16 px-2.5 py-0.5 font-medium tabular-nums text-[#E0A458]">
          {value} / 10
        </span>
      </div>

      <div className="relative flex h-10 items-center">
        <div className="pointer-events-none absolute inset-x-0 h-2 rounded-full bg-white/[0.08]" />
        <div
          className="pointer-events-none absolute left-0 h-2 rounded-full bg-gradient-to-r from-[#9298BE] to-[#E0A458]"
          style={{ width: `${pct}%` }}
        />
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="昨晚睡得踏实程度 0 到 10"
          className="twilight-slider relative z-10 w-full"
        />
      </div>
    </div>
  );
}
