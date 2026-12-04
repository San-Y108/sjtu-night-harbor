"use client";

import { Anchor, ArrowUpRight, Clock, MoonStar, Sun } from "lucide-react";
import type {
  DeadlineItem,
  InsightsAnalytics,
  MorningCheckinLog,
  TomorrowClassAdvice,
  UserProfile,
} from "@/lib/types";
import { EnergyCurveHero } from "./EnergyCurveHero";
import {
  computeSleepWindowHours,
  formatDueRelative,
  isOpenActionableDeadline,
} from "./types-ui";

interface TodayViewProps {
  profile: UserProfile;
  deadlines: DeadlineItem[];
  insights: InsightsAnalytics;
  tomorrowClassAdvice: TomorrowClassAdvice | null;
  todayCheckin: MorningCheckinLog | null;
  ambientPeersCount: number;
  serverNowIso: string;
  serverNowMs: number;
  meTimeActive: boolean;
  secondsLeft: number;
  timerRunning: boolean;
  onOpenMeTime: () => void;
  onOpenDdlSheet: () => void;
  onOpenMorningSheet: () => void;
  onOpenRecoverySheet: () => void;
}

export function TodayView({
  profile,
  deadlines,
  insights,
  tomorrowClassAdvice,
  todayCheckin,
  ambientPeersCount,
  serverNowIso,
  serverNowMs,
  meTimeActive,
  secondsLeft,
  timerRunning,
  onOpenMeTime,
  onOpenDdlSheet,
  onOpenMorningSheet,
  onOpenRecoverySheet,
}: TodayViewProps) {
  const actionableDdls = deadlines.filter(isOpenActionableDeadline);
  const nearestDdl = actionableDdls[0] ?? null;

  const effectiveBed = tomorrowClassAdvice?.recommendedBedtime ?? profile.targetBedtime;
  const effectiveWake = tomorrowClassAdvice?.recommendedWakeTime ?? profile.wakeTimeTarget;
  const sleepHoursText = computeSleepWindowHours(effectiveBed, effectiveWake);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const ambientText =
    ambientPeersCount >= 2
      ? `此刻交大还有 ${ambientPeersCount} 位同学也在准备泊岸`
      : "此刻的夜晚很安静，允许自己先停下来";

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0">
      {/* Left 7 Cols: Rise x Oura Hero Energy Curve + 3-Tile Status Strip */}
      <div className="space-y-4 lg:col-span-7">
        <EnergyCurveHero
          insights={insights}
          tomorrowClassAdvice={tomorrowClassAdvice}
          targetBedtime={profile.targetBedtime}
          serverNowIso={serverNowIso}
        />

        {/* 3-Tile Matte Status Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-[22px] bg-[#131624]/85 p-3.5 ring-1 ring-white/[0.05]">
            <div className="text-[11px] text-[#ABA7A0]">当前睡眠债</div>
            <div className="mt-1 text-lg font-medium tabular-nums text-[#E0A458]">
              {insights.sleepDebtHours}h
            </div>
            <div className="mt-1 line-clamp-1 text-[10px] text-[#74727A]">
              {insights.sleepDebtHours <= 1 ? "恢复充沛" : "今晚补回一觉"}
            </div>
          </div>

          <div className="rounded-[22px] bg-[#131624]/85 p-3.5 ring-1 ring-white/[0.05]">
            <div className="text-[11px] text-[#ABA7A0]">今晚建议泊岸</div>
            <div className="mt-1 text-lg font-medium tabular-nums text-[#F2EDE4]">
              {effectiveBed}
            </div>
            <div className="mt-1 text-[10px] tabular-nums text-[#7CA98E]">
              可护住 {sleepHoursText}h
            </div>
          </div>

          <div className="rounded-[22px] bg-[#131624]/85 p-3.5 ring-1 ring-white/[0.05]">
            <div className="text-[11px] text-[#ABA7A0]">待停靠 DDL</div>
            <div className="mt-1 text-lg font-medium tabular-nums text-[#9A9ED6]">
              {actionableDdls.length} 项
            </div>
            <div className="mt-1 truncate text-[10px] text-[#74727A]">
              {nearestDdl ? nearestDdl.title : "今晚暂无压线任务"}
            </div>
          </div>
        </div>
      </div>

      {/* Right 5 Cols: 4 Crisp Read-First Action Cards (Forms live in sheets) */}
      <div className="space-y-3 lg:col-span-5">
        {/* 1. Me-Time Card */}
        <button
          type="button"
          onClick={onOpenMeTime}
          className="group flex w-full items-center justify-between gap-3 rounded-[24px] bg-[#131624]/85 p-4 text-left ring-1 ring-white/[0.05] transition-colors hover:bg-[#191D2E]"
        >
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E0A458]/14 text-[#E0A458]">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F2EDE4]">
                <span>{profile.meTimeMinutes || 15} 分钟专属时光</span>
                {(meTimeActive || timerRunning) && (
                  <span className="rounded-full bg-[#E0A458]/18 px-2 py-0.5 text-[11px] tabular-nums text-[#E0A458]">
                    {mm}:{ss}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#ABA7A0]">
                白天太满了，先无负罪感地放松再睡，配柔和声景与断点书签
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[#74727A] transition-colors group-hover:text-[#E0A458]" />
        </button>

        {/* 2. DDL Safe Harbor Card */}
        <button
          type="button"
          onClick={onOpenDdlSheet}
          className="group flex w-full items-center justify-between gap-3 rounded-[24px] bg-[#131624]/85 p-4 text-left ring-1 ring-white/[0.05] transition-colors hover:bg-[#191D2E]"
        >
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#9A9ED6]/15 text-[#9A9ED6]">
              <Anchor className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F2EDE4]">停靠今晚 DDL</div>
              <p className="mt-1 truncate text-xs text-[#ABA7A0]">
                {nearestDdl
                  ? `${nearestDdl.courseCode ? `[${nearestDdl.courseCode}] ` : ""}${nearestDdl.title} · ${formatDueRelative(nearestDdl.dueAt, serverNowMs).label}`
                  : "写下明早接手的第一步，让脑子先下班"}
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[#74727A] transition-colors group-hover:text-[#9A9ED6]" />
        </button>

        {/* 3. 10s Morning Calibration Card */}
        <button
          type="button"
          onClick={onOpenMorningSheet}
          className="group flex w-full items-center justify-between gap-3 rounded-[24px] bg-[#131624]/85 p-4 text-left ring-1 ring-white/[0.05] transition-colors hover:bg-[#191D2E]"
        >
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#7CA98E]/15 text-[#7CA98E]">
              <Sun className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold text-[#F2EDE4]">10 秒晨间校准</div>
              <p className="mt-1 text-xs leading-relaxed text-[#ABA7A0]">
                {todayCheckin
                  ? `今日已校准（睡了 ${(todayCheckin.totalSleepMin / 60).toFixed(1)}h）· 点此微调或看配速`
                  : "醒来滑一下昨晚踏实度，生成今日精力与午睡配速"}
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[#74727A] transition-colors group-hover:text-[#7CA98E]" />
        </button>

        {/* 4. Late-Night Breathing & Phone Exit Card */}
        <button
          type="button"
          onClick={onOpenRecoverySheet}
          className="group flex w-full items-center justify-between gap-3 rounded-[24px] bg-[#131624]/85 p-4 text-left ring-1 ring-white/[0.05] transition-colors hover:bg-[#191D2E]"
        >
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/[0.06] text-[#F2EDE4]">
              <MoonStar className="h-5 w-5 text-[#E0A458]" />
            </span>
            <div>
              <div className="text-sm font-semibold text-[#F2EDE4]">
                放下手机 · 深夜护航
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#ABA7A0]">
                {ambientText}
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[#74727A] transition-colors group-hover:text-[#F2EDE4]" />
        </button>
      </div>
    </div>
  );
}
