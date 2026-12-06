"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  buildCalendarCellShortStatus,
  buildCalendarCellStatus,
  formatWearableLabel,
} from "@/lib/sleep-app/copy-engine";
import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import type { AppTheme, SleepDayRecord } from "@/lib/sleep-app/types";

interface SleepCalendarViewProps {
  theme: AppTheme;
  calendarDays: SleepDayRecord[];
}

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

export function SleepCalendarView({ theme, calendarDays }: SleepCalendarViewProps) {
  const latestDate =
    calendarDays[calendarDays.length - 1]?.date || getShanghaiDateStr(new Date());
  const [cursorYm, setCursorYm] = useState(latestDate.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(latestDate);

  const isNight = theme === "night";
  const cardBase = isNight
    ? "border-[#282C35] bg-[#1B1E24] text-[#EFECE6]"
    : "border-[#E7E3DA] bg-white text-[#1C1B18]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const { year, month, cells, stats, recordMap } = useMemo(() => {
    const [yStr, mStr] = cursorYm.split("-");
    const y = Number(yStr) || 2026;
    const m = Number(mStr) || 12;
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const firstDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;

    const map = new Map<string, SleepDayRecord>();
    let earlyCount = 0;
    let actionDoneCount = 0;
    let experienceCount = 0;

    for (const r of calendarDays) {
      map.set(r.date, r);
      if (r.date.startsWith(`${yStr}-${mStr}`)) {
        if (r.isEarlySleep) earlyCount += 1;
        if (r.actionCompleted) actionDoneCount += 1;
        else experienceCount += 1;
      }
    }

    const gridCells: Array<{
      key: string;
      dayNum: number | null;
      dateStr: string;
      record: SleepDayRecord | null;
    }> = [];

    for (let i = 0; i < firstDow; i++) {
      gridCells.push({ key: `pad-${i}`, dayNum: null, dateStr: "", record: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${yStr}-${mStr}-${String(d).padStart(2, "0")}`;
      gridCells.push({
        key: ds,
        dayNum: d,
        dateStr: ds,
        record: map.get(ds) ?? null,
      });
    }

    return {
      year: y,
      month: m,
      cells: gridCells,
      stats: { earlyCount, actionDoneCount, experienceCount },
      recordMap: map,
    };
  }, [calendarDays, cursorYm]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(year, month - 1 + delta, 1);
    const nextY = dt.getFullYear();
    const nextM = String(dt.getMonth() + 1).padStart(2, "0");
    setCursorYm(`${nextY}-${nextM}`);
  };

  const selectedRecord = recordMap.get(selectedDate) ?? null;

  return (
    <div className="space-y-3.5 pb-6" data-testid="calendar-page">
      <section className={`rounded-2xl border p-4 ${cardBase}`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">睡眠习惯日历</h2>
            <p className={`text-xs ${mutedText}`}>早睡标绿，晚睡标红，每晚尝试都算数</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="上个月"
              className={`rounded-lg border p-1.5 ${
                isNight ? "border-[#2E323C] hover:bg-[#242830]" : "border-[#E5E1D8] hover:bg-[#F5F2EA]"
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[82px] text-center text-xs font-medium">
              {year}年{month}月
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="下个月"
              className={`rounded-lg border p-1.5 ${
                isNight ? "border-[#2E323C] hover:bg-[#242830]" : "border-[#E5E1D8] hover:bg-[#F5F2EA]"
              }`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div
            className={`rounded-xl px-2 py-2 ${
              isNight ? "bg-[#1A3528] text-[#BBF7D0]" : "bg-[#DCFCE7] text-[#14532D]"
            }`}
          >
            <div className="text-base font-semibold">{stats.earlyCount}</div>
            <div className="text-[11px]">本月早睡天</div>
          </div>
          <div
            className={`rounded-xl px-2 py-2 ${
              isNight ? "bg-[#242830] text-[#E5E1D8]" : "bg-[#F3EFE6] text-[#3F3B34]"
            }`}
          >
            <div className="text-base font-semibold">{stats.actionDoneCount}</div>
            <div className="text-[11px]">完成小动作</div>
          </div>
          <div
            className={`rounded-xl px-2 py-2 ${
              isNight ? "bg-[#3C1F24] text-[#FECACA]" : "bg-[#FEE2E2] text-[#7F1D1D]"
            }`}
          >
            <div className="text-base font-semibold">{stats.experienceCount}</div>
            <div className="text-[11px]">积累经验天</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-medium opacity-70">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            if (cell.dayNum === null) {
              return <div key={cell.key} className="h-14" />;
            }
            const rec = cell.record;
            const isSelected = cell.dateStr === selectedDate;
            let cellStyle = isNight
              ? "bg-[#15171C] border-[#262A33] text-[#9D9890]"
              : "bg-[#FAF9F5] border-[#EBE7DE] text-[#6E6A63]";

            if (rec) {
              if (rec.isEarlySleep) {
                cellStyle = isNight
                  ? "bg-[#1A3528] border-[#2C5B42] text-[#BBF7D0]"
                  : "bg-[#DCFCE7] border-[#A7F3D0] text-[#14532D]";
              } else if (rec.actionCompleted) {
                cellStyle = isNight
                  ? "bg-[#362026] border-[#3F7A59] text-[#FECDD3]"
                  : "bg-[#FFF1F2] border-[#86EFAC] text-[#881337]";
              } else {
                cellStyle = isNight
                  ? "bg-[#3C1F24] border-[#613139] text-[#FECACA]"
                  : "bg-[#FEE2E2] border-[#FECACA] text-[#7F1D1D]";
              }
            }

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr)}
                data-testid={`calendar-cell-${cell.dateStr}`}
                className={`flex h-14 flex-col justify-between rounded-lg border p-1 text-left transition ${cellStyle} ${
                  isSelected
                    ? isNight
                      ? "ring-2 ring-current ring-offset-1 ring-offset-[#1B1E24]"
                      : "ring-2 ring-current ring-offset-1 ring-offset-white"
                    : ""
                }`}
              >
                <div className="flex w-full items-center justify-between text-[11px] font-semibold leading-none">
                  <span>{cell.dayNum}</span>
                  {rec && (
                    <span className="text-[10px]">
                      {rec.actionCompleted ? "✓" : "记"}
                    </span>
                  )}
                </div>
                {rec && (
                  <div className="w-full space-y-0.5 leading-tight">
                    <p className="truncate text-[9px] font-medium">{rec.actionShortTag}</p>
                    <p className="truncate text-[8px] opacity-85">
                      {buildCalendarCellShortStatus(rec)}
                    </p>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section className={`rounded-2xl border p-4 ${cardBase}`} data-testid="calendar-day-detail">
        {selectedRecord ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{selectedRecord.date} 当晚记录</h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  selectedRecord.isEarlySleep
                    ? isNight
                      ? "bg-[#1A3528] text-[#BBF7D0]"
                      : "bg-[#DCFCE7] text-[#166534]"
                    : isNight
                      ? "bg-[#3C1F24] text-[#FECACA]"
                      : "bg-[#FEE2E2] text-[#991B1B]"
                }`}
              >
                {selectedRecord.isEarlySleep ? "早睡" : "晚睡"} - 入睡 {selectedRecord.bedtime}
              </span>
            </div>
            <p className="text-sm">今夜小动作：{selectedRecord.actionLabel}</p>
            <p className={`text-xs ${mutedText}`}>
              状态反馈：
              <span className="font-medium">
                {buildCalendarCellStatus(selectedRecord)}
              </span>
              {" | "}记录来源：{formatWearableLabel(selectedRecord.wearableSource)}
            </p>
          </div>
        ) : (
          <p className={`text-xs ${mutedText}`}>
            {selectedDate} 暂无睡前记录。点击有颜色的日期格子可查看那天做出的努力与结果。
          </p>
        )}
      </section>
    </div>
  );
}
