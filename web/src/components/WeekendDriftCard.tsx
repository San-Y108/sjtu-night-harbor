"use client";

import { Compass, Moon, Sun } from "lucide-react";
import type { Locale, SocialJetlagSummary } from "@/lib/types";
import { t } from "./types-ui";

interface WeekendDriftCardProps {
  socialJetlag: SocialJetlagSummary;
  locale: Locale;
}

export function WeekendDriftCard({ socialJetlag, locale }: WeekendDriftCardProps) {
  const badge =
    socialJetlag.jetlagMin === null
      ? {
          text: t(locale, "等待周末数据", "Pending"),
          cls: "bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
        }
      : socialJetlag.status === "steady"
        ? {
            text: t(locale, "节奏稳定", "Steady"),
            cls: "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]",
          }
        : socialJetlag.status === "mild_drift"
          ? {
              text: t(locale, "轻度漂移", "Mild Drift"),
              cls: "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]",
            }
          : {
              text: t(locale, "周末漂移较大", "Weekend Drift"),
              cls: "bg-[var(--accent-dusk-soft)] text-[var(--accent-dusk)]",
            };

  const driftLabel =
    socialJetlag.jetlagMin !== null
      ? t(
          locale,
          `相差 ${socialJetlag.jetlagMin} 分钟`,
          `${socialJetlag.jetlagMin}m shift`,
        )
      : t(locale, "待收集周末作息", "Log a weekend night");

  return (
    <section
      style={{ boxShadow: "var(--card-shadow)" }}
      className="min-w-0 overflow-hidden rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-lavender-soft)] text-[var(--accent-lavender)]">
            <Compass className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {t(locale, "周末作息漂移守护", "Weekend Drift Guard")}
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)]">{driftLabel}</p>
          </div>
        </div>

        <span className={`rounded-full px-3 py-1 text-[11px] font-medium ${badge.cls}`}>
          {badge.text}
        </span>
      </div>

      {/* Weekday vs Weekend Mid-Sleep Comparison */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <Sun className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            <span>{t(locale, "工作日睡眠中点", "Weekday Mid-Sleep")}</span>
          </div>
          <div className="mt-1 text-lg font-medium tabular-nums text-[var(--text-primary)]">
            {socialJetlag.weekdayMidSleepHHmm ?? "--:--"}
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-3">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <Moon className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
            <span>{t(locale, "周末睡眠中点", "Weekend Mid-Sleep")}</span>
          </div>
          <div className="mt-1 text-lg font-medium tabular-nums text-[var(--text-primary)]">
            {socialJetlag.weekendMidSleepHHmm ?? "--:--"}
          </div>
        </div>
      </div>

      {/* Weekend Anchor Rule + Sunday Evening Pre-Shift */}
      <div className="mt-3 space-y-2 rounded-2xl bg-[var(--bg-subtle)] p-3.5 text-xs">
        <div className="font-medium text-[var(--accent-sage)]">
          {locale === "en"
            ? socialJetlag.weekendAnchorRuleEn
            : socialJetlag.weekendAnchorRuleZh}
        </div>
        <p className="leading-relaxed text-[var(--text-secondary)]">
          {locale === "en" ? socialJetlag.sundayTipEn : socialJetlag.sundayTipZh}
        </p>
      </div>
    </section>
  );
}
