"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, MessageCircleHeart, Send, Sparkles, X } from "lucide-react";
import type {
  CoachAnswer,
  CoachQuestionId,
  CoachSuggestedActionType,
  Locale,
} from "@/lib/types";
import { SheetShell } from "./ActionSheets";
import { t } from "./types-ui";

interface CoachSheetProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  onTriggerAction: (actionType: CoachSuggestedActionType) => void;
}

const QUICK_QUESTIONS: Array<{
  id: CoachQuestionId;
  zh: string;
  en: string;
}> = [
  {
    id: "can_i_drink_coffee",
    zh: "现在还能喝咖啡吗？",
    en: "Can I drink coffee now?",
  },
  {
    id: "early_class_ddl_unfinished",
    zh: "明早八点有课DDL没写完怎么办？",
    en: "8 AM class + unfinished DDL?",
  },
  {
    id: "weekend_sleep_in",
    zh: "周末补觉到十二点行吗？",
    en: "Sleep until noon on weekends?",
  },
  {
    id: "tired_despite_sleep",
    zh: "睡够了为什么还是累？",
    en: "Why tired after enough sleep?",
  },
  {
    id: "cant_fall_asleep_now",
    zh: "现在躺下脑子转睡不着？",
    en: "Mind racing in bed right now?",
  },
  {
    id: "finals_damage_control",
    zh: "期末周怎么把熬夜伤害降到最低？",
    en: "Minimize finals-week late-night toll?",
  },
];

export function CoachSheet({
  open,
  onClose,
  locale,
  onTriggerAction,
}: CoachSheetProps) {
  const [customText, setCustomText] = useState("");
  const [activeId, setActiveId] = useState<CoachQuestionId | null>(null);
  const [answer, setAnswer] = useState<CoachAnswer | null>(null);
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const askCoach = async (payload: {
    questionId?: CoachQuestionId;
    customText?: string;
  }) => {
    setLoading(true);
    setErrMsg(null);
    if (payload.questionId) {
      setActiveId(payload.questionId);
    } else {
      setActiveId(null);
    }
    try {
      const res = await fetch("/api/coach/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t(locale, "睡眠助手暂时没能回复", "Could not reach coach"));
      }
      setAnswer(data as CoachAnswer);
    } catch (err) {
      setErrMsg(
        err instanceof Error ? err.message : t(locale, "请求失败，请稍后重试", "Request failed"),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;
    askCoach({ customText: trimmed });
  };

  return (
    <SheetShell
      open={open}
      label={t(locale, "个人睡眠小助手", "Personal Sleep Coach")}
      onClose={onClose}
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-amber)]">
          <MessageCircleHeart className="h-3.5 w-3.5" />
          <span>{t(locale, "夜泊睡眠小助手 · 实时数据解读", "Sleep Coach · Live Data Synthesis")}</span>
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
          "结合你今晚的咖啡因、早八课表与睡眠债来回答",
          "Grounded in your caffeine, 8 AM classes & sleep debt tonight",
        )}
      </h2>

      {/* 6 Quick 1-Tap Question Chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK_QUESTIONS.map((q) => {
          const active = activeId === q.id;
          return (
            <button
              key={q.id}
              type="button"
              disabled={loading}
              onClick={() => askCoach({ questionId: q.id })}
              className={`min-h-[34px] rounded-full px-3 py-1.5 text-left text-[11px] transition-colors disabled:opacity-60 ${
                active
                  ? "bg-[var(--accent-amber-soft)] font-medium text-[var(--accent-amber)] ring-1 ring-[var(--accent-amber)]/35"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {locale === "en" ? q.en : q.zh}
            </button>
          );
        })}
      </div>

      {/* Custom Question Box */}
      <form onSubmit={handleCustomSubmit} className="mt-3 flex items-center gap-2">
        <input
          type="text"
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          placeholder={t(
            locale,
            "或直接问一句（如：喝完奶茶睡不着怎么办？）",
            "Or ask directly (e.g., had milk tea late, what now?)",
          )}
          className="min-w-0 flex-1 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !customText.trim()}
          aria-label={t(locale, "发送提问", "Ask Sleep Coach")}
          className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[var(--accent-amber)] text-[var(--accent-amber-ink)] disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>

      {errMsg && (
        <p className="mt-3 rounded-xl bg-[var(--accent-dusk-soft)] px-3 py-2 text-xs text-[var(--accent-dusk)]">
          {errMsg}
        </p>
      )}

      {/* Grounded Coach Reply Card */}
      {loading && (
        <div className="mt-4 rounded-2xl bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-secondary)]">
          {t(locale, "正在结合你最近作息与课表计算建议...", "Checking your schedule & sleep metrics...")}
        </div>
      )}

      {!loading && answer && (
        <div className="mt-4 space-y-3 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-xs">
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
            <div className="font-semibold text-[var(--text-primary)]">
              {locale === "en" ? answer.answerTitleEn : answer.answerTitleZh}
            </div>
          </div>

          <p className="leading-relaxed text-[var(--text-secondary)]">
            {locale === "en" ? answer.answerBodyEn : answer.answerBodyZh}
          </p>

          {answer.dataPointsUsed.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {answer.dataPointsUsed.map((dp) => (
                <span
                  key={dp}
                  className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[10px] tabular-nums text-[var(--text-muted)]"
                >
                  {dp}
                </span>
              ))}
            </div>
          )}

          {answer.suggestedAction && (
            <button
              type="button"
              onClick={() => {
                const actionType = answer.suggestedAction?.type;
                if (actionType) {
                  onClose();
                  onTriggerAction(actionType);
                }
              }}
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--accent-sage-soft)] px-4 text-xs font-medium text-[var(--accent-sage)] ring-1 ring-[var(--accent-sage)]/30 transition-opacity hover:opacity-85"
            >
              <span>
                {locale === "en"
                  ? answer.suggestedAction.labelEn
                  : answer.suggestedAction.labelZh}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </SheetShell>
  );
}
