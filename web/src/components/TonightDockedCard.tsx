"use client";

import { useState } from "react";
import { Anchor, Download, Image as ImageIcon, Moon, X } from "lucide-react";
import type { Locale } from "@/lib/types";
import { SheetShell } from "./ActionSheets";
import {
  downloadPngFromSvgPoster,
  downloadSvgPoster,
  escapeXml,
  readThemePalette,
  renderSvgTextLines,
  wrapTextLines,
} from "./posterUtils";
import { computeSleepWindowHours, t } from "./types-ui";

interface TonightDockedCardProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  parkedCount: number;
  bedHHmm: string;
  wakeHHmm: string;
}

function buildClosurePosterSvg(
  locale: Locale,
  parkedCount: number,
  bedHHmm: string,
  wakeHHmm: string,
  hoursText: string,
): string {
  const c = readThemePalette();
  const parkedLabel = t(
    locale,
    `已安心封存 ${parkedCount} 项明日待办`,
    `Safely parked ${parkedCount} task(s) for tomorrow`,
  );
  const quote = t(
    locale,
    "今晚的任务留给明早的自己，身体先靠岸休息",
    "Leave tonight's tasks for tomorrow morning—let your body rest first",
  );
  const quoteLines = wrapTextLines(quote, 32, 3);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="860" viewBox="0 0 720 860">
  <rect width="720" height="860" rx="36" fill="${c.canvas}" />
  <circle cx="520" cy="180" r="180" fill="${c.amber}" fill-opacity="0.11" />
  <circle cx="200" cy="700" r="160" fill="${c.sage}" fill-opacity="0.09" />
  <rect x="38" y="38" width="644" height="784" rx="30" fill="${c.surface}" stroke="${c.border}" stroke-width="1.5" />

  <circle cx="80" cy="88" r="7" fill="${c.amber}" />
  <text x="98" y="94" fill="${c.textPrimary}" font-size="20" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "夜泊 Night Harbor", "Night Harbor"))}</text>

  <text x="72" y="182" fill="${c.amber}" font-size="34" font-weight="700" font-family="'Songti SC', Georgia, serif">${escapeXml(t(locale, "今晚已泊岸", "Docked for Tonight"))}</text>

  <rect x="72" y="230" width="576" height="128" rx="24" fill="${c.subtle}" />
  <text x="98" y="274" fill="${c.textSecondary}" font-size="15" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "今夜保护睡眠窗口", "Protected Sleep Window"))}</text>
  <text x="98" y="328" fill="${c.textPrimary}" font-size="34" font-weight="700" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(`${bedHHmm} → ${wakeHHmm} · ${hoursText}h`)}</text>

  <rect x="72" y="382" width="576" height="104" rx="24" fill="${c.subtle}" />
  <text x="98" y="424" fill="${c.sage}" font-size="15" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "今晚封存状态", "Evening Closure"))}</text>
  <text x="98" y="460" fill="${c.textPrimary}" font-size="22" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(parkedLabel)}</text>

  <rect x="72" y="510" width="576" height="190" rx="24" fill="${c.subtle}" />
  ${renderSvgTextLines(quoteLines, 98, 578, 38, c.textPrimary, 24, "600")}

  <text x="72" y="772" fill="${c.textMuted}" font-size="14" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif">${escapeXml(t(locale, "不打扰、不清零 · 夜泊 Night Harbor", "Quiet closure · Night Harbor"))}</text>
</svg>`;
}

export function TonightDockedCard({
  open,
  onClose,
  locale,
  parkedCount,
  bedHHmm,
  wakeHHmm,
}: TonightDockedCardProps) {
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const hoursText = computeSleepWindowHours(bedHHmm, wakeHHmm);

  const handleDownloadSvg = () => {
    const svg = buildClosurePosterSvg(locale, parkedCount, bedHHmm, wakeHHmm, hoursText);
    downloadSvgPoster(svg, "night-harbor-tonight-docked.svg");
    setDownloadNote(t(locale, "已保存 SVG 泊岸卡", "Saved SVG closure card"));
  };

  const handleDownloadPng = () => {
    const svg = buildClosurePosterSvg(locale, parkedCount, bedHHmm, wakeHHmm, hoursText);
    downloadPngFromSvgPoster(
      svg,
      "night-harbor-tonight-docked.png",
      1440,
      1720,
      () => setDownloadNote(t(locale, "已保存高清 PNG 泊岸卡", "Saved PNG closure card")),
      () => setDownloadNote(t(locale, "PNG 生成失败，请尝试下载 SVG", "PNG failed—try SVG")),
    );
  };

  return (
    <SheetShell
      open={open}
      label={t(locale, "今晚已泊岸卡片", "Tonight Docked Closure Card")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-amber)]">
          <Moon className="h-3.5 w-3.5" />
          <span>{t(locale, "无隐私泄密 · 安心收尾纪念卡", "Private Closure Card")}</span>
        </span>
        <button
          type="button"
          aria-label={t(locale, "关闭", "Close")}
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Live Theme-Synced Closure Preview (Zero private task titles, zero streaks) */}
      <div className="mt-3 rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent-amber)]" />
            <span>{t(locale, "夜泊 Night Harbor", "Night Harbor")}</span>
          </span>
          <span className="rounded-full bg-[var(--accent-sage-soft)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--accent-sage)]">
            {t(locale, "今晚已泊岸", "Docked")}
          </span>
        </div>

        <div className="mt-4 rounded-2xl bg-[var(--bg-surface)] p-4">
          <div className="text-[11px] text-[var(--text-secondary)]">
            {t(locale, "今夜保护睡眠窗口", "Protected Sleep Window")}
          </div>
          <div className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
            {bedHHmm} → {wakeHHmm} · {hoursText}h
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-2 rounded-2xl bg-[var(--bg-surface)] px-4 py-3 text-xs font-medium text-[var(--accent-sage)]">
          <Anchor className="h-4 w-4 shrink-0" />
          <span>
            {t(
              locale,
              `已安心封存 ${parkedCount} 项明日待办`,
              `Safely parked ${parkedCount} task(s) for tomorrow`,
            )}
          </span>
        </div>

        <p className="font-sanctuary mt-4 text-base font-medium leading-relaxed text-[var(--text-primary)]">
          {t(
            locale,
            "今晚的任务留给明早的自己，身体先靠岸休息",
            "Leave tonight's tasks for tomorrow morning—let your body rest first",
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
          <span>{t(locale, "下载 PNG 卡片", "Download PNG")}</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadSvg}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{t(locale, "下载 SVG", "Download SVG")}</span>
        </button>
      </div>
    </SheetShell>
  );
}
