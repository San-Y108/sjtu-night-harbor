"use client";

import { useState } from "react";
import type { DailyInsightPoint } from "@/lib/types";

interface SleepDebtChartProps {
  dailySeries: DailyInsightPoint[];
  sleepDebtHours: number;
  debtRecoveryTip: string;
}

export function SleepDebtChart({
  dailySeries,
  sleepDebtHours,
  debtRecoveryTip,
}: SleepDebtChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number>(
    Math.max(0, dailySeries.length - 1),
  );

  if (dailySeries.length === 0) {
    return (
      <section className="rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
        <h2 className="text-sm font-semibold text-[#F2EDE4]">近 7 日睡眠时长与睡眠债</h2>
        <p className="mt-2 text-xs text-[#ABA7A0]">
          记下今早的睡眠后，这里会慢慢长出你的 7 天睡够曲线。
        </p>
      </section>
    );
  }

  const safeIdx = Math.min(selectedIdx, dailySeries.length - 1);
  const selected = dailySeries[safeIdx];
  const maxHours = Math.max(
    9.5,
    ...dailySeries.map((d) => Math.max(d.sleepHours, d.targetHours) + 0.5),
  );
  const targetHours = dailySeries[0]?.targetHours ?? 7.5;
  const targetY = 120 - (targetHours / maxHours) * 96;

  return (
    <section className="rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#F2EDE4]">
            近 7 日睡眠时长与目标线
          </h2>
          <p className="mt-0.5 text-xs text-[#ABA7A0]">{debtRecoveryTip}</p>
        </div>
        <span className="rounded-full bg-[#E0A458]/14 px-3 py-1 text-xs tabular-nums text-[#E0A458]">
          累计睡眠债 {sleepDebtHours}h
        </span>
      </div>

      {/* Rounded SVG Bar Chart */}
      <div className="mt-4">
        <svg
          viewBox="0 0 360 152"
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label="近 7 天睡眠时长柱状图"
        >
          {/* Dashed Target Hours Line */}
          <line
            x1="12"
            y1={targetY}
            x2="348"
            y2={targetY}
            stroke="rgba(124, 169, 142, 0.5)"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x="348"
            y={targetY - 5}
            textAnchor="end"
            fill="#7CA98E"
            fontSize="9.5"
            className="tabular-nums"
          >
            目标 {targetHours}h
          </text>

          {dailySeries.map((day, idx) => {
            const count = dailySeries.length;
            const slotW = 336 / Math.max(count, 1);
            const barW = Math.min(28, slotW * 0.52);
            const cx = 12 + slotW * idx + slotW / 2;
            const barH = Math.max(8, (day.sleepHours / maxHours) * 96);
            const y = 120 - barH;
            const isSelected = idx === safeIdx;
            const metTarget = day.sleepHours >= day.targetHours - 0.3;

            return (
              <g
                key={day.date}
                onClick={() => setSelectedIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={cx - barW / 2}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={8}
                  fill={
                    metTarget
                      ? isSelected
                        ? "#7CA98E"
                        : "rgba(124, 169, 142, 0.65)"
                      : isSelected
                        ? "#E0A458"
                        : "rgba(224, 164, 88, 0.55)"
                  }
                />
                {isSelected && (
                  <text
                    x={cx}
                    y={y - 6}
                    textAnchor="middle"
                    fill="#F2EDE4"
                    fontSize="10"
                    className="tabular-nums"
                  >
                    {day.sleepHours}h
                  </text>
                )}
                <text
                  x={cx}
                  y={136}
                  textAnchor="middle"
                  fill={isSelected ? "#F2EDE4" : "#74727A"}
                  fontSize="10"
                >
                  {day.weekdayLabel}
                </text>
                {day.has8amNextDay && (
                  <text
                    x={cx}
                    y={149}
                    textAnchor="middle"
                    fill="#9A9ED6"
                    fontSize="8.5"
                  >
                    早八
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Day Interactive Readout */}
      {selected && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#090B12]/50 px-3.5 py-2.5 text-xs">
          <span className="font-medium text-[#F2EDE4]">
            {selected.date}（{selected.weekdayLabel}
            {selected.has8amNextDay ? " · 次日早八" : ""}）
          </span>
          <span className="tabular-nums text-[#ABA7A0]">
            睡了 {selected.sleepHours}h · 踏实度 {selected.sqsScore}/10 ·{" "}
            {selected.delayGapMin > 0
              ? `比目标晚 ${selected.delayGapMin}m`
              : `提前 ${Math.abs(selected.delayGapMin)}m`}
          </span>
        </div>
      )}
    </section>
  );
}
