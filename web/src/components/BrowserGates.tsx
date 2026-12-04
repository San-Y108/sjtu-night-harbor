"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Compass, Share, Smartphone, X } from "lucide-react";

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

export function BrowserGates() {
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
          className="rounded-2xl border border-[#D4836A]/40 bg-[#D4836A]/12 px-4 py-3 text-xs leading-relaxed text-[#F2EDE4] backdrop-blur-xl"
        >
          <div className="flex items-start gap-2.5">
            <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#D4836A]" />
            <div className="space-y-1">
              <p className="font-medium text-[#F2EDE4]">
                当前在微信内置浏览器中打开
              </p>
              <p className="text-[#ABA7A0]">
                微信内无法开启桌面提醒与后台计时。请点右上角「···」→「在默认浏览器（Safari）中打开」，15 秒即可添加到主屏幕。
              </p>
            </div>
          </div>
        </div>
      )}

      {showSafariA2HS && (
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-xs text-[#ABA7A0] backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#E0A458]" />
              <div className="space-y-1">
                <p className="font-medium text-[#F2EDE4]">
                  15 秒添加到 iPhone 主屏幕
                </p>
                <p className="leading-relaxed">
                  点底部 Safari「分享」图标{" "}
                  <Share className="inline h-3.5 w-3.5 text-[#E0A458]" /> → 选择「添加到主屏幕」，即可零打扰全屏使用并支持睡前提醒。
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="暂时收起添加到主屏幕提示"
              onClick={() => {
                setDismissedA2HS(true);
                sessionStorage.setItem("nh_dismiss_a2hs", "1");
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#74727A] hover:bg-white/[0.06] hover:text-[#F2EDE4]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
