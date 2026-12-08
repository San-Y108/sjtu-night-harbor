"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { ANDROID_APK_META, ANDROID_SHARE_COPY } from "@/lib/sleep-app/android-release";
import type { AppTheme } from "@/lib/sleep-app/types";

interface AndroidInstallSheetProps {
  open: boolean;
  theme: AppTheme;
  canPromptPwaInstall: boolean;
  isStandaloneOrApk: boolean;
  onTriggerPwaInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
  onClose: () => void;
}

function subscribeNoop() {
  return () => {};
}

function getIsInWeChatOrQq(): boolean {
  if (typeof navigator === "undefined") return false;
  return /MicroMessenger|QQ\//i.test(navigator.userAgent || "");
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below for restricted WebViews
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function AndroidInstallSheet({
  open,
  theme,
  canPromptPwaInstall,
  isStandaloneOrApk,
  onTriggerPwaInstall,
  onClose,
}: AndroidInstallSheetProps) {
  const [pwaFeedback, setPwaFeedback] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const inWeChatOrQq = useSyncExternalStore(
    subscribeNoop,
    getIsInWeChatOrQq,
    () => false,
  );

  if (!open) return null;

  const isNight = theme === "night";
  const panelStyle = isNight
    ? "border-[#2B303A] bg-[#181B21] text-[#EFECE6]"
    : "border-[#E5E1D8] bg-white text-[#1C1B18]";
  const cardStyle = isNight
    ? "border-[#2D323C] bg-[#13161B] text-[#DFDCD4]"
    : "border-[#EAE6DD] bg-[#FAF9F5] text-[#2B2924]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";
  const warnStyle = isNight
    ? "border-[#6B542B] bg-[#282114] text-[#F5DFAF]"
    : "border-[#E5CFA0] bg-[#FDF7E7] text-[#6E4D12]";
  const softBtnStyle = isNight
    ? "border-[#3C6E4D] bg-[#1A3528] text-[#C4F0D2] hover:bg-[#214232]"
    : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] hover:bg-[#DCEEE1]";
  const neutralBtnStyle = isNight
    ? "border-[#303540] bg-[#1B1F27] text-[#DFDCD4] hover:bg-[#232833]"
    : "border-[#DCD6C9] bg-white text-[#2B2924] hover:bg-[#F3EFE6]";

  const handlePwaInstall = async () => {
    const outcome = await onTriggerPwaInstall();
    if (outcome === "accepted") {
      setPwaFeedback("已发起桌面安装，稍候就能在手机桌面看到「晚安小记」图标。");
    } else if (outcome === "dismissed") {
      setPwaFeedback("已取消本次安装，随时可以从顶部或设置里再试。");
    } else {
      setPwaFeedback("当前浏览器暂未弹出直装框，请点浏览器菜单「添加到主屏幕」。");
    }
  };

  const handleCopyShare = async () => {
    const ok = await copyTextWithFallback(ANDROID_SHARE_COPY);
    setCopyStatus(ok ? "copied" : "failed");
    window.setTimeout(() => {
      setCopyStatus("idle");
    }, 3500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-install-sheet-title"
      data-testid="android-install-sheet"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`max-h-[90dvh] w-full max-w-[420px] space-y-3.5 overflow-x-clip overflow-y-auto rounded-2xl border p-4 shadow-xl ${panelStyle}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="android-install-sheet-title"
              className="flex items-center gap-1.5 text-base font-semibold"
            >
              <Smartphone
                className={`h-4 w-4 shrink-0 ${isNight ? "text-[#7EA98C]" : "text-[#2F5E40]"}`}
              />
              <span>安卓手机下载与安装</span>
            </h3>
            <p className={`mt-0.5 text-xs ${mutedText}`}>
              {ANDROID_APK_META.appName} v{ANDROID_APK_META.version}，支持安装包直装或免安装放桌面
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭安卓安装弹窗"
            data-testid="close-android-install-btn"
            className="shrink-0 rounded-lg p-1 opacity-70 transition hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {inWeChatOrQq && (
          <div
            role="status"
            data-testid="wechat-qq-download-tip"
            className={`flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${warnStyle}`}
          >
            <Compass className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="min-w-0">
              微信/QQ 内限制直接下载安装包，请点右上角菜单选「在浏览器打开」即可一键下载安装
            </p>
          </div>
        )}

        {/* Card 1: Direct APK download */}
        <section className={`space-y-2.5 rounded-2xl border p-3.5 ${cardStyle}`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold">1. 直接下载安卓安装包 (.apk)</p>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${
                isNight ? "bg-[#1A3528] text-[#9AD4AD]" : "bg-[#E8F4EB] text-[#2F5E40]"
              }`}
            >
              不到 1MB
            </span>
          </div>

          <a
            href="/api/sleep-app/android-apk"
            download="wanan-xiaoji.apk"
            data-testid="download-android-apk-btn"
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-white transition ${
              isNight ? "bg-[#3C6E4D] hover:bg-[#467D58]" : "bg-[#2F5E40] hover:bg-[#264E35]"
            }`}
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>下载晚安小记安卓安装包 (.apk)</span>
          </a>

          <p className={`text-[11px] leading-relaxed ${mutedText}`}>
            小米澎湃 / 华为鸿蒙安装小提示：轻量包不到 1MB，仅需联网权限，无敏感权限，遇系统提示选继续安装即可。
          </p>

          <a
            href={ANDROID_APK_META.releasePageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 text-[11px] underline underline-offset-2 ${mutedText}`}
          >
            <span>备用入口：查看 GitHub 发布页</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </section>

        {/* Card 2: Instant WebAPK / PWA install */}
        <section className={`space-y-2 rounded-2xl border p-3.5 ${cardStyle}`}>
          <p className="text-xs font-semibold">2. 免安装包 3 秒直装桌面</p>
          {isStandaloneOrApk ? (
            <p
              className={`text-xs ${
                isNight ? "text-[#9AD4AD]" : "text-[#2F5E40]"
              }`}
            >
              当前设备已经以独立应用运行，下面可以直接复制链接分享给同学。
            </p>
          ) : (
            <>
              <button
                type="button"
                onClick={handlePwaInstall}
                data-testid="trigger-pwa-install-btn"
                className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                  canPromptPwaInstall ? softBtnStyle : neutralBtnStyle
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>免下安装包，一键装到桌面</span>
              </button>
              {pwaFeedback ? (
                <p
                  role="status"
                  className={`text-[11px] leading-relaxed ${
                    isNight ? "text-[#9AD4AD]" : "text-[#2F5E40]"
                  }`}
                >
                  {pwaFeedback}
                </p>
              ) : !canPromptPwaInstall ? (
                <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                  未弹出直装提示时，点浏览器菜单里的「添加到主屏幕」即可直接生成桌面图标。
                </p>
              ) : (
                <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                  当前浏览器已就绪，点击上方按钮即可直接安装到桌面。
                </p>
              )}
            </>
          )}
        </section>

        {/* Card 3: One-tap copy share copy */}
        <section className={`space-y-2 rounded-2xl border p-3.5 ${cardStyle}`}>
          <p className="text-xs font-semibold">3. 一键复制发给安卓同学</p>
          <p className={`break-all text-[11px] leading-relaxed ${mutedText}`}>
            {ANDROID_APK_META.shareInstallUrl}
          </p>
          <button
            type="button"
            onClick={handleCopyShare}
            data-testid="copy-android-share-btn"
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${neutralBtnStyle}`}
          >
            {copyStatus === "copied" ? (
              <>
                <Check
                  className={`h-3.5 w-3.5 shrink-0 ${isNight ? "text-[#7EA98C]" : "text-[#2F5E40]"}`}
                />
                <span>已复制试用文案与链接，去微信群粘贴吧</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span>复制试用文案与安装链接</span>
              </>
            )}
          </button>
          {copyStatus === "failed" && (
            <p
              role="alert"
              className={`text-[11px] ${isNight ? "text-[#F3C6BA]" : "text-[#8C3B28]"}`}
            >
              自动复制受限，请长按上方链接手动复制发送。
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
