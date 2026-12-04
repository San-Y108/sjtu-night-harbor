"use client";

import { useState } from "react";
import {
  Clock,
  Compass,
  Moon,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Users,
  VolumeX,
  X,
} from "lucide-react";
import {
  BEDTIME_FLOW_CATALOG,
  normalizeBedtimeFlowSteps,
} from "@/lib/bedtime-flow";
import type {
  BedtimeStepKey,
  InsightsAnalytics,
  Locale,
  UserProfile,
} from "@/lib/types";
import { SheetShell } from "./ActionSheets";
import { t } from "./types-ui";

interface BedtimeFlowSelectorProps {
  initialSteps?: BedtimeStepKey[];
  locale: Locale;
  saving?: boolean;
  onSaveSteps: (steps: BedtimeStepKey[]) => Promise<void>;
}

export function BedtimeFlowSelector({
  initialSteps,
  locale,
  saving = false,
  onSaveSteps,
}: BedtimeFlowSelectorProps) {
  const [draft, setDraft] = useState<BedtimeStepKey[]>(() =>
    normalizeBedtimeFlowSteps(initialSteps),
  );

  const toggleStep = (key: BedtimeStepKey) => {
    setDraft((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== key);
      }
      if (prev.length >= 3) return prev;
      return [...prev, key];
    });
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-[var(--text-primary)]">
          {t(locale, "自定义我的睡前 3 步", "Customize My 3-Step Bedtime Flow")}
        </span>
        <span className="text-[10px] tabular-nums text-[var(--text-secondary)]">
          {t(locale, `已选 ${draft.length}/3 步`, `${draft.length}/3 selected`)}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {BEDTIME_FLOW_CATALOG.map((item) => {
          const orderIdx = draft.indexOf(item.key);
          const selected = orderIdx !== -1;
          const disabledAdd = !selected && draft.length >= 3;
          return (
            <button
              key={item.key}
              type="button"
              disabled={disabledAdd}
              aria-pressed={selected}
              onClick={() => toggleStep(item.key)}
              className={`flex min-h-[36px] items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-[11px] transition-colors disabled:opacity-45 ${
                selected
                  ? "bg-[var(--accent-amber-soft)] font-medium text-[var(--accent-amber)] ring-1 ring-[var(--accent-amber)]/30"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="truncate">
                {locale === "en" ? item.titleEn : item.titleZh}
              </span>
              {selected && (
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber)] text-[10px] font-bold text-[var(--accent-amber-ink)]">
                  {orderIdx + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={() => onSaveSteps(draft)}
        className="flex min-h-[38px] w-full items-center justify-center rounded-full bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)] hover:opacity-85 disabled:opacity-60"
      >
        {saving
          ? t(locale, "保存睡前流程...", "Saving bedtime flow...")
          : t(locale, "保存睡前 3 步到极简模式", "Save 3-Step Flow to Zen Mode")}
      </button>
    </div>
  );
}

interface ToolkitSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  profile: UserProfile;
  insights: InsightsAnalytics;
  onProfilePatch: (patch: {
    finalsMode?: boolean;
    finalsAnchorHours?: 4.5 | 6.0;
    dormQuietMode?: boolean;
    bedtimeFlowSteps?: BedtimeStepKey[];
  }) => Promise<void>;
  onOpenChronotypeQuiz: () => void;
  onOpenDormPactSheet: () => void;
  onOpenWelcomeGuide: () => void;
  onOpenShareApp: () => void;
  onSwitchToZen: () => void;
}

export function ToolkitSheet({
  open,
  onClose,
  locale,
  profile,
  insights,
  onProfilePatch,
  onOpenChronotypeQuiz,
  onOpenDormPactSheet,
  onOpenWelcomeGuide,
  onOpenShareApp,
  onSwitchToZen,
}: ToolkitSheetProps) {
  const [savingFlow, setSavingFlow] = useState(false);

  const finalsEnabled = Boolean(profile.finalsMode ?? insights.finalsAnchor?.enabled);
  const anchorHours =
    profile.finalsAnchorHours ?? insights.finalsAnchor?.anchorHours ?? 6.0;
  const lifestyle = insights.circadianLifestyleWindows;

  return (
    <SheetShell
      open={open}
      label={t(locale, "校园与作息工具箱", "Campus & Rhythm Toolkit")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-amber)]">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>{t(locale, "校园与作息工具箱", "Campus & Rhythm Toolkit")}</span>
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

      <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
        {t(
          locale,
          "按考试周、生物钟与寝室共居场景按需调节，保持主界面清爽安静。",
          "Tune exam anchors, body clock, dorm pact, and bedtime steps here without cluttering Today.",
        )}
      </p>

      <div className="mt-4 space-y-3">
        {/* 1. Finals Survival Mode */}
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <Shield className="h-4 w-4 text-[var(--accent-amber)]" />
              <span>{t(locale, "期末周底线护航模式", "Finals Survival Mode")}</span>
            </div>
            <button
              type="button"
              aria-pressed={finalsEnabled}
              onClick={() => onProfilePatch({ finalsMode: !finalsEnabled })}
              className={`min-h-[30px] rounded-full px-3 text-[11px] font-medium transition-colors ${
                finalsEnabled
                  ? "bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)]"
              }`}
            >
              {finalsEnabled ? t(locale, "已开启", "Active") : t(locale, "点击开启", "Enable")}
            </button>
          </div>

          {finalsEnabled && insights.finalsAnchor && (
            <div className="space-y-2 rounded-xl bg-[var(--bg-surface)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[var(--accent-amber)]">
                  {t(
                    locale,
                    `最晚 ${insights.finalsAnchor.latestLightsOutHHmm} 闭眼 · 保底 ${anchorHours}h`,
                    `Lights out by ${insights.finalsAnchor.latestLightsOutHHmm} · ${anchorHours}h anchor`,
                  )}
                </span>
                <div className="flex items-center gap-1">
                  {([4.5, 6.0] as const).map((hrs) => (
                    <button
                      key={hrs}
                      type="button"
                      aria-pressed={anchorHours === hrs}
                      onClick={() => onProfilePatch({ finalsAnchorHours: hrs })}
                      className={`min-h-[26px] rounded-full px-2.5 text-[10px] font-medium tabular-nums ${
                        anchorHours === hrs
                          ? "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {hrs}h
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {locale === "en"
                  ? insights.finalsAnchor.noteEn
                  : insights.finalsAnchor.noteZh}
              </p>
            </div>
          )}
        </div>

        {/* 2. 45s Body Clock Check */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-xs">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <Clock className="h-4 w-4 text-[var(--accent-sage)]" />
              <span>{t(locale, "45 秒生物钟校准", "45s Body Clock Check")}</span>
            </div>
            {lifestyle && (
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                {t(locale, "当前类型：", "Current: ")}
                {locale === "en" ? lifestyle.chronotypeLabelEn : lifestyle.chronotypeLabelZh}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenChronotypeQuiz();
            }}
            className="min-h-[34px] shrink-0 rounded-full bg-[var(--bg-surface)] px-3 text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)] hover:opacity-85"
          >
            {t(locale, "去校准", "Calibrate")}
          </button>
        </div>

        {/* 3. Dorm Pact + Dorm Quiet Mode */}
        <div className="space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <Users className="h-4 w-4 text-[var(--accent-lavender)]" />
              <span>{t(locale, "寝室共居公约与静音护眠", "Dorm Pact & Quiet Mode")}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDormPactSheet();
              }}
              className="min-h-[32px] rounded-full bg-[var(--bg-surface)] px-3 text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)]"
            >
              {t(locale, "打开寝室公约", "Open Dorm Pact")}
            </button>
          </div>

          <button
            type="button"
            aria-pressed={Boolean(profile.dormQuietMode)}
            onClick={() => onProfilePatch({ dormQuietMode: !profile.dormQuietMode })}
            className={`flex min-h-[36px] w-full items-center justify-between rounded-xl px-3 text-[11px] transition-colors ${
              profile.dormQuietMode
                ? "bg-[var(--accent-lavender-soft)] font-medium text-[var(--accent-lavender)]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <VolumeX className="h-3.5 w-3.5" />
              <span>{t(locale, "寝室静音护眠模式", "Dorm Quiet Mode")}</span>
            </span>
            <span>
              {profile.dormQuietMode
                ? t(locale, "已开启（耳机/视觉提醒）", "On (Headphones / Visual)")
                : t(locale, "已关闭", "Off")}
            </span>
          </button>
        </div>

        {/* 4. 3-Step Bedtime Flow Builder */}
        <BedtimeFlowSelector
          key={`toolkit-flow-${(profile.bedtimeFlowSteps ?? []).join("-")}`}
          initialSteps={profile.bedtimeFlowSteps}
          locale={locale}
          saving={savingFlow}
          onSaveSteps={async (steps) => {
            setSavingFlow(true);
            try {
              await onProfilePatch({ bedtimeFlowSteps: steps });
            } finally {
              setSavingFlow(false);
            }
          }}
        />

        {/* 5. 30s Interactive Campus Guide + Share Demo */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-xs">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <Compass className="h-4 w-4 text-[var(--accent-amber)]" />
              <span>{t(locale, "新手 30 秒指南 · 分享体验", "30s Quick Guide & Share")}</span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
              {t(
                locale,
                "快速体验精力曲线、作业停靠，或复制链接给同学试用",
                "Walk through key flows or copy iPhone / demo links for classmates",
              )}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWelcomeGuide();
              }}
              className="min-h-[34px] rounded-full bg-[var(--bg-surface)] px-3 text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)] hover:opacity-85"
            >
              {t(locale, "打开指南", "Open Guide")}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShareApp();
              }}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[var(--accent-amber-soft)] px-3 text-[11px] font-medium text-[var(--accent-amber)] hover:opacity-85"
            >
              <Share2 className="h-3 w-3" />
              <span>{t(locale, "分享给同学", "Share Demo")}</span>
            </button>
          </div>
        </div>

        {/* 6. Quick Switch to Bedtime Zen */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onSwitchToZen();
          }}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-dusk-soft)] text-xs font-medium text-[var(--accent-dusk)] transition-opacity hover:opacity-85"
        >
          <Moon className="h-3.5 w-3.5" />
          <span>{t(locale, "立即进入睡前极简模式 (Zen)", "Switch to Bedtime Zen Now")}</span>
          <Sparkles className="h-3 w-3" />
        </button>

        {/* Desktop Keyboard Shortcuts Legend */}
        <div className="hidden items-center justify-center rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2 text-[11px] text-[var(--text-secondary)] sm:flex">
          <span>
            {t(
              locale,
              "快捷键：1/2/3 切换标签 · Z 切换极简 · T 打开工具箱 · Esc 关闭弹窗",
              "Shortcuts: 1/2/3 Tabs · Z Toggle Zen · T Toolkit · Esc Close",
            )}
          </span>
        </div>
      </div>
    </SheetShell>
  );
}
