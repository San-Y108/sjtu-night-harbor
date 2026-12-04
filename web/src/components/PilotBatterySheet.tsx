"use client";

import { useEffect, useState } from "react";
import { Check, ClipboardList, X } from "lucide-react";
import {
  BPS9_ITEMS,
  ISI3_ITEMS,
  WSPS6_ITEMS,
  type PilotSurveyDelta,
} from "@/lib/pilot-battery";
import type { Locale, PilotCheckpoint, PilotSurveyEntry } from "@/lib/types";
import { SheetShell } from "./ActionSheets";
import { t } from "./types-ui";

interface PilotBatterySheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
}

const DEFAULT_BPS9 = [3, 3, 3, 3, 3, 3, 3, 3, 3];
const DEFAULT_WSPS6 = [3, 3, 3, 3, 3, 3];
const DEFAULT_ISI3 = [1, 1, 1];

export function PilotBatterySheet({ open, onClose, locale }: PilotBatterySheetProps) {
  const [checkpoint, setCheckpoint] = useState<PilotCheckpoint>("day0");
  const [surveys, setSurveys] = useState<PilotSurveyEntry[]>([]);
  const [latestDelta, setLatestDelta] = useState<PilotSurveyDelta | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [bps9Raw, setBps9Raw] = useState<number[]>(DEFAULT_BPS9);
  const [wsps6Raw, setWsps6Raw] = useState<number[]>(DEFAULT_WSPS6);
  const [isi3Raw, setIsi3Raw] = useState<number[]>(DEFAULT_ISI3);
  const [submitting, setSubmitting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const applyCheckpointDraft = (
    targetCheckpoint: PilotCheckpoint,
    list: PilotSurveyEntry[],
  ) => {
    const existing = list.find((s) => s.checkpoint === targetCheckpoint);
    if (existing) {
      setConsentAccepted(existing.consentAccepted);
      setBps9Raw([...existing.bps9Raw]);
      setWsps6Raw([...existing.wsps6Raw]);
      setIsi3Raw([...existing.isi3Raw]);
    } else {
      setBps9Raw([...DEFAULT_BPS9]);
      setWsps6Raw([...DEFAULT_WSPS6]);
      setIsi3Raw([...DEFAULT_ISI3]);
    }
  };

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/pilot/survey", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list: PilotSurveyEntry[] = Array.isArray(data.surveys)
          ? data.surveys
          : [];
        setSurveys(list);
        setLatestDelta(data.latestDelta ?? null);
        applyCheckpointDraft(checkpoint, list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, checkpoint]);

  const handleSelectCheckpoint = (next: PilotCheckpoint) => {
    setCheckpoint(next);
    setSavedMsg(null);
    setErrMsg(null);
    applyCheckpointDraft(next, surveys);
  };

  const handleSubmit = async () => {
    if (!consentAccepted) {
      setErrMsg(
        t(
          locale,
          "请先勾选匿名研究知情同意确认框",
          "Please accept the anonymous study consent checkbox first",
        ),
      );
      return;
    }
    setSubmitting(true);
    setErrMsg(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/pilot/survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkpoint,
          consentAccepted,
          bps9Raw,
          wsps6Raw,
          isi3Raw,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t(locale, "提交失败", "Submit failed"));
      }
      setSurveys(data.surveys ?? []);
      setLatestDelta(data.latestDelta ?? null);
      setSavedMsg(
        t(
          locale,
          `已保存 ${checkpoint.toUpperCase()} 问卷（BPS-9 ${data.entry.bps9Total}，WSPS-6 ${data.entry.wsps6Total}，ISI-3 ${data.entry.isi3Total}）`,
          `Saved ${checkpoint.toUpperCase()} battery (BPS-9 ${data.entry.bps9Total}, WSPS-6 ${data.entry.wsps6Total}, ISI-3 ${data.entry.isi3Total})`,
        ),
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t(locale, "提交失败", "Submit failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const currentEntry = surveys.find((s) => s.checkpoint === checkpoint) ?? null;

  return (
    <SheetShell
      open={open}
      label={t(locale, "4 周研究对照问卷", "4-Week Pilot Survey Battery")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-lavender)]">
          <ClipboardList className="h-3.5 w-3.5" />
          <span>{t(locale, "试测对照问卷（仅研究模式）", "Pilot Survey Battery (?pilot=1)")}</span>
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

      {/* Checkpoint Tabs */}
      <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-full bg-[var(--bg-subtle)] p-1 text-xs">
        {(
          [
            { id: "day0", zh: "Day 0 基线", en: "Day 0" },
            { id: "day18", zh: "Day 18 对照", en: "Day 18" },
            { id: "day28", zh: "Day 28 结束", en: "Day 28" },
          ] as const
        ).map((tab) => {
          const active = checkpoint === tab.id;
          const done = surveys.some((s) => s.checkpoint === tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectCheckpoint(tab.id)}
              aria-pressed={active}
              className={`min-h-[34px] rounded-full px-2 font-medium transition-colors ${
                active
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {locale === "en" ? tab.en : tab.zh}
              {done ? " ✓" : ""}
            </button>
          );
        })}
      </div>

      {/* Consent Disclosure */}
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-2xl bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
        <input
          type="checkbox"
          checked={consentAccepted}
          onChange={(e) => setConsentAccepted(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-amber)]"
        />
        <span>
          {t(
            locale,
            "我已知晓并同意：本问卷仅用于交大睡眠支持研究匿名对照分析（BPS-9 / WSPS-6 / ISI-3），不采集真实姓名与学号，可随时导出或退出。",
            "I consent to submit this anonymous pilot battery (BPS-9 / WSPS-6 / ISI-3) for research comparison. No name or student ID is collected.",
          )}
        </span>
      </label>

      {/* Saved Summary & Delta */}
      {currentEntry && (
        <div className="mt-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs">
          <div className="font-medium text-[var(--accent-sage)]">
            {t(
              locale,
              `已记录得分 · BPS-9 ${currentEntry.bps9Total} (均值 ${currentEntry.bps9Mean}) · WSPS-6 ${currentEntry.wsps6Total} · ISI-3 ${currentEntry.isi3Total}`,
              `Saved · BPS-9 ${currentEntry.bps9Total} (mean ${currentEntry.bps9Mean}) · WSPS-6 ${currentEntry.wsps6Total} · ISI-3 ${currentEntry.isi3Total}`,
            )}
          </div>
          {latestDelta && (
            <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
              {t(
                locale,
                `对照变化 (${latestDelta.baselineCheckpoint} → day28)：BPS-9 ${latestDelta.bps9Delta > 0 ? "+" : ""}${latestDelta.bps9Delta}，WSPS-6 ${latestDelta.wsps6Delta > 0 ? "+" : ""}${latestDelta.wsps6Delta}，ISI-3 ${latestDelta.isi3Delta > 0 ? "+" : ""}${latestDelta.isi3Delta}`,
                `Change (${latestDelta.baselineCheckpoint} -> day28): BPS-9 ${latestDelta.bps9Delta > 0 ? "+" : ""}${latestDelta.bps9Delta}, WSPS-6 ${latestDelta.wsps6Delta > 0 ? "+" : ""}${latestDelta.wsps6Delta}, ISI-3 ${latestDelta.isi3Delta > 0 ? "+" : ""}${latestDelta.isi3Delta}`,
              )}
            </div>
          )}
        </div>
      )}

      {/* Survey Items */}
      <div className="mt-4 space-y-4">
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            {t(locale, "BPS-9 睡前拖延（1=几乎从不 → 5=几乎总是）", "BPS-9 (1=Almost never -> 5=Almost always)")}
          </div>
          {BPS9_ITEMS.map((item, idx) => (
            <div key={idx} className="rounded-2xl bg-[var(--bg-subtle)] p-3 text-xs">
              <p className="text-[var(--text-primary)]">
                {idx + 1}. {locale === "en" ? item.en : item.zh}
              </p>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((score) => (
                  <button
                    key={score}
                    type="button"
                    aria-pressed={bps9Raw[idx] === score}
                    onClick={() =>
                      setBps9Raw((prev) => prev.map((v, i) => (i === idx ? score : v)))
                    }
                    className={`min-h-[32px] rounded-full tabular-nums transition-colors ${
                      bps9Raw[idx] === score
                        ? "bg-[var(--accent-amber)] font-semibold text-[var(--accent-amber-ink)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {score}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            {t(locale, "WSPS-6 睡前用手机（1=从不 → 5=总是）", "WSPS-6 (1=Never -> 5=Always)")}
          </div>
          {WSPS6_ITEMS.map((item, idx) => (
            <div key={idx} className="rounded-2xl bg-[var(--bg-subtle)] p-3 text-xs">
              <p className="text-[var(--text-primary)]">
                {idx + 1}. {locale === "en" ? item.en : item.zh}
              </p>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((score) => (
                  <button
                    key={score}
                    type="button"
                    aria-pressed={wsps6Raw[idx] === score}
                    onClick={() =>
                      setWsps6Raw((prev) => prev.map((v, i) => (i === idx ? score : v)))
                    }
                    className={`min-h-[32px] rounded-full tabular-nums transition-colors ${
                      wsps6Raw[idx] === score
                        ? "bg-[var(--accent-lavender)] font-semibold text-[var(--accent-amber-ink)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {score}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            {t(locale, "ISI-3 睡眠困扰度（0=无 → 4=极高）", "ISI-3 (0=None -> 4=Very high)")}
          </div>
          {ISI3_ITEMS.map((item, idx) => (
            <div key={idx} className="rounded-2xl bg-[var(--bg-subtle)] p-3 text-xs">
              <p className="text-[var(--text-primary)]">
                {idx + 1}. {locale === "en" ? item.en : item.zh}
              </p>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {[0, 1, 2, 3, 4].map((score) => (
                  <button
                    key={score}
                    type="button"
                    aria-pressed={isi3Raw[idx] === score}
                    onClick={() =>
                      setIsi3Raw((prev) => prev.map((v, i) => (i === idx ? score : v)))
                    }
                    className={`min-h-[32px] rounded-full tabular-nums transition-colors ${
                      isi3Raw[idx] === score
                        ? "bg-[var(--accent-sage)] font-semibold text-[var(--accent-amber-ink)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {score}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {errMsg && (
        <p className="mt-3 rounded-xl bg-[var(--accent-dusk-soft)] px-3 py-2 text-xs text-[var(--accent-dusk)]">
          {errMsg}
        </p>
      )}
      {savedMsg && (
        <p className="mt-3 rounded-xl bg-[var(--accent-sage-soft)] px-3 py-2 text-xs text-[var(--accent-sage)]">
          {savedMsg}
        </p>
      )}

      <button
        type="button"
        disabled={submitting}
        onClick={handleSubmit}
        className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-amber)] text-sm font-semibold text-[var(--accent-amber-ink)] disabled:opacity-60"
      >
        <Check className="h-4 w-4" />
        <span>
          {submitting
            ? t(locale, "提交中...", "Submitting...")
            : t(locale, `提交 ${checkpoint.toUpperCase()} 问卷`, `Submit ${checkpoint.toUpperCase()} Battery`)}
        </span>
      </button>
    </SheetShell>
  );
}
