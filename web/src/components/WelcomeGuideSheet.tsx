"use client";

import { useState } from "react";
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  Compass,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";
import type { Locale } from "@/lib/types";
import { SheetShell } from "./ActionSheets";
import { t } from "./types-ui";

interface WelcomeGuideSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  onTryNap: () => void;
  onTryCanvas: () => void;
  onTryZen: () => void;
}

export function WelcomeGuideSheet({
  open,
  onClose,
  locale,
  onTryNap,
  onTryCanvas,
  onTryZen,
}: WelcomeGuideSheetProps) {
  const [stepIndex, setStepIndex] = useState(0);

  const steps = [
    {
      key: "energy-nap",
      icon: Sun,
      accentBg: "bg-[var(--accent-amber-soft)]",
      accentText: "text-[var(--accent-amber)]",
      eyebrowZh: "第 1 步 · 顺应白天节律",
      eyebrowEn: "Step 1 · Daytime Rhythm",
      titleZh: "24 小时精力曲线与科学小睡",
      titleEn: "24h Energy Curve & Science Power Nap",
      summaryZh: "早上查峰谷、下午用 20m 咖啡小睡 / 26m 轻睡提神。",
      summaryEn:
        "Check your energy wave each morning; recharge mid-afternoon with a 20m coffee nap or 26m light nap.",
      detailZh:
        "不再在下午困倦期硬扛效率，避开睡前咖啡因窗口，把最清醒的时段留给重要作业，晚上自然更容易犯困。",
      detailEn:
        "Work with your afternoon dip instead of fighting it—time a brief nap safely so nighttime sleep drive stays strong.",
      actionLabelZh: "试一试小睡计时",
      actionLabelEn: "Try Power Nap",
      onAction: onTryNap,
    },
    {
      key: "canvas-harbor",
      icon: Anchor,
      accentBg: "bg-[var(--accent-sage-soft)]",
      accentText: "text-[var(--accent-sage)]",
      eyebrowZh: "第 2 步 · 安心收工停靠",
      eyebrowEn: "Step 2 · Safe DDL Harbor",
      titleZh: "交大 Canvas / Dela 与一卡停靠",
      titleEn: "SJTU Canvas / Dela & 1-Card DDL Harbor",
      summaryZh: "无缝拉取作业课表，22:30 后一键停靠未完作业放心下班。",
      summaryEn:
        "Sync assignments & 8 AM classes seamlessly, then park unfinished tasks in 1 tap after 22:30.",
      detailZh:
        "只读同步 Canvas Token、日历订阅或本机 Dela。睡前只需写下一句明天第一步，把未完念头安全留在港湾。",
      detailEn:
        "Read-only sync via Canvas Token, calendar link, or local Dela. Jot one concrete next step so your mind can let go.",
      actionLabelZh: "前往连接数据源",
      actionLabelEn: "Open Connect Setup",
      onAction: onTryCanvas,
    },
    {
      key: "theme-zen",
      icon: Moon,
      accentBg: "bg-[var(--accent-dusk-soft)]",
      accentText: "text-[var(--accent-dusk)]",
      eyebrowZh: "第 3 步 · 温柔护眼收尾",
      eyebrowEn: "Step 3 · Gentle Wind-Down",
      titleZh: "双主题护眼与自动睡前极简",
      titleEn: "Dark Obsidian / Warm Paper & Auto Bedtime Zen",
      summaryZh: "22:30 自动切极简护眼界面，绝不清零连胜也不制造愧疚。",
      summaryEn:
        "Switches smoothly into Bedtime Zen at 22:30—zero broken-streak guilt, ever.",
      detailZh:
        "夜间暖黑曜石低眩光、日间暖纸护眼浅色随心切；无论哪天赶工晚睡，夜泊只帮你找回下一晚的节奏。",
      detailEn:
        "Enjoy warm obsidian dark mode at night and Warm Paper Light by day. Every night you pause and rest counts.",
      actionLabelZh: "体验睡前极简模式",
      actionLabelEn: "Try Bedtime Zen",
      onAction: onTryZen,
    },
  ] as const;

  const current = steps[Math.min(stepIndex, steps.length - 1)];
  const Icon = current.icon;

  const handleClose = () => {
    setStepIndex(0);
    onClose();
  };

  return (
    <SheetShell
      open={open}
      onClose={handleClose}
      label={t(locale, "夜泊新手 30 秒指南", "Night Harbor 30s Quick Guide")}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
              <Compass className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-sanctuary text-base font-semibold text-[var(--text-primary)]">
                {t(locale, "夜泊 30 秒上手指南", "30-Second Campus Guide")}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {t(
                  locale,
                  "三步了解白天节律、作业停靠与夜间护眼",
                  "Three quick cards: daytime rhythm, task parking & gentle nights",
                )}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
            {stepIndex + 1} / {steps.length}
          </span>
        </div>

        {/* Interactive Step Card */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <div className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full ${current.accentBg} ${current.accentText}`}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <span className={`text-[11px] font-medium ${current.accentText}`}>
              {locale === "en" ? current.eyebrowEn : current.eyebrowZh}
            </span>
          </div>

          <h4 className="font-sanctuary mt-2.5 text-base font-semibold text-[var(--text-primary)]">
            {locale === "en" ? current.titleEn : current.titleZh}
          </h4>
          <p className="mt-1.5 text-xs font-medium leading-relaxed text-[var(--text-primary)]">
            {locale === "en" ? current.summaryEn : current.summaryZh}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {locale === "en" ? current.detailEn : current.detailZh}
          </p>

          <button
            type="button"
            onClick={() => {
              setStepIndex(0);
              current.onAction();
            }}
            className="mt-3.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--accent-amber)] ring-1 ring-[var(--border-hairline)] transition-opacity hover:opacity-85"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {locale === "en" ? current.actionLabelEn : current.actionLabelZh}
            </span>
          </button>
        </div>

        {/* Dots + Back / Next Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            className="flex items-center gap-1.5"
            role="tablist"
            aria-label={t(locale, "指南步骤", "Guide steps")}
          >
            {steps.map((item, idx) => {
              const active = idx === stepIndex;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={t(locale, `第 ${idx + 1} 步`, `Step ${idx + 1}`)}
                  onClick={() => setStepIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    active
                      ? "w-6 bg-[var(--accent-amber)]"
                      : "w-2 bg-[var(--border-hairline)] hover:bg-[var(--text-muted)]"
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t(locale, "上一步", "Back")}</span>
              </button>
            )}

            {stepIndex < steps.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setStepIndex((i) => Math.min(steps.length - 1, i + 1))
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90"
              >
                <span>{t(locale, "下一步", "Next")}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90"
              >
                <span>{t(locale, "开始使用夜泊", "Start Using Night Harbor")}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </SheetShell>
  );
}
