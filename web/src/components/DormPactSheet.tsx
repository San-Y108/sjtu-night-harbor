"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MoonStar, VolumeX, X } from "lucide-react";
import type { Locale } from "@/lib/types";
import { SheetShell } from "./ActionSheets";
import { t } from "./types-ui";

interface DormPactSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  dormQuietMode: boolean;
  onToggleDormQuietMode: (next: boolean) => Promise<void>;
}

export function DormPactSheet({
  open,
  onClose,
  locale,
  dormQuietMode,
  onToggleDormQuietMode,
}: DormPactSheetProps) {
  const [lightsOutTime, setLightsOutTime] = useState<"23:30" | "00:00">("23:30");
  const [enableLightsRule, setEnableLightsRule] = useState(true);
  const [enableNoMicRule, setEnableNoMicRule] = useState(true);
  const [enableEarlyBufferRule, setEnableEarlyBufferRule] = useState(true);
  const [enableDeskLampRule, setEnableDeskLampRule] = useState(true);
  const [copied, setCopied] = useState(false);
  const [togglingQuiet, setTogglingQuiet] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const pactLines: string[] = [];
  if (enableLightsRule) {
    pactLines.push(
      locale === "en"
        ? `• Main ceiling lights off by ${lightsOutTime} (desk lamp stays on for late study)`
        : `• 每晚 ${lightsOutTime} 关闭寝室大灯，留小桌灯给还在赶进度的室友`,
    );
  }
  if (enableNoMicRule) {
    pactLines.push(
      locale === "en"
        ? "• Voice chat off & gentle keystrokes/clicks after 00:00"
        : "• 00:00 后语音开麦移步走廊或改打字，鼠标键盘轻按",
    );
  }
  if (enableEarlyBufferRule) {
    pactLines.push(
      locale === "en"
        ? "• Quiet prep during the 30m before an 8 AM roommate's alarm"
        : "• 若有人明天早八，闹钟前 30 分钟起轻手轻脚不拉响水龙头",
    );
  }
  if (enableDeskLampRule) {
    pactLines.push(
      locale === "en"
        ? "• Desk lamp + earplugs pact: zero guilt for studying late or resting early"
        : "• 桌灯 + 耳塞互不内耗声明：早睡不用抱歉，晚学也不用内疚",
    );
  }

  const pactText =
    locale === "en"
      ? [
          "🌙 Our Dorm Quiet Pact (Gentle Night Harbor)",
          ...(pactLines.length > 0
            ? pactLines
            : ["• Let's keep late nights gentle for everyone in the room."]),
          "Thank you all—wishing everyone good rest tonight ✨",
        ].join("\n")
      : [
          "🌙 咱们寝室的夜间温柔公约",
          ...(pactLines.length > 0
            ? pactLines
            : ["• 大家作息时间不太一样，互相留一点安静的小缓冲。"]),
          "不用尴尬也不用互相不好意思，祝今夜都睡个好觉 ✨",
        ].join("\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pactText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleQuietToggle = async () => {
    setTogglingQuiet(true);
    try {
      await onToggleDormQuietMode(!dormQuietMode);
    } finally {
      setTogglingQuiet(false);
    }
  };

  const toggles = [
    {
      id: "lights",
      active: enableLightsRule,
      onToggle: () => setEnableLightsRule((v) => !v),
      zh: `主灯熄灯线（${lightsOutTime}）`,
      en: `Main lights off (${lightsOutTime})`,
    },
    {
      id: "nomic",
      active: enableNoMicRule,
      onToggle: () => setEnableNoMicRule((v) => !v),
      zh: "00:00 后不开麦 + 轻声按键",
      en: "Mic off & soft keys after 00:00",
    },
    {
      id: "early",
      active: enableEarlyBufferRule,
      onToggle: () => setEnableEarlyBufferRule((v) => !v),
      zh: "早八室友前 30 分钟轻手轻脚",
      en: "Quiet prep 30m before 8 AM class",
    },
    {
      id: "desklamp",
      active: enableDeskLampRule,
      onToggle: () => setEnableDeskLampRule((v) => !v),
      zh: "桌灯 + 耳塞互不内耗声明",
      en: "Desk lamp + earplugs no-guilt pact",
    },
  ];

  return (
    <SheetShell
      open={open}
      label={t(locale, "寝室夜间公约", "Dorm Quiet Pact")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-lavender)]">
          <MoonStar className="h-3.5 w-3.5" />
          <span>{t(locale, "寝室共居温柔公约", "SJTU Dorm Quiet Pact")}</span>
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

      <h2 className="font-sanctuary mt-2 text-lg font-semibold text-[var(--text-primary)]">
        {t(
          locale,
          "不用当面尴尬开口，直接发到寝室群的小约定",
          "A gentle, non-confrontational pact ready for your dorm group chat",
        )}
      </h2>

      {/* Lights-out Anchor + 4 Pact Toggles */}
      <div className="mt-3 flex items-center justify-between rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
        <span className="text-[var(--text-secondary)]">
          {t(locale, "大灯熄灯参考时刻", "Main light curfew")}
        </span>
        <div className="flex items-center gap-1">
          {(["23:30", "00:00"] as const).map((tm) => (
            <button
              key={tm}
              type="button"
              onClick={() => setLightsOutTime(tm)}
              className={`rounded-full px-2.5 py-1 text-[11px] tabular-nums transition-colors ${
                lightsOutTime === tm
                  ? "bg-[var(--accent-amber-soft)] font-medium text-[var(--accent-amber)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              {tm}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {toggles.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.active}
            onClick={item.onToggle}
            className={`flex min-h-[38px] items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-[11px] transition-colors ${
              item.active
                ? "bg-[var(--accent-sage-soft)] font-medium text-[var(--accent-sage)] ring-1 ring-[var(--accent-sage)]/30"
                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            <span>{locale === "en" ? item.en : item.zh}</span>
            {item.active && <Check className="h-3.5 w-3.5 shrink-0" />}
          </button>
        ))}
      </div>

      {/* Live WeChat-Ready Preview */}
      <pre className="mt-3 whitespace-pre-wrap rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 font-sans text-xs leading-relaxed text-[var(--text-primary)]">
        {pactText}
      </pre>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>
            {copied
              ? t(locale, "已复制，可发微信群", "Copied for group chat")
              : t(locale, "一键复制公约文案", "Copy Dorm Pact")}
          </span>
        </button>

        <button
          type="button"
          disabled={togglingQuiet}
          aria-pressed={dormQuietMode}
          onClick={handleQuietToggle}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors disabled:opacity-60 ${
            dormQuietMode
              ? "bg-[var(--accent-lavender-soft)] text-[var(--accent-lavender)] ring-1 ring-[var(--accent-lavender)]/35"
              : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
          }`}
        >
          <VolumeX className="h-3.5 w-3.5" />
          <span>
            {dormQuietMode
              ? t(locale, "寝室静音护眠：开", "Dorm Quiet: On")
              : t(locale, "寝室静音护眠", "Dorm Quiet Mode")}
          </span>
        </button>
      </div>
    </SheetShell>
  );
}
