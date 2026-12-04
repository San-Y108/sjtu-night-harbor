"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import type { Locale } from "@/lib/types";
import { t } from "./types-ui";

interface VoiceOffloadButtonProps {
  locale: Locale;
  onTranscript: (text: string) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function VoiceOffloadButton({ locale, onTranscript }: VoiceOffloadButtonProps) {
  const [listening, setListening] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const stopListening = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const rec = recRef.current;
    recRef.current = null;
    setListening(false);
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        if (typeof rec.abort === "function") {
          rec.abort();
        } else {
          rec.stop();
        }
      } catch {
        // already stopped
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  const handleToggle = () => {
    if (listening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setStatusMsg(
        t(
          locale,
          "当前浏览器暂不支持语音听写，请直接打字记一句",
          "Voice dictation isn't supported in this browser—type a quick note instead",
        ),
      );
      return;
    }

    try {
      setStatusMsg(null);
      const rec = new Ctor();
      rec.lang = locale === "en" ? "en-US" : "zh-CN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          if (item?.[0]?.transcript) {
            parts.push(item[0].transcript.trim());
          }
        }
        const joined = parts.join(" ").trim();
        if (joined) {
          onTranscriptRef.current(joined);
          setStatusMsg(
            t(locale, "已转录进输入框", "Transcribed into your note"),
          );
        }
      };

      rec.onerror = () => {
        setStatusMsg(
          t(
            locale,
            "未能获取麦克风或语音识别，直接打字即可",
            "Microphone unavailable—you can type directly",
          ),
        );
        stopListening();
      };

      rec.onend = () => {
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        recRef.current = null;
        setListening(false);
      };

      recRef.current = rec;
      rec.start();
      setListening(true);

      // 15-second gentle cap so dictation automatically finishes
      timerRef.current = window.setTimeout(() => {
        stopListening();
      }, 15000);
    } catch {
      setStatusMsg(
        t(
          locale,
          "语音输入启动失败，请直接打字",
          "Could not start voice input—please type directly",
        ),
      );
      stopListening();
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={listening}
        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[11px] font-medium transition-colors ${
          listening
            ? "bg-[var(--accent-amber)] text-[var(--accent-amber-ink)]"
            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] ring-1 ring-[var(--border-hairline)] hover:text-[var(--text-primary)]"
        }`}
      >
        {listening ? (
          <Square className="h-3 w-3" />
        ) : (
          <Mic className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
        )}
        <span>
          {listening
            ? t(locale, "正在听写 (15s) · 点此结束", "Listening (15s) · Tap to stop")
            : t(locale, "熄灯语音记一句 (15s)", "15s Voice Offload")}
        </span>
      </button>

      {statusMsg && (
        <span className="text-[11px] text-[var(--text-muted)]">{statusMsg}</span>
      )}
    </div>
  );
}
