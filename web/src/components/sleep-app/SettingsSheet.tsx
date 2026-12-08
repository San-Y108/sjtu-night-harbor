"use client";

import { useState, useSyncExternalStore } from "react";
import { Cloud, Download, Plus, RotateCcw, Smartphone, Watch } from "lucide-react";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import type {
  AppTheme,
  NavScheme,
  ReasonPreset,
  SleepAppProfile,
  SleepAppState,
  WearableSource,
} from "@/lib/sleep-app/types";
import { TactileSheetFrame } from "./TactileSheetFrame";

interface SettingsSheetProps {
  open: boolean;
  profile: SleepAppProfile;
  reasonPresets: ReasonPreset[];
  onClose: () => void;
  onSaveSettings: (patch: {
    windDownTime?: string;
    targetBedtime?: string;
    wearableBrand?: WearableSource;
    navScheme?: NavScheme;
    theme?: AppTheme;
    pushChannels?: {
      webPushEnabled?: boolean;
      barkUrl?: string;
      ntfyTopic?: string;
    };
    resetDemo?: boolean;
    startFresh?: boolean;
  }) => Promise<{ ok: boolean; state?: SleepAppState; error?: string }>;
  onAddCustomPresetAction: (
    reasonId: string,
    label: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenAndroidInstall: () => void;
  onReplaySplash: () => void;
}

function subscribeNativeSyncEvents(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleVisibility = () => {
    if (document.visibilityState === "visible") {
      onStoreChange();
    }
  };
  window.addEventListener("focus", onStoreChange);
  window.addEventListener("wanan-records-changed", onStoreChange);
  document.addEventListener("visibilitychange", handleVisibility);
  return () => {
    window.removeEventListener("focus", onStoreChange);
    window.removeEventListener("wanan-records-changed", onStoreChange);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}

function getHasNativeCloud(): boolean {
  if (typeof window === "undefined") return false;
  return typeof window.WananNative?.openCloud === "function";
}

function getNativeCloudSummary(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = window.WananNative?.cloudSummary?.();
    return typeof raw === "string" ? raw.trim() : "";
  } catch {
    return "";
  }
}

function getNativeXiaomiSummary(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = window.WananNative?.xiaomiSummary?.();
    return typeof raw === "string" ? raw.trim() : "";
  } catch {
    return "";
  }
}

export function SettingsSheet({
  open,
  profile,
  reasonPresets,
  onClose,
  onSaveSettings,
  onAddCustomPresetAction,
  onOpenAndroidInstall,
  onReplaySplash,
}: SettingsSheetProps) {
  const [windDownTime, setWindDownTime] = useState(profile.windDownTime);
  const [targetBedtime, setTargetBedtime] = useState(profile.targetBedtime);
  const [barkUrl, setBarkUrl] = useState(profile.pushChannels.barkUrl);
  const [ntfyTopic, setNtfyTopic] = useState(profile.pushChannels.ntfyTopic);
  const [customReasonId, setCustomReasonId] = useState(reasonPresets[0]?.id || "ddl_rush");
  const [customActionLabel, setCustomActionLabel] = useState("");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [savedError, setSavedError] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const hasNativeCloud = useSyncExternalStore(
    subscribeNativeSyncEvents,
    getHasNativeCloud,
    () => false,
  );
  const nativeCloudSummary = useSyncExternalStore(
    subscribeNativeSyncEvents,
    getNativeCloudSummary,
    () => "",
  );
  const nativeXiaomiSummary = useSyncExternalStore(
    subscribeNativeSyncEvents,
    getNativeXiaomiSummary,
    () => "",
  );

  if (!open) return null;

  const isNight = profile.theme === "night";
  const subCard = isNight
    ? "border-[#2D323C] bg-[#13161B] text-[#DFDCD4]"
    : "border-[#EAE6DD] bg-[#FAF9F5] text-[#2B2924]";
  const inputStyle = isNight
    ? "border-[#303540] bg-[#12151A] text-[#EFECE6]"
    : "border-[#E3DFD6] bg-white text-[#1C1B18]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const handleSaveTimesAndPush = async () => {
    triggerTactileFeedback("light");
    const res = await onSaveSettings({
      windDownTime,
      targetBedtime,
      pushChannels: {
        webPushEnabled: profile.pushChannels.webPushEnabled,
        barkUrl,
        ntfyTopic,
      },
    });
    if (res.ok) {
      triggerTactileFeedback("success");
      setSavedError(false);
      setSavedMsg("设置已保存");
    } else {
      setSavedError(true);
      setSavedMsg(res.error || "保存失败，请检查输入");
    }
  };

  const handleResetDemo = async () => {
    const res = await onSaveSettings({ resetDemo: true });
    if (res.ok && res.state) {
      setWindDownTime(res.state.profile.windDownTime);
      setTargetBedtime(res.state.profile.targetBedtime);
      setBarkUrl(res.state.profile.pushChannels.barkUrl);
      setNtfyTopic(res.state.profile.pushChannels.ntfyTopic);
      setCustomReasonId(res.state.reasonPresets[0]?.id || "ddl_rush");
      setSavedError(false);
      setSavedMsg("已恢复默认示例数据");
    } else if (!res.ok) {
      setSavedError(true);
      setSavedMsg(res.error || "恢复失败");
    }
  };

  const handleExportAnonResearch = async () => {
    if (exportBusy) return;
    triggerTactileFeedback("light");
    setExportBusy(true);
    try {
      const res = await fetch("/api/sleep-app/research-export", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        userHash?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setSavedError(true);
        setSavedMsg(data?.error || "导出失败，请稍后再试");
        return;
      }
      const jsonText = JSON.stringify(data, null, 2);
      const filename = `wanan-stage2-anon-${data.userHash || "export"}.json`;

      if (typeof window !== "undefined" && typeof window.WananNative?.exportFile === "function") {
        try {
          const nativeOk = window.WananNative.exportFile(
            filename,
            "application/json",
            jsonText,
          );
          if (nativeOk !== false) {
            triggerTactileFeedback("success");
            setSavedError(false);
            setSavedMsg("已唤起系统保存匿名科研试用数据包（已隐去昵称、推送地址与待办文字）");
            return;
          }
        } catch {
          // Fall back to web Blob/clipboard below if native export throws.
        }
      }

      let downloaded = false;
      try {
        const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        downloaded = true;
      } catch {
        downloaded = false;
      }

      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(jsonText);
          copied = true;
        }
      } catch {
        copied = false;
      }

      triggerTactileFeedback("success");
      setSavedError(false);
      if (downloaded && copied) {
        setSavedMsg("已下载并复制匿名科研试用数据包（已隐去昵称、推送地址与待办文字）");
      } else if (downloaded) {
        setSavedMsg("已下载匿名科研试用数据包（已隐去昵称、推送地址与待办文字）");
      } else if (copied) {
        setSavedMsg("已复制匿名科研试用数据包到剪贴板（已隐去昵称、推送地址与待办文字）");
      } else {
        setSavedMsg("已生成匿名科研试用数据包（已隐去昵称、推送地址与待办文字）");
      }
    } catch {
      setSavedError(true);
      setSavedMsg("网络连接失败，导出未完成");
    } finally {
      setExportBusy(false);
    }
  };

  const handleAddPreset = async () => {
    const clean = customActionLabel.trim();
    if (!clean) return;
    const res = await onAddCustomPresetAction(customReasonId, clean);
    if (res.ok) {
      setCustomActionLabel("");
      setSavedError(false);
      const targetName =
        reasonPresets.find((r) => r.id === customReasonId)?.shortLabel || "当前";
      setSavedMsg(`已添加到「${targetName}」预设动作`);
    } else {
      setSavedError(true);
      setSavedMsg(res.error || "添加失败，请换一句更自然的表达");
    }
  };

  return (
    <TactileSheetFrame
      open={open}
      theme={profile.theme}
      onClose={onClose}
      testId="settings-sheet"
      ariaLabelledBy="settings-sheet-title"
      closeLabel="关闭"
      bodyClassName="mt-1 space-y-4"
      header={
        <h3 id="settings-sheet-title" className="text-base font-semibold">
          偏好与预设小动作
        </h3>
      }
    >
        {/* Navigation Scheme Comparison A vs B */}
        <section className={`space-y-2 rounded-2xl border p-3.5 ${subCard}`}>
          <p className="text-xs font-medium">页面切换方式（可随时切换对比体验）</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => onSaveSettings({ navScheme: "dots" })}
              data-testid="choose-nav-dots"
              className={`sleep-press rounded-xl border px-3 py-2 text-left ${
                profile.navScheme === "dots"
                  ? isNight
                    ? "border-[#5D8A6B] bg-[#1A3528] text-[#C4F0D2]"
                    : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] font-medium"
                  : inputStyle
              }`}
            >
              方案 A：底部三圆点 + 左滑右滑
            </button>
            <button
              type="button"
              onClick={() => onSaveSettings({ navScheme: "sidebar" })}
              data-testid="choose-nav-sidebar"
              className={`sleep-press rounded-xl border px-3 py-2 text-left ${
                profile.navScheme === "sidebar"
                  ? isNight
                    ? "border-[#5D8A6B] bg-[#1A3528] text-[#C4F0D2]"
                    : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] font-medium"
                  : inputStyle
              }`}
            >
              方案 B：左上角侧边栏切换
            </button>
          </div>
        </section>

        {/* Visual Theme & Splash Replay */}
        <section className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5 ${subCard}`}>
          <div className="flex items-center gap-2 text-xs">
            <span className={mutedText}>界面色调：</span>
            <button
              type="button"
              onClick={() => onSaveSettings({ theme: "warm" })}
              className={`sleep-press rounded-lg border px-2.5 py-1 ${
                profile.theme === "warm"
                  ? "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] font-medium"
                  : inputStyle
              }`}
            >
              暖纸白
            </button>
            <button
              type="button"
              onClick={() => onSaveSettings({ theme: "night" })}
              className={`sleep-press rounded-lg border px-2.5 py-1 ${
                profile.theme === "night"
                  ? "border-[#5D8A6B] bg-[#1A3528] text-[#C4F0D2] font-medium"
                  : inputStyle
              }`}
            >
              夜间柔黑
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerTactileFeedback("light");
              onClose();
              onReplaySplash();
            }}
            data-testid="replay-splash-btn"
            className="sleep-press-subtle text-xs underline underline-offset-2 opacity-80"
          >
            重播 5 秒开屏日历
          </button>
        </section>

        {/* Bedtime Times & Wearable Source */}
        <section className={`space-y-3 rounded-2xl border p-3.5 ${subCard}`}>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="min-w-0 space-y-1">
              <span className={mutedText}>收拾上床提醒时间</span>
              <input
                type="time"
                value={windDownTime}
                onChange={(e) => setWindDownTime(e.target.value)}
                className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs ${inputStyle}`}
              />
            </label>
            <label className="min-w-0 space-y-1">
              <span className={mutedText}>早睡标绿截止线</span>
              <input
                type="time"
                value={targetBedtime}
                onChange={(e) => setTargetBedtime(e.target.value)}
                className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs ${inputStyle}`}
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className={`text-xs ${mutedText}`}>常用手环 / 手表：</span>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {(
                [
                  { id: "apple_watch", label: "Apple Watch" },
                  { id: "xiaomi_band", label: "小米手环" },
                  { id: "huawei_band", label: "华为手环" },
                  { id: "phone_wakeup", label: "仅用手机感知" },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onSaveSettings({ wearableBrand: b.id })}
                  className={`sleep-press rounded-xl border px-2.5 py-1.5 text-left ${
                    profile.wearableBrand === b.id
                      ? isNight
                        ? "border-[#5D8A6B] bg-[#1A3528] text-[#C4F0D2]"
                        : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] font-medium"
                      : inputStyle
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Customize Micro-actions for morning zero-typing choices */}
        <section className={`space-y-2.5 rounded-2xl border p-3.5 ${subCard}`}>
          <p className="text-xs font-medium">补充各情况的备选小动作（方便早上直接勾选）</p>
          <select
            value={customReasonId}
            onChange={(e) => setCustomReasonId(e.target.value)}
            className={`w-full min-w-0 max-w-full rounded-xl border px-2.5 py-2 text-xs ${inputStyle}`}
          >
            {reasonPresets.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="text"
              value={customActionLabel}
              onChange={(e) => setCustomActionLabel(e.target.value)}
              placeholder="例如：把平板拿去客厅充电..."
              className={`min-w-0 flex-1 rounded-xl border px-3 py-1.5 text-xs ${inputStyle}`}
            />
            <button
              type="button"
              onClick={handleAddPreset}
              disabled={!customActionLabel.trim()}
              className={`sleep-press inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40 ${
                isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>加入</span>
            </button>
          </div>
        </section>

        {/* Android Native Offline Storage & Optional Sync */}
        {hasNativeCloud && (
          <section
            data-testid="android-native-sync-card"
            className={`space-y-2.5 rounded-2xl border p-3.5 ${subCard}`}
          >
            <div className="space-y-0.5">
              <p className="text-xs font-semibold">手机离线保存与同步（安卓端）</p>
              <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                记录默认保存在本机，宿舍断网或飞行模式也能照常使用；换机或想自动拉取手环睡眠时再按需开启即可。
              </p>
            </div>

            <div className={`space-y-1 rounded-xl border px-3 py-2 text-[11px] ${inputStyle}`}>
              <p className="flex items-start justify-between gap-2">
                <span className={mutedText}>坚果云同步：</span>
                <span data-testid="native-cloud-summary" className="min-w-0 text-right break-words">
                  {nativeCloudSummary || "仅保存在本机（未开启）"}
                </span>
              </p>
              <p className="flex items-start justify-between gap-2">
                <span className={mutedText}>小米睡眠同步：</span>
                <span data-testid="native-xiaomi-summary" className="min-w-0 text-right break-words">
                  {nativeXiaomiSummary || "未开启（可随时手动或自动同步）"}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <button
                type="button"
                data-testid="native-open-cloud-btn"
                onClick={() => {
                  triggerTactileFeedback("light");
                  try {
                    window.WananNative?.openCloud?.();
                  } catch {
                    setSavedError(true);
                    setSavedMsg("未能打开坚果云同步页面，请稍后再试");
                  }
                }}
                className={`sleep-press inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-medium ${inputStyle}`}
              >
                <Cloud
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isNight ? "text-[#7EA98C]" : "text-[#2F5E40]"
                  }`}
                />
                <span>坚果云同步与换机</span>
              </button>
              <button
                type="button"
                data-testid="native-open-xiaomi-btn"
                onClick={() => {
                  triggerTactileFeedback("light");
                  try {
                    window.WananNative?.openXiaomi?.();
                  } catch {
                    setSavedError(true);
                    setSavedMsg("未能打开小米睡眠同步页面，请稍后再试");
                  }
                }}
                className={`sleep-press inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-medium ${inputStyle}`}
              >
                <Watch
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isNight ? "text-[#7EA98C]" : "text-[#2F5E40]"
                  }`}
                />
                <span>小米睡眠自动同步</span>
              </button>
            </div>
          </section>
        )}

        {/* Android APK Download & Classmate Share */}
        <section className={`rounded-2xl border p-3.5 ${subCard}`}>
          <button
            type="button"
            onClick={() => {
              triggerTactileFeedback("light");
              onClose();
              onOpenAndroidInstall();
            }}
            data-testid="settings-open-android-install-btn"
            className={`sleep-press-subtle flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left ${inputStyle}`}
          >
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-medium">
                <Smartphone
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isNight ? "text-[#7EA98C]" : "text-[#2F5E40]"
                  }`}
                />
                <span>下载安卓安装包 (.apk) / 分享给同学</span>
              </p>
              <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                免翻墙离线可用，也支持免安装 3 秒装到桌面
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                isNight ? "bg-[#1A3528] text-[#9AD4AD]" : "bg-[#E8F4EB] text-[#2F5E40]"
              }`}
            >
              打开
            </span>
          </button>
        </section>

        {/* Cross-platform Push Endpoints */}
        <section className={`space-y-2.5 rounded-2xl border p-3.5 ${subCard}`}>
          <p className="text-xs font-medium">全端睡前推送配置（手机 / 平板 / 电脑，可选）</p>
          <input
            type="url"
            value={barkUrl}
            onChange={(e) => setBarkUrl(e.target.value)}
            placeholder="苹果设备 Bark 推送地址，如 https://api.day.app/你的Key"
            className={`w-full rounded-xl border px-3 py-1.5 text-xs ${inputStyle}`}
          />
          <input
            type="text"
            value={ntfyTopic}
            onChange={(e) => setNtfyTopic(e.target.value)}
            placeholder="安卓/电脑/平板 ntfy 频道名，如 sjtu-sleep-2026"
            className={`w-full rounded-xl border px-3 py-1.5 text-xs ${inputStyle}`}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  const res = await onSaveSettings({ startFresh: true });
                  if (res.ok) {
                    setSavedMsg("已清空示例数据，今晚就是你的第一晚");
                    setSavedError(false);
                  } else {
                    setSavedError(true);
                    setSavedMsg(res.error || "清空示例失败");
                  }
                }}
                data-testid="start-fresh-btn"
                className={`sleep-press-subtle text-xs underline underline-offset-2 ${
                  isNight ? "text-[#9AD4AD]" : "text-[#2F5E40]"
                }`}
              >
                清空示例，开始真实记录
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className={`sleep-press-subtle inline-flex items-center gap-1 text-xs underline underline-offset-2 ${mutedText}`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>恢复默认示例</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleSaveTimesAndPush}
              className={`sleep-press rounded-xl px-4 py-1.5 text-xs font-medium text-white ${
                isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
              }`}
            >
              保存时间与推送
            </button>
          </div>
        </section>

        {/* Anonymous Research Export (Zero PII) */}
        <section className={`rounded-2xl border p-3 ${subCard}`}>
          <button
            type="button"
            disabled={exportBusy}
            onClick={handleExportAnonResearch}
            data-testid="export-anon-research-btn"
            className={`sleep-press-subtle flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium disabled:opacity-50 ${inputStyle}`}
          >
            <Download className="h-3.5 w-3.5 shrink-0 opacity-80" />
            <span className="truncate">
              {exportBusy
                ? "正在生成匿名数据包..."
                : "导出匿名科研试用数据包（不含昵称与待办文字）"}
            </span>
          </button>
        </section>

        {savedMsg && (
          <p
            role={savedError ? "alert" : "status"}
            data-testid="settings-feedback-msg"
            className={`sleep-detail-fade text-center text-xs font-medium break-words ${
              savedError
                ? isNight
                  ? "text-[#F3C6BA]"
                  : "text-[#8C3B28]"
                : isNight
                  ? "text-[#9AD4AD]"
                  : "text-[#2F5E40]"
            }`}
          >
            {savedMsg}
          </p>
        )}
    </TactileSheetFrame>
  );
}
