"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildCalendarCellShortStatus } from "@/lib/sleep-app/copy-engine";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import type { AppTheme, SleepDayRecord } from "@/lib/sleep-app/types";

interface SplashCalendarGateProps {
  calendarDays: SleepDayRecord[];
  theme: AppTheme;
  durationMs?: number;
  onFinish: () => void;
}

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

export function SplashCalendarGate({
  calendarDays,
  theme,
  durationMs = 5000,
  onFinish,
}: SplashCalendarGateProps) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [exiting, setExiting] = useState(false);
  const onFinishRef = useRef(onFinish);
  const exitStartedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const triggerExit = useCallback((withHaptic = false) => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;
    if (withHaptic) {
      triggerTactileFeedback("light");
    }
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      onFinishRef.current();
    }, 150);
  }, []);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const next = Date.now() - startedAt;
      if (next >= durationMs) {
        window.clearInterval(timer);
        setElapsedMs(durationMs);
        triggerExit(false);
      } else {
        setElapsedMs(next);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [durationMs, triggerExit]);

  const remainingSec = Math.max(1, Math.ceil((durationMs - elapsedMs) / 1000));
  const progressPct = Math.min(100, Math.round((elapsedMs / durationMs) * 100));

  const { yearMonthLabel, cells } = useMemo(() => {
    const latest = calendarDays[calendarDays.length - 1]?.date || getShanghaiDateStr(new Date());
    const [yearStr, monthStr] = latest.split("-");
    const year = Number(yearStr) || 2026;
    const month = Number(monthStr) || 12;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    // Day of week of 1st of month in Monday=0..Sunday=6
    const firstDowRaw = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const leadingBlanks = (firstDowRaw + 6) % 7;

    const recordMap = new Map<string, SleepDayRecord>();
    for (const r of calendarDays) {
      recordMap.set(r.date, r);
    }

    const built: Array<{
      key: string;
      dayNum: number | null;
      record: SleepDayRecord | null;
    }> = [];

    for (let i = 0; i < leadingBlanks; i++) {
      built.push({ key: `blank-${i}`, dayNum: null, record: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${yearStr}-${monthStr}-${String(d).padStart(2, "0")}`;
      built.push({
        key: dateStr,
        dayNum: d,
        record: recordMap.get(dateStr) ?? null,
      });
    }

    return {
      yearMonthLabel: `${year}年${month}月`,
      cells: built,
    };
  }, [calendarDays]);

  const isNight = theme === "night";

  return (
    <div
      data-testid="splash-calendar"
      onClick={() => triggerExit(true)}
      className={`flex min-h-[100dvh] w-full cursor-pointer flex-col justify-between overflow-x-clip px-5 py-7 transition-all duration-150 ease-out ${
        exiting ? "scale-[0.99] opacity-0" : "scale-100 opacity-100"
      } ${
        isNight ? "bg-[#131519] text-[#EFECE6]" : "bg-[#FAF9F5] text-[#1C1B18]"
      }`}
    >
      <div>
        <div className="flex items-center justify-between">
          <div>
            <p className={`text-xs ${isNight ? "text-[#9E9A93]" : "text-[#6E6A63]"}`}>
              睡眠习惯记录 - {yearMonthLabel}
            </p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">每天的睡前小记录</h1>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerExit(true);
            }}
            data-testid="skip-splash-btn"
            className={`sleep-press rounded-full border px-3 py-1.5 text-xs font-medium ${
              isNight
                ? "border-[#2D313A] bg-[#1B1E24] text-[#D8D4CC] hover:bg-[#242830]"
                : "border-[#E5E1D8] bg-white text-[#4A463F] hover:bg-[#F3F0E8]"
            }`}
          >
            跳过 {remainingSec}s
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`inline-block h-2.5 w-2.5 rounded-sm border ${
                isNight
                  ? "border-[#2C5B42] bg-[#1A3528]"
                  : "border-[#86EFAC] bg-[#DCFCE7]"
              }`}
            />
            <span>早睡达标</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`inline-block h-2.5 w-2.5 rounded-sm border ${
                isNight
                  ? "border-[#4A7C59] bg-[#2A2418]"
                  : "border-[#6FA480] bg-[#FEF7E6]"
              }`}
            />
            <span>顺势前移或已收尾</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`inline-block h-2.5 w-2.5 rounded-sm border ${
                isNight
                  ? "border-[#3D352E] bg-[#26221E]"
                  : "border-[#E6DCCD] bg-[#F5EFE6]"
              }`}
            />
            <span>记下经验</span>
          </span>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium opacity-70">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell) => {
            if (cell.dayNum === null) {
              return <div key={cell.key} className="h-14" />;
            }
            const rec = cell.record;
            let cellStyle = isNight
              ? "bg-[#1B1E24] border-[#262A33] text-[#9D9890]"
              : "bg-white/80 border-[#EAE6DD] text-[#6E6A63]";

            if (rec) {
              if (rec.isEarlySleep) {
                cellStyle = isNight
                  ? "bg-[#1A3528] border-[#2C5B42] text-[#BBF7D0]"
                  : "bg-[#DCFCE7] border-[#A7F3D0] text-[#14532D]";
              } else if (rec.actionCompleted || rec.isGentleShiftWin) {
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
              <div
                key={cell.key}
                className={`flex h-14 flex-col justify-between rounded-lg border p-1 ${cellStyle}`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold leading-none">
                  <span>{cell.dayNum}</span>
                  {rec && (
                    <span className="text-[10px]">
                      {rec.actionCompleted ? "✓" : "记"}
                    </span>
                  )}
                </div>
                {rec && (
                  <div className="space-y-0.5 text-left leading-tight">
                    <p className="truncate text-[9px] font-medium">{rec.actionShortTag}</p>
                    <p className="truncate text-[8px] opacity-80">
                      {buildCalendarCellShortStatus(rec)}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <div
          className={`rounded-2xl border p-3.5 text-sm leading-relaxed ${
            isNight
              ? "border-[#2A2E37] bg-[#1B1E24] text-[#D8D4CC]"
              : "border-[#E6E2D8] bg-white text-[#4A463F]"
          }`}
        >
          深浅暖色都在记录你的真实节奏，每晚顺势收尾一点点就很好
        </div>

        <div className="space-y-1.5">
          <div
            className={`h-1 w-full overflow-hidden rounded-full ${
              isNight ? "bg-[#262A33]" : "bg-[#E6E2D8]"
            }`}
          >
            <div
              className="h-full bg-[#4E7A5B] transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs opacity-70">
            <span>开屏无广告，仅展示你的睡眠节奏</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerExit(true);
              }}
              className="sleep-press underline underline-offset-2"
            >
              直接进入主页
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
