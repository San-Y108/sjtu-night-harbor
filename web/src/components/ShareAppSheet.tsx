"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Link2, MessageSquareShare, Share2 } from "lucide-react";
import type { Locale } from "@/lib/types";
import { SheetShell } from "./ActionSheets";
import { t } from "./types-ui";

interface ShareAppSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
}

const DEFAULT_SHARE_ORIGIN = "https://web-inky-eta-97.vercel.app";
const subscribeNoop = () => () => {};
const getOriginSnapshot = () =>
  typeof window !== "undefined" ? window.location.origin : DEFAULT_SHARE_ORIGIN;
const getServerOriginSnapshot = () => DEFAULT_SHARE_ORIGIN;

export function ShareAppSheet({ open, onClose, locale }: ShareAppSheetProps) {
  const origin = useSyncExternalStore(
    subscribeNoop,
    getOriginSnapshot,
    getServerOriginSnapshot,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const links = [
    {
      id: "demo",
      titleZh: "同学体验版（7 天交大示例）",
      titleEn: "Classmate Demo Showcase",
      descZh: "打开即看完整 7 天精力曲线、科学小睡与交大课表示例",
      descEn: "Instant 7-day SJTU showcase with energy curve & power naps",
      url: origin,
    },
    {
      id: "zen",
      titleZh: "极简睡前模式直达",
      titleEn: "Bedtime Zen Launch",
      descZh: "晚上躺在床上直接打开，低蓝光护眼一步停靠收工",
      descEn: "Direct launch into low-glare Bedtime Zen for winding down",
      url: `${origin}/?density=zen`,
    },
    {
      id: "pilot",
      titleZh: "4 周校园试点问卷版",
      titleEn: "Campus Pilot Battery",
      descZh: "带校园作息观察问卷入口，适合参与内测的同学使用",
      descEn: "Includes optional 4-week campus sleep study check-in entry",
      url: `${origin}/?pilot=1`,
    },
  ] as const;

  const pitchText =
    locale === "en"
      ? `Sharing Night Harbor (夜泊), a gentle sleep companion built for SJTU students:\n• 24h Energy Curve + smart afternoon power nap timing\n• Read-only Canvas / timetable sync & 1-card bedtime DDL parking\n• Warm Obsidian Dark & Warm Paper Light themes with auto Bedtime Zen at 22:30—no broken-streak guilt\nTry on phone (Safari -> Add to Home Screen): ${origin}`
      : `分享一个给交大同学做的睡前伴侣「夜泊 Night Harbor」：\n• 白天 24 小时精力波峰波谷 + 下午科学小睡提醒\n• 只读同步 Canvas 作业与早八课表，睡前一卡安心停靠未完任务\n• 夜间暗色护眼 & 日间暖纸浅色双主题，22:30 自动切极简界面，不打卡也不制造愧疚\n手机打开可直接体验（Safari 点分享「添加到主屏幕」更顺手）：${origin}`;

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      // ignore clipboard errors in restricted browsers
    }
  };

  return (
    <SheetShell
      open={open}
      onClose={onClose}
      label={t(locale, "分享给同学 · 手机直达", "Share & Open on iPhone")}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
            <Share2 className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-sanctuary text-base font-semibold text-[var(--text-primary)]">
              {t(locale, "分享给同学 · 手机直达", "Share & Open on iPhone")}
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {t(
                locale,
                "每位访客都有独立数据空间，可放心转发给室友或同学试用",
                "Each visitor gets an isolated space—safe to share with roommates",
              )}
            </p>
          </div>
        </div>

        {/* 3 Shareable URL Cards */}
        <div className="space-y-2.5">
          {links.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                    <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />
                    <span className="truncate">
                      {locale === "en" ? item.titleEn : item.titleZh}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {locale === "en" ? item.descEn : item.descZh}
                  </p>
                  <p className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                    {item.url}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(item.id, item.url)}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)] hover:opacity-85"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                      <span className="text-[var(--accent-sage)]">
                        {t(locale, "已复制", "Copied")}
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                      <span>{t(locale, "复制链接", "Copy Link")}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* 1-Tap WeChat Showcase Pitch Card */}
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
              <MessageSquareShare className="h-4 w-4 text-[var(--accent-sage)]" />
              <span>{t(locale, "微信群 / 宿舍分享推荐语", "WeChat Showcase Pitch")}</span>
            </span>
          </div>
          <p className="whitespace-pre-line rounded-xl bg-[var(--bg-surface)] p-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
            {pitchText}
          </p>
          <button
            type="button"
            onClick={() => handleCopy("pitch", pitchText)}
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90"
          >
            {copiedId === "pitch" ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>{t(locale, "已复制分享文案", "Copied WeChat Pitch")}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>{t(locale, "一键复制微信推荐语", "Copy WeChat Showcase Pitch")}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </SheetShell>
  );
}
