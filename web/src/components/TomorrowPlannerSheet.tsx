"use client";

import { useMemo } from "react";
import {
  CalendarClock,
  Check,
  Coffee,
  Flame,
  GraduationCap,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import type { Locale, TimeBlockKind, TimeBlockRecommendation } from "@/lib/types";
import { SheetShell } from "./ActionSheets";
import { t } from "./types-ui";

interface TomorrowPlannerSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  blocks: TimeBlockRecommendation[];
  busyAction: boolean;
  onToggleBlock: (blockId: string) => Promise<void>;
  onRegenerate: () => Promise<void>;
  onApplyAll: () => Promise<void>;
}

const KIND_META: Record<
  TimeBlockKind,
  {
    labelZh: string;
    labelEn: string;
    badgeCls: string;
    icon: typeof Sun;
  }
> = {
  class: {
    labelZh: "早八 / 课程",
    labelEn: "Class",
    badgeCls: "bg-[var(--bg-surface)] text-[var(--text-secondary)]",
    icon: GraduationCap,
  },
  deep_work: {
    labelZh: "黄金高峰块 · DDL",
    labelEn: "Peak Focus · DDL",
    badgeCls: "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]",
    icon: Flame,
  },
  light_task: {
    labelZh: "轻任务时段 · DDL",
    labelEn: "Light Task · DDL",
    badgeCls: "bg-[var(--accent-lavender-soft)] text-[var(--accent-lavender)]",
    icon: Sparkles,
  },
  nap: {
    labelZh: "午后小睡",
    labelEn: "Afternoon Nap",
    badgeCls: "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]",
    icon: Coffee,
  },
  wind_down: {
    labelZh: "夜晚泊岸窗口",
    labelEn: "Wind-Down Harbor",
    badgeCls: "bg-[var(--accent-dusk-soft)] text-[var(--accent-dusk)]",
    icon: Moon,
  },
};

export function TomorrowPlannerSheet({
  open,
  onClose,
  locale,
  blocks,
  busyAction,
  onToggleBlock,
  onRegenerate,
  onApplyAll,
}: TomorrowPlannerSheetProps) {
  const { ddlCount, acceptedDdlCount, dateLabel } = useMemo(() => {
    const ddlBlocks = blocks.filter(
      (b) => b.kind === "deep_work" || b.kind === "light_task" || Boolean(b.deadlineId),
    );
    return {
      ddlCount: ddlBlocks.length,
      acceptedDdlCount: ddlBlocks.filter((b) => b.accepted).length,
      dateLabel: blocks[0]?.date ?? "",
    };
  }, [blocks]);

  return (
    <SheetShell
      open={open}
      label={t(locale, "明日精力排期", "Tomorrow's Energy Plan")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
            <CalendarClock className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="text-xs font-medium text-[var(--text-primary)]">
              {t(locale, "明日精力排期", "Tomorrow's Energy Plan")}
            </div>
            {dateLabel && (
              <div className="text-[10px] tabular-nums text-[var(--text-muted)]">
                {dateLabel}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          aria-label={t(locale, "关闭", "Close")}
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        {ddlCount > 0
          ? t(
              locale,
              `已按明日早八课程与精力波峰，为你避开低谷并匹配了 ${ddlCount} 个作业黄金时段（已确认 ${acceptedDdlCount} 项）。`,
              `Matched ${ddlCount} optimal focus window(s) around tomorrow's classes (${acceptedDdlCount} confirmed).`,
            )
          : t(
              locale,
              "已结合明日课程、午后小睡与晚间泊岸时间，为你铺好一天的呼吸感节奏。",
              "Built tomorrow's gentle rhythm around your classes, nap window, and wind-down target.",
            )}
      </p>

      {/* Color-Coded Timeline */}
      <div className="mt-4 space-y-2.5">
        {blocks.length === 0 ? (
          <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-center text-xs text-[var(--text-secondary)]">
            {t(
              locale,
              "暂无明日排期，点下方按钮即可按课表与待办重新生成。",
              "No blocks yet—tap Regenerate below to build tomorrow's plan.",
            )}
          </div>
        ) : (
          blocks.map((block) => {
            const meta = KIND_META[block.kind] ?? KIND_META.light_task;
            const Icon = meta.icon;
            const titleText =
              locale === "en" ? block.titleEn || block.title : block.title;
            const reasonText = locale === "en" ? block.reasonEn : block.reasonZh;
            const isDdl =
              block.kind === "deep_work" ||
              block.kind === "light_task" ||
              Boolean(block.deadlineId);

            return (
              <div
                key={block.id}
                className={`rounded-2xl border p-3 transition-colors ${
                  block.accepted
                    ? "border-[var(--accent-sage)]/40 bg-[var(--bg-surface)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)]">
                        {block.startHHmm}–{block.endHHmm}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${meta.badgeCls}`}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{locale === "en" ? meta.labelEn : meta.labelZh}</span>
                      </span>
                      {block.courseCode && (
                        <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                          {block.courseCode}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 text-sm font-medium text-[var(--text-primary)]">
                      {titleText}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      {reasonText}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => onToggleBlock(block.id)}
                    aria-pressed={block.accepted}
                    className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                      block.accepted
                        ? "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)]"
                    }`}
                  >
                    <Check className="h-3 w-3" />
                    <span>
                      {block.accepted
                        ? t(locale, "已采纳", "Accepted")
                        : isDdl
                          ? t(locale, "选中", "Pick")
                          : t(locale, "保留", "Keep")}
                    </span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-5 flex items-center gap-2">
        <button
          type="button"
          disabled={busyAction}
          onClick={onRegenerate}
          className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busyAction ? "animate-spin" : ""}`} />
          <span>{t(locale, "重新匹配", "Regenerate")}</span>
        </button>

        <button
          type="button"
          disabled={busyAction}
          onClick={onApplyAll}
          className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-amber)] px-4 text-sm font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <Check className="h-4 w-4" />
          <span>
            {busyAction
              ? t(locale, "正在排入...", "Applying...")
              : t(locale, "采纳明日安排", "Apply Tomorrow's Plan")}
          </span>
        </button>
      </div>
    </SheetShell>
  );
}
