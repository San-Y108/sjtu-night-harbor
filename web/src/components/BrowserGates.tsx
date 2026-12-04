"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Compass, Share, Smartphone, X } from "lucide-react";
import type { Locale } from "@/lib/types";
import { t } from "./types-ui";

const SERVER_GATE_STATE = {
  isWeChat: false,
  isIosNonStandalone: false,
};

let cachedClientGateState: typeof SERVER_GATE_STATE | null = null;

function getClientGateSnapshot() {
  if (cachedClientGateState) return cachedClientGateState;
  const ua = navigator.userAgent || "";
  const isWeChat = /MicroMessenger/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const alreadyDismissed = sessionStorage.getItem("nh_dismiss_a2hs") === "1";
  cachedClientGateState = {
    isWeChat,
    isIosNonStandalone: !isWeChat && isIOS && !isStandalone && !alreadyDismissed,
  };
  return cachedClientGateState;
}

const subscribeNoop = () => () => {};

interface BrowserGatesProps {
  locale: Locale;
}

export function BrowserGates({ locale }: BrowserGatesProps) {
  const gate = useSyncExternalStore(
    subscribeNoop,
    getClientGateSnapshot,
    () => SERVER_GATE_STATE,
  );
  const [dismissedA2HS, setDismissedA2HS] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  const showSafariA2HS = gate.isIosNonStandalone && !dismissedA2HS;

  if (!gate.isWeChat && !showSafariA2HS) {
    return null;
  }

  return (
    <div className="space-y-2 pt-3">
      {gate.isWeChat && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--accent-dusk)]/35 bg-[var(--accent-dusk-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)] backdrop-blur-xl"
        >
          <div className="flex items-start gap-2.5">
            <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-dusk)]" />
            <div className="space-y-1">
              <p className="font-medium text-[var(--text-primary)]">
                {t(locale, "当前在微信内置浏览器中打开", "Opened inside WeChat browser")}
              </p>
              <p className="text-[var(--text-secondary)]">
                {t(
                  locale,
                  "微信内无法开启桌面提醒与后台计时。请点右上角「···」→「在默认浏览器（Safari）中打开」，15 秒即可添加到主屏幕。",
                  "Tap '···' at top right -> Open in Safari, then add to Home Screen in 15s for full reminders.",
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {showSafariA2HS && (
        <div
          style={{ boxShadow: "var(--card-shadow)" }}
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-secondary)] backdrop-blur-xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
              <div className="space-y-1">
                <p className="font-medium text-[var(--text-primary)]">
                  {t(locale, "15 秒添加到 iPhone 主屏幕", "Add to iPhone Home Screen in 15s")}
                </p>
                <p className="leading-relaxed">
                  {t(locale, "点底部 Safari「分享」图标 ", "Tap Safari Share ")}
                  <Share className="inline h-3.5 w-3.5 text-[var(--accent-amber)]" />{" "}
                  {t(
                    locale,
                    "→ 选择「添加到主屏幕」，即可零打扰全屏使用并支持睡前提醒。",
                    "-> Add to Home Screen for distraction-free fullscreen and reminders.",
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label={t(locale, "暂时收起添加到主屏幕提示", "Dismiss Add to Home Screen banner")}
              onClick={() => {
                setDismissedA2HS(true);
                sessionStorage.setItem("nh_dismiss_a2hs", "1");
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
