"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  buildCalendarCellShortStatus,
  buildCalendarCellStatus,
  formatWearableLabel,
} from "@/lib/sleep-app/copy-engine";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import {
  computePersonalBodyFeelProof,
  getMorningEnergyLabel,
} from "@/lib/sleep-app/psychology-loop";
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
  const latestYm = latestDate.slice(0, 7);
  const [cursorYm, setCursorYm] = useState(latestYm);
  const [selectedDate, setSelectedDate] = useState(latestDate);
  const isViewingLatestMonth = cursorYm === latestYm;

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
    triggerTactileFeedback("light");
    const dt = new Date(year, month - 1 + delta, 1);
    const nextY = dt.getFullYear();
    const nextM = String(dt.getMonth() + 1).padStart(2, "0");
    setCursorYm(`${nextY}-${nextM}`);
  };

  const handleJumpToRecent = () => {
    triggerTactileFeedback("light");
    setCursorYm(latestYm);
    setSelectedDate(latestDate);
  };

  const selectedRecord = recordMap.get(selectedDate) ?? null;
  const personalProof = useMemo(
    () => computePersonalBodyFeelProof(calendarDays),
    [calendarDays],
  );

  return (
    <div className="min-w-0 space-y-3.5 pb-6" data-testid="calendar-page">
      <section className={`min-w-0 rounded-2xl border p-4 ${cardBase}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">睡眠习惯日历</h2>
            <p className={`text-xs ${mutedText}`}>早睡标绿，前移或收尾标暖，每晚尝试都算数</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {!isViewingLatestMonth && (
              <button
                type="button"
                onClick={handleJumpToRecent}
                data-testid="calendar-back-recent-btn"
                className={`sleep-press rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  isNight
                    ? "border-[#365C43] bg-[#182B20] text-[#B7E6C7] hover:bg-[#1F3829]"
                    : "border-[#C6DACB] bg-[#EEF6F0] text-[#265035] hover:bg-[#E2EFE6]"
                }`}
              >
                回到近期
              </button>
            )}
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="上个月"
              className={`sleep-press rounded-lg border p-1.5 ${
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
              className={`sleep-press rounded-lg border p-1.5 ${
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
              isNight ? "bg-[#26221E] text-[#E6D7C3]" : "bg-[#F5EFE6] text-[#5C4B3B]"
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
              } else if (rec.isGentleShiftWin || rec.actionCompleted) {
                cellStyle = isNight
                  ? "bg-[#2A2418] border-[#4A7C59] text-[#F5E1BE]"
                  : "bg-[#FEF7E6] border-[#6FA480] text-[#5B451D]";
              } else {
                cellStyle = isNight
                  ? "bg-[#26221E] border-[#3D352E] text-[#E6D7C3]"
                  : "bg-[#F5EFE6] border-[#E6DCCD] text-[#5C4B3B]";
              }
            }

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => {
                  if (cell.dateStr !== selectedDate) {
                    triggerTactileFeedback("light");
                  }
                  setSelectedDate(cell.dateStr);
                }}
                data-testid={`calendar-cell-${cell.dateStr}`}
                className={`sleep-press flex h-14 flex-col justify-between rounded-lg border p-1 text-left ${cellStyle} ${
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

      <section className={`min-w-0 rounded-2xl border p-4 ${cardBase}`} data-testid="calendar-day-detail">
        <div key={selectedDate} className="sleep-detail-fade">
          {selectedRecord ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{selectedRecord.date} 当晚记录</h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    selectedRecord.isEarlySleep
                      ? isNight
                        ? "bg-[#1A3528] text-[#BBF7D0]"
                        : "bg-[#DCFCE7] text-[#166534]"
                      : selectedRecord.isGentleShiftWin || selectedRecord.actionCompleted
                        ? isNight
                          ? "bg-[#2A2418] text-[#F5E1BE]"
                          : "bg-[#FEF7E6] text-[#5B451D]"
                        : isNight
                          ? "bg-[#26221E] text-[#E6D7C3]"
                          : "bg-[#F5EFE6] text-[#5C4B3B]"
                  }`}
                >
                  {selectedRecord.isEarlySleep
                    ? "早睡"
                    : selectedRecord.isGentleShiftWin
                      ? "顺势前移"
                      : selectedRecord.actionCompleted
                        ? "已完成收尾"
                        : "积累经验"}{" "}
                  - 入睡 {selectedRecord.bedtime}
                </span>
              </div>
              <p className="text-sm break-words">今夜小动作：{selectedRecord.actionLabel}</p>
              <p className={`text-xs ${mutedText}`}>
                状态反馈：
                <span className="font-medium">
                  {buildCalendarCellStatus(selectedRecord)}
                </span>
                {" | "}记录来源：{formatWearableLabel(selectedRecord.wearableSource)}
                {selectedRecord.morningEnergy
                  ? ` | 次日体感：${getMorningEnergyLabel(selectedRecord.morningEnergy)}`
                  : ""}
              </p>
            </div>
          ) : (
            <p className={`text-xs ${mutedText}`}>
              {selectedDate} 暂无睡前记录。点击有颜色的日期格子可查看那天做出的努力与结果。
            </p>
          )}
        </div>
      </section>

      <section
        className={`min-w-0 rounded-2xl border p-4 ${cardBase}`}
        data-testid="calendar-personal-proof"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">我的体感印证</h3>
          <span className={`text-[11px] ${mutedText}`}>
            已记 {personalProof.totalRatedDays} 天
          </span>
        </div>
        {personalProof.hasEnoughData &&
        personalProof.goodHabitFreshPct !== null &&
        personalProof.baselineFreshPct !== null ? (
          <>
            <p className={`mt-1.5 text-xs leading-relaxed break-words ${mutedText}`}>
              {personalProof.summaryLine ||
                "最近几晚的晨起体感对照已就绪，继续按自己的节奏记录就好。"}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <div
                className={`rounded-xl px-2.5 py-2 ${
                  isNight ? "bg-[#1A3528] text-[#BBF7D0]" : "bg-[#DCFCE7] text-[#14532D]"
                }`}
              >
                <div className="text-base font-semibold">
                  {personalProof.goodHabitFreshPct}%
                </div>
                <div className="text-[11px]">早睡或收尾次日清爽</div>
              </div>
              <div
                className={`rounded-xl px-2.5 py-2 ${
                  isNight ? "bg-[#26221E] text-[#E6D7C3]" : "bg-[#F5EFE6] text-[#5C4B3B]"
                }`}
              >
                <div className="text-base font-semibold">
                  {personalProof.baselineFreshPct}%
                </div>
                <div className="text-[11px]">未完成晚睡次日清爽</div>
              </div>
            </div>
          </>
        ) : (
          <div
            data-testid="calendar-proof-progress"
            className={`mt-2.5 space-y-2 rounded-xl border px-3 py-2.5 ${
              isNight
                ? "border-[#2D323C] bg-[#15181D]"
                : "border-[#ECE8DF] bg-[#FAF9F5]"
            }`}
          >
            <p className={`text-xs leading-relaxed break-words ${mutedText}`}>
              {personalProof.summaryLine?.trim() ||
                "明早醒来随手点一下体感，慢慢积累属于你自己的真实节奏印证"}
            </p>
            <div className="grid grid-cols-6 gap-1.5" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5].map((slot) => {
                const filled = slot < Math.min(6, personalProof.totalRatedDays);
                return (
                  <span
                    key={slot}
                    className={`h-1.5 rounded-full transition-colors ${
                      filled
                        ? isNight
                          ? "bg-[#5D8A6B]"
                          : "bg-[#4E7A5B]"
                        : isNight
                          ? "bg-[#282D36]"
                          : "bg-[#E5E0D5]"
                    }`}
                  />
                );
              })}
            </div>
            {personalProof.totalRatedDays > 0 &&
              typeof personalProof.goodHabitCount === "number" &&
              typeof personalProof.baselineCount === "number" && (
                <p className={`text-[11px] ${mutedText}`}>
                  当前进度：早睡或收尾 {personalProof.goodHabitCount} 晚，其余夜晚{" "}
                  {personalProof.baselineCount} 晚
                </p>
              )}
          </div>
        )}
      </section>
    </div>
  );
}
