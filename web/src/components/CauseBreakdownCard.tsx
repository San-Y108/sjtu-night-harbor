"use client";

import type { CauseAttributionSummary, Locale } from "@/lib/types";
import { t } from "./types-ui";

interface CauseBreakdownCardProps {
  causeAttribution: CauseAttributionSummary;
  locale: Locale;
}

const CAUSE_BAR_COLOR: Record<string, string> = {
  rbp: "bg-[var(--accent-amber)]",
  ddl: "bg-[var(--accent-lavender)]",
  phone: "bg-[var(--accent-sage)]",
};

export function CauseBreakdownCard({ causeAttribution, locale }: CauseBreakdownCardProps) {
  return (
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          {t(locale, "晚睡诱因分布", "What Kept You Up")}
        </h2>
        <span className="text-xs tabular-nums text-[var(--text-secondary)]">
          {t(locale, `共标记 ${causeAttribution.total} 次`, `${causeAttribution.total} tagged`)}
        </span>
      </div>

      {causeAttribution.total === 0 ? (
        <p className="mt-4 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          {t(
            locale,
            "还没有标记过晚睡原因——下次晚睡后点一下原因标签，这里会慢慢描出你的夜猫子诱因。",
            "No late-night causes tagged yet—tap a quick tag after a late night to uncover what pulls bedtime later.",
          )}
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {causeAttribution.items.map((item) => (
            <div key={item.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-primary)]">{item.label}</span>
                <span className="tabular-nums text-[var(--text-secondary)]">
                  {t(locale, `${item.count} 次 · ${item.pct}%`, `${item.count}x · ${item.pct}%`)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    CAUSE_BAR_COLOR[item.key] || "bg-[var(--accent-amber)]"
                  }`}
                  style={{ width: `${Math.max(item.pct > 0 ? 6 : 0, item.pct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="mt-4 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        {causeAttribution.actionableTip}
      </p>
    </section>
  );
}
