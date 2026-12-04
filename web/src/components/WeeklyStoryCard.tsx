"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Printer,
  Sparkles,
  X,
} from "lucide-react";
import type { Locale, WeeklyStorySummary } from "@/lib/types";
import {
  downloadPngFromSvgPoster,
  downloadSvgPoster,
  escapeXml,
  readThemePalette,
  renderSvgTextLines,
  wrapTextLines,
} from "./posterUtils";
import { t } from "./types-ui";

interface WeeklyStoryCardProps {
  weeklyStory: WeeklyStorySummary;
  locale: Locale;
}

function buildPosterSvgString(story: WeeklyStorySummary, locale: Locale): string {
  const c = readThemePalette();
  const period = locale === "en" ? story.periodLabelEn : story.periodLabelZh;
  const headline = locale === "en" ? story.headlineEn : story.headlineZh;
  const bestHabit = locale === "en" ? story.bestHabitEn : story.bestHabitZh;
  const focus = locale === "en" ? story.nextWeekFocusEn : story.nextWeekFocusZh;
  const causeLabel =
    locale === "en" ? story.dominantCauseLabelEn : story.dominantCauseLabelZh;

  const headlineLines = wrapTextLines(headline, 36);
  const habitLines = wrapTextLines(bestHabit, 40);
  const focusLines = wrapTextLines(focus, 40);

  const shiftLabel =
    story.bedtimeShiftMin < 0
      ? locale === "en"
        ? `${Math.abs(story.bedtimeShiftMin)}m earlier`
        : `提前 ${Math.abs(story.bedtimeShiftMin)} 分`
      : story.bedtimeShiftMin > 0
        ? locale === "en"
          ? `+${story.bedtimeShiftMin}m gentle pace`
          : `微调 ${story.bedtimeShiftMin} 分`
        : locale === "en"
          ? "Steady rhythm"
          : "节奏平稳";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="920" viewBox="0 0 720 920">
  <rect width="720" height="920" rx="36" fill="${c.canvas}" />
  <circle cx="560" cy="140" r="190" fill="${c.amber}" fill-opacity="0.09" />
  <circle cx="160" cy="760" r="170" fill="${c.sage}" fill-opacity="0.08" />

  <rect x="36" y="36" width="648" height="848" rx="30" fill="${c.surface}" stroke="${c.border}" stroke-width="1.5" />

  <circle cx="78" cy="84" r="7" fill="${c.amber}" />
  <text x="96" y="90" fill="${c.textPrimary}" font-size="20" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "夜泊 Night Harbor · 本周睡眠故事", "Night Harbor · Weekly Sleep Story"))}</text>
  <text x="72" y="122" fill="${c.textSecondary}" font-size="16" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(period)} · ${escapeXml(t(locale, `温柔记录 ${story.daysLogged} 天`, `${story.daysLogged} gentle nights`))}</text>

  ${renderSvgTextLines(headlineLines, 72, 182, 38, c.textPrimary, 28, "600")}

  <!-- 3 Stat Tiles -->
  <rect x="72" y="295" width="182" height="126" rx="22" fill="${c.subtle}" />
  <text x="92" y="330" fill="${c.textSecondary}" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "一共护住睡眠", "Rest Protected"))}</text>
  <text x="92" y="378" fill="${c.amber}" font-size="34" font-weight="700" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${story.totalProtectedHours}h</text>
  <text x="92" y="403" fill="${c.textMuted}" font-size="13" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, `共 ${story.daysLogged} 天`, `${story.daysLogged} day(s)`))}</text>

  <rect x="269" y="295" width="182" height="126" rx="22" fill="${c.subtle}" />
  <text x="289" y="330" fill="${c.textSecondary}" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "平均闭眼时间", "Avg Bedtime"))}</text>
  <text x="289" y="378" fill="${c.textPrimary}" font-size="34" font-weight="700" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(story.avgBedtimeHHmm ?? "--:--")}</text>
  <text x="289" y="403" fill="${c.sage}" font-size="13" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(shiftLabel)}</text>

  <rect x="466" y="295" width="182" height="126" rx="22" fill="${c.subtle}" />
  <text x="486" y="330" fill="${c.textSecondary}" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "停靠与专属放松", "Parked & Unwound"))}</text>
  <text x="486" y="378" fill="${c.lavender}" font-size="30" font-weight="700" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${story.parkedTasksCount} / ${story.meTimeNights}</text>
  <text x="486" y="403" fill="${c.textMuted}" font-size="13" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "件停靠 · 晚放松", "tasks · nights"))}</text>

  <!-- Best Habit -->
  <rect x="72" y="452" width="576" height="132" rx="24" fill="${c.subtle}" />
  <text x="96" y="486" fill="${c.sage}" font-size="15" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "本周最顺手的小习惯", "What Helped Most This Week"))}</text>
  ${renderSvgTextLines(habitLines, 96, 520, 28, c.textPrimary, 19, "500")}

  <!-- Cause + Next Week -->
  <rect x="72" y="608" width="576" height="168" rx="24" fill="${c.subtle}" />
  <text x="96" y="644" fill="${c.amber}" font-size="15" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, `主要晚睡原因：${causeLabel}`, `Main late-night pull: ${causeLabel}`))}</text>
  <text x="96" y="680" fill="${c.textSecondary}" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "下周温柔小目标", "Next Week's Gentle Focus"))}</text>
  ${renderSvgTextLines(focusLines, 96, 712, 26, c.textPrimary, 18, "400")}

  <text x="72" y="838" fill="${c.textMuted}" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "不靠羞耻感，也不用连胜压力 · 每次停下来都算数", "No broken-streak guilt · Every night you rest counts"))}</text>
</svg>`;
}

export function WeeklyStoryCard({ weeklyStory, locale }: WeeklyStoryCardProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const [copyingMd, setCopyingMd] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const shiftBadge =
    weeklyStory.daysLogged === 0
      ? t(locale, "等待首次校准", "Awaiting 1st log")
      : weeklyStory.bedtimeShiftMin < 0
        ? t(
            locale,
            `比前半周早睡 ${Math.abs(weeklyStory.bedtimeShiftMin)} 分钟`,
            `${Math.abs(weeklyStory.bedtimeShiftMin)}m earlier`,
          )
        : weeklyStory.bedtimeShiftMin > 0
          ? t(
              locale,
              `比前半周晚 ${weeklyStory.bedtimeShiftMin} 分钟 · 慢慢调整就好`,
              `${weeklyStory.bedtimeShiftMin}m later · adjust gently`,
            )
          : t(locale, "入睡时间稳定", "Steady bedtime");

  const handleDownloadSvg = () => {
    const svg = buildPosterSvgString(weeklyStory, locale);
    downloadSvgPoster(svg, "night-harbor-weekly-story.svg");
    setDownloadNote(t(locale, "已保存 SVG 海报", "Saved SVG poster"));
  };

  const handleDownloadPng = () => {
    const svg = buildPosterSvgString(weeklyStory, locale);
    downloadPngFromSvgPoster(
      svg,
      "night-harbor-weekly-story.png",
      1440,
      1840,
      () => setDownloadNote(t(locale, "已保存高清 PNG 海报", "Saved PNG poster")),
      () => setDownloadNote(t(locale, "PNG 生成失败，请尝试下载 SVG", "PNG failed—try SVG")),
    );
  };

  const handleCopyMarkdown = async () => {
    if (copyingMd) return;
    setCopyingMd(true);
    try {
      const res = await fetch(`/api/export/weekly-markdown?locale=${locale}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Markdown export failed");
      }
      const mdText = await res.text();
      await navigator.clipboard.writeText(mdText);
      setDownloadNote(t(locale, "已复制 Markdown", "Copied Markdown"));
    } catch {
      setDownloadNote(
        t(
          locale,
          "复制失败，请点击下载 .md 文件",
          "Clipboard unavailable—use Download .md",
        ),
      );
    } finally {
      setCopyingMd(false);
    }
  };

  return (
    <>
      <section
        style={{ boxShadow: "var(--card-shadow)" }}
        className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-2"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-[var(--accent-amber)]">
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>
                {locale === "en" ? weeklyStory.periodLabelEn : weeklyStory.periodLabelZh}
              </span>
              <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                {t(locale, `共 ${weeklyStory.daysLogged} 天`, `${weeklyStory.daysLogged} nights`)}
              </span>
            </div>
            <h3 className="font-sanctuary mt-1.5 text-base font-semibold text-[var(--text-primary)] sm:text-lg">
              {locale === "en" ? weeklyStory.headlineEn : weeklyStory.headlineZh}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => {
              setDownloadNote(null);
              setModalOpen(true);
            }}
            className="inline-flex min-h-[38px] shrink-0 self-start items-center gap-1.5 rounded-full bg-[var(--accent-amber-soft)] px-3.5 text-xs font-medium text-[var(--accent-amber)] transition-opacity hover:opacity-85"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t(locale, "查看并保存本周睡眠故事", "Open & Save Weekly Story")}</span>
          </button>
        </div>

        {weeklyStory.daysLogged === 0 && (
          <p className="mt-3 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {t(
              locale,
              "还没有个人记录——明早花 10 秒点一次晨间校准，趋势图就会自动长出来。",
              "No personal logs yet—one 10s Morning Check-In tomorrow brings this chart to life.",
            )}
          </p>
        )}

        {/* Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3">
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t(locale, "护住睡眠时长", "Rest Protected")}
            </div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[var(--accent-amber)]">
              {weeklyStory.daysLogged > 0 ? `${weeklyStory.totalProtectedHours}h` : "--"}
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3">
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t(locale, "平均闭眼", "Avg Bedtime")}
            </div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
              {weeklyStory.avgBedtimeHHmm ?? "--:--"}
            </div>
            <div className="mt-0.5 text-[10px] text-[var(--accent-sage)]">{shiftBadge}</div>
          </div>

          <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3">
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t(locale, "专属时光夜数", "Me-Time Nights")}
            </div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[var(--accent-sage)]">
              {t(locale, `${weeklyStory.meTimeNights} 晚`, `${weeklyStory.meTimeNights}`)}
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3">
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t(locale, "停靠处理任务", "Tasks Parked")}
            </div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[var(--accent-lavender)]">
              {t(locale, `${weeklyStory.parkedTasksCount} 件`, `${weeklyStory.parkedTasksCount}`)}
            </div>
          </div>
        </div>

        {/* Best Habit + Next Week Gentle Focus */}
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3 text-xs">
            <div className="font-medium text-[var(--accent-sage)]">
              {t(locale, "本周最顺手的小习惯", "What Helped Most")}
            </div>
            <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
              {locale === "en" ? weeklyStory.bestHabitEn : weeklyStory.bestHabitZh}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3 text-xs">
            <div className="font-medium text-[var(--accent-amber)]">
              {t(locale, "下周温柔小目标", "Next Week's Gentle Focus")}
            </div>
            <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
              {locale === "en" ? weeklyStory.nextWeekFocusEn : weeklyStory.nextWeekFocusZh}
            </p>
          </div>
        </div>
      </section>

      {/* Shareable Weekly Story Poster Dialog */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t(locale, "本周睡眠故事海报", "Weekly Sleep Story Poster")}
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ boxShadow: "var(--card-shadow)" }}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[28px] border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t(locale, "长按或点击下方保存分享", "Preview & save your weekly card")}
              </span>
              <button
                type="button"
                aria-label={t(locale, "关闭", "Close")}
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live Theme-Synced Poster Card */}
            <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-amber)]" />
                  <span>{t(locale, "夜泊 Night Harbor", "Night Harbor")}</span>
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {locale === "en" ? weeklyStory.periodLabelEn : weeklyStory.periodLabelZh}
                </span>
              </div>

              <h4 className="font-sanctuary mt-3 text-lg font-semibold leading-snug text-[var(--text-primary)]">
                {locale === "en" ? weeklyStory.headlineEn : weeklyStory.headlineZh}
              </h4>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {t(locale, "护住睡眠", "Protected")}
                  </div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-[var(--accent-amber)]">
                    {weeklyStory.totalProtectedHours}h
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {t(locale, "平均闭眼", "Avg Bed")}
                  </div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-[var(--text-primary)]">
                    {weeklyStory.avgBedtimeHHmm ?? "--:--"}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--bg-surface)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {t(locale, "停靠/放松", "Park/Rest")}
                  </div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-[var(--accent-lavender)]">
                    {weeklyStory.parkedTasksCount}/{weeklyStory.meTimeNights}
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-2 rounded-2xl bg-[var(--bg-surface)] p-3.5 text-xs">
                <div>
                  <span className="font-medium text-[var(--accent-sage)]">
                    {t(locale, "本周最顺手：", "Best habit: ")}
                  </span>
                  <span className="text-[var(--text-primary)]">
                    {locale === "en" ? weeklyStory.bestHabitEn : weeklyStory.bestHabitZh}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-[var(--accent-amber)]">
                    {t(locale, "下周小目标：", "Next week: ")}
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    {locale === "en"
                      ? weeklyStory.nextWeekFocusEn
                      : weeklyStory.nextWeekFocusZh}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-[10px] text-[var(--text-muted)]">
                {t(
                  locale,
                  "不靠内疚感，也不清零 · 每次停下来都算数",
                  "No streak guilt · Every night you rest counts",
                )}
              </p>
            </div>

            {downloadNote && (
              <p className="mt-2.5 text-center text-xs text-[var(--accent-sage)]">
                {downloadNote}
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>{t(locale, "下载 PNG 海报", "Download PNG")}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t(locale, "下载 SVG", "Download SVG")}</span>
              </button>
              <button
                type="button"
                disabled={copyingMd}
                onClick={handleCopyMarkdown}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] disabled:opacity-60"
              >
                <Copy className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                <span>
                  {copyingMd
                    ? t(locale, "正在生成...", "Preparing...")
                    : t(locale, "复制 Markdown 周报", "Copy Markdown")}
                </span>
              </button>
              <a
                href={`/api/export/weekly-markdown?locale=${locale}&download=1`}
                download
                onClick={() =>
                  setDownloadNote(t(locale, "正在下载 Markdown 周报", "Downloading .md journal"))
                }
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)]"
              >
                <FileText className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                <span>{t(locale, "下载 .md", "Download .md")}</span>
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="col-span-2 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)]"
              >
                <Printer className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
                <span>{t(locale, "打印 / 存 PDF", "Print / PDF")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
