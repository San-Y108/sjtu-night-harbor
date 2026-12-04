import { NextRequest, NextResponse } from "next/server";
import { resolveRequestLocale, tChoice } from "@/lib/i18n";
import { computeInsightsAnalytics, getShanghaiDateStr } from "@/lib/sleep-metrics";
import { getSleepRepository, localizeSnapshotForLocale } from "@/lib/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const now = new Date();
  const todayStr = getShanghaiDateStr(now);

  const rawSnapshot = await repo.getSnapshot();
  const locale = resolveRequestLocale(request, rawSnapshot.profile);
  const snapshot = localizeSnapshotForLocale(rawSnapshot, locale, now);
  const insights = computeInsightsAnalytics(snapshot, now, locale);

  const story = insights.weeklyStory;
  const delta7 = insights.progressDelta7d;
  const avgHoursPerNight =
    story.daysLogged > 0
      ? Math.round((story.totalProtectedHours / story.daysLogged) * 10) / 10
      : 0;

  // Privacy-safe counts only: never leak private DDL titles, course codes, or tokens.
  const openDdlCount = snapshot.deadlines.filter((d) => d.status !== "done").length;
  const parkedDdlCount = snapshot.deadlines.filter((d) => d.status === "parked").length;
  const busyOrCrunchDays = insights.fourteenDayHeatmap.filter(
    (cell) => cell.riskLevel !== "calm",
  ).length;

  const isEn = locale === "en";
  const lines: string[] = [];

  if (isEn) {
    lines.push(`# Night Harbor Weekly Sleep Journal · ${story.periodLabelEn}`);
    lines.push("");
    lines.push(`> ${story.headlineEn}`);
    lines.push("");
    lines.push("## 7-Day Rhythm Snapshot");
    lines.push(`- **Protected Sleep:** ${story.totalProtectedHours}h across ${story.daysLogged} night(s) (avg ${avgHoursPerNight}h/night)`);
    lines.push(`- **Average Lights-Out:** ${story.avgBedtimeHHmm ?? "--:--"}`);
    lines.push(`- **Evening Closure:** ${story.meTimeNights} wind-down night(s) · ${story.parkedTasksCount} parked next step(s) (${parkedDdlCount} currently parked / ${openDdlCount} open deadlines)`);
    lines.push("");
    lines.push("## Progress Delta (Early vs. Recent)");
    lines.push(`- **Summary:** ${delta7.headlineEn}`);
    lines.push(`- **Detail:** ${delta7.subtextEn}`);
    if (delta7.hasEnoughData) {
      const delaySign = (delta7.delayImprovementMin ?? 0) >= 0 ? "+" : "";
      const hrsSign = (delta7.sleepHoursDeltaPerNight ?? 0) >= 0 ? "+" : "";
      lines.push(
        `- **Metrics:** Bedtime shift ${delaySign}${delta7.delayImprovementMin ?? 0}m · Sleep gain ${hrsSign}${delta7.sleepHoursDeltaPerNight ?? 0}h/night · Consistency +${delta7.consistencyGainPct ?? 0}%`,
      );
    }
    lines.push("");
    lines.push("## Delay Attribution & Habit Discovery");
    lines.push(`- **Primary Cause:** ${story.dominantCauseLabelEn} — ${insights.causeAttribution.actionableTip}`);
    if (insights.experimentEvaluation) {
      lines.push(
        `- **Active Habit Lab (${insights.experimentEvaluation.experiment.titleEn}):** ${insights.experimentEvaluation.statusTextEn}`,
      );
    }
    if (insights.tagDiscoveries.length > 0) {
      const topTag = insights.tagDiscoveries[0];
      lines.push(`- **Top Pattern (${topTag.labelEn}):** ${topTag.insightEn}`);
    }
    lines.push("");
    lines.push("## 14-Day Horizon & Sleep Banking");
    if (insights.sleepBanking.active) {
      lines.push(`- **${insights.sleepBanking.headlineEn}** (+${insights.sleepBanking.recommendedExtraMin}m/night suggested)`);
      lines.push(`- ${insights.sleepBanking.detailEn}`);
    } else {
      lines.push(
        `- ${busyOrCrunchDays === 0 ? "Your next 14 days look evenly paced—stay with your regular anchor." : `${busyOrCrunchDays} busier deadline day(s) ahead over 14 days—keep parking tomorrow's first step before bed.`}`,
      );
    }
    lines.push("");
    lines.push("## Next Week Gentle Intention");
    lines.push(`- ${story.nextWeekFocusEn}`);
    lines.push("");
    lines.push(`*Exported from Night Harbor on ${todayStr} · Privacy-safe summary (no tokens or task titles).*`);
  } else {
    lines.push(`# 夜泊周睡眠笔记 · ${story.periodLabelZh}`);
    lines.push("");
    lines.push(`> ${story.headlineZh}`);
    lines.push("");
    lines.push("## 近 7 天睡眠概览");
    lines.push(`- **累计护住修复睡眠：** ${story.totalProtectedHours} 小时（共记录 ${story.daysLogged} 晚，平均每晚 ${avgHoursPerNight} 小时）`);
    lines.push(`- **平均入睡时间：** ${story.avgBedtimeHHmm ?? "--:--"}`);
    lines.push(`- **睡前停泊与留白：** 完成 ${story.meTimeNights} 晚专属时光 · 停靠 ${story.parkedTasksCount} 次明日第一步（当前已停靠 ${parkedDdlCount} 项 / 待完成 ${openDdlCount} 项）`);
    lines.push("");
    lines.push("## 前后半段变化对照");
    lines.push(`- **趋势结论：** ${delta7.headlineZh}`);
    lines.push(`- **温和解读：** ${delta7.subtextZh}`);
    if (delta7.hasEnoughData) {
      const delayText =
        (delta7.delayImprovementMin ?? 0) >= 0
          ? `早睡 ${delta7.delayImprovementMin ?? 0} 分钟`
          : `推迟 ${Math.abs(delta7.delayImprovementMin ?? 0)} 分钟`;
      const hrsSign = (delta7.sleepHoursDeltaPerNight ?? 0) >= 0 ? "+" : "";
      lines.push(
        `- **关键变化：** 入睡${delayText} · 每晚时长 ${hrsSign}${delta7.sleepHoursDeltaPerNight ?? 0} 小时 · 规律度提升 +${delta7.consistencyGainPct ?? 0}%`,
      );
    }
    lines.push("");
    lines.push("## 拖延归因与习惯发现");
    lines.push(`- **主要晚睡诱因：** ${story.dominantCauseLabelZh} — ${insights.causeAttribution.actionableTip}`);
    if (insights.experimentEvaluation) {
      lines.push(
        `- **进行中的轻实验（${insights.experimentEvaluation.experiment.titleZh}）：** ${insights.experimentEvaluation.statusTextZh}`,
      );
    }
    if (insights.tagDiscoveries.length > 0) {
      const topTag = insights.tagDiscoveries[0];
      lines.push(`- **高频节律观察（${topTag.labelZh}）：** ${topTag.insightZh}`);
    }
    lines.push("");
    lines.push("## 未来 14 天节奏与提前储蓄");
    if (insights.sleepBanking.active) {
      lines.push(`- **${insights.sleepBanking.headlineZh}**（建议每晚多留 +${insights.sleepBanking.recommendedExtraMin} 分钟）`);
      lines.push(`- ${insights.sleepBanking.detailZh}`);
    } else {
      lines.push(
        `- ${busyOrCrunchDays === 0 ? "未来 14 天整体节奏平稳，按平时舒服的节律入睡就好。" : `未来 14 天共有 ${busyOrCrunchDays} 天任务略多，继续保持睡前把明日第一步放进计划。`}`,
      );
    }
    lines.push("");
    lines.push("## 下周温和重心");
    lines.push(`- ${story.nextWeekFocusZh}`);
    lines.push("");
    lines.push(`*由 夜泊 Night Harbor 导出于 ${todayStr} · 隐私安全摘要（不含口令与具体日程标题）。*`);
  }

  const markdown = `${lines.join("\n")}\n`;
  const headers: Record<string, string> = {
    "Content-Type": "text/markdown; charset=utf-8",
    "Cache-Control": "no-store",
  };
  if (request.nextUrl.searchParams.get("download") === "1") {
    const filename = tChoice(
      locale,
      `night-harbor-weekly-${todayStr}.md`,
      `night-harbor-weekly-${todayStr}.md`,
    );
    headers["Content-Disposition"] = `attachment; filename="${filename}"`;
  }

  return attachVisitorCookie(
    new NextResponse(markdown, {
      status: 200,
      headers,
    }),
    visitor,
  );
}
