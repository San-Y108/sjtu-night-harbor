"use client";

import { useState } from "react";
import { Plus, RotateCcw, Smartphone, X } from "lucide-react";
import type {
  AppTheme,
  NavScheme,
  ReasonPreset,
  SleepAppProfile,
  SleepAppState,
  WearableSource,
} from "@/lib/sleep-app/types";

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

  if (!open) return null;

  const isNight = profile.theme === "night";
  const panelStyle = isNight
    ? "border-[#2B303A] bg-[#181B21] text-[#EFECE6]"
    : "border-[#E5E1D8] bg-white text-[#1C1B18]";
  const subCard = isNight
    ? "border-[#2D323C] bg-[#13161B] text-[#DFDCD4]"
    : "border-[#EAE6DD] bg-[#FAF9F5] text-[#2B2924]";
  const inputStyle = isNight
    ? "border-[#303540] bg-[#12151A] text-[#EFECE6]"
    : "border-[#E3DFD6] bg-white text-[#1C1B18]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const handleSaveTimesAndPush = async () => {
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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      data-testid="settings-sheet"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`max-h-[90dvh] w-full max-w-[420px] space-y-4 overflow-x-clip overflow-y-auto rounded-2xl border p-4 shadow-xl ${isNight ? "border-[#303742] bg-[#181E29]" : "border-[#E8E4D8] bg-[#FFFEFA]"}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">设置</h3>
          <button type="button" onClick={onClose} aria-label="关闭" className="p-1 opacity-70">
            <X className="h-4 w-4" />
          </button>
        </div>

        <section className={`space-y-2 rounded-2xl border p-3.5 ${subCard}`} data-testid="native-features">
          <p className="text-xs font-medium">通知、小部件与数据</p>
          <p className={`text-[11px] ${mutedText}`}>晚安小记·国内版 1.6.3-cn</p>
          <div className="flex flex-wrap gap-2">
            {[
              ["通知与提醒", "openNotifications"], ["添加日程小部件", "addAgendaWidget"],
              ["校园连接：早八／考试／预约／学习通", "openCampusConnections"],
              ["小米睡眠自动同步", "openXiaomi"], ["云端同步与换机", "openCloud"],
            ].map(([label, method]) => <button type="button" key={method} className="rounded-xl border px-3 py-2 text-xs" onClick={() => {
              const native = (window as any).WananNative;
              if (typeof native?.[method] === "function") native[method]();
              else { setSavedError(true); setSavedMsg("系统功能尚未加载，请确认打开的是国内版 App 并重新打开。"); }
            }}>{label}</button>)}
          </div>
          <p className={`text-[11px] ${mutedText}`}>点击对应按钮连接；选择手环品牌只会调整偏好。</p>
        </section>

        {/* Navigation Scheme Comparison A vs B */}
        <section className={`space-y-2 rounded-2xl border p-3.5 ${subCard}`}>
          <p className="text-xs font-medium">页面切换方式（可随时切换对比体验）</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => onSaveSettings({ navScheme: "dots" })}
              data-testid="choose-nav-dots"
              className={`rounded-xl border px-3 py-2 text-left transition ${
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
              className={`rounded-xl border px-3 py-2 text-left transition ${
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
              className={`rounded-lg border px-2.5 py-1 ${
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
              className={`rounded-lg border px-2.5 py-1 ${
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
              onClose();
              onReplaySplash();
            }}
            data-testid="replay-splash-btn"
            className="text-xs underline underline-offset-2 opacity-80"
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
                  className={`rounded-xl border px-2.5 py-1.5 text-left ${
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
              className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40 ${
                isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>加入</span>
            </button>
          </div>
        </section>

        {/* Android APK Download & Classmate Share */}
        {!(window as any).WananNative && <section className={`rounded-2xl border p-3.5 ${subCard}`}>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAndroidInstall();
            }}
            data-testid="settings-open-android-install-btn"
            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition ${inputStyle}`}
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
                轻量包不到 1MB，也支持免安装 3 秒装到桌面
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
        </section>}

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
                className={`text-xs underline underline-offset-2 ${
                  isNight ? "text-[#9AD4AD]" : "text-[#2F5E40]"
                }`}
              >
                清空示例，开始真实记录
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className={`inline-flex items-center gap-1 text-xs underline underline-offset-2 ${mutedText}`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>恢复默认示例</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleSaveTimesAndPush}
              className={`rounded-xl px-4 py-1.5 text-xs font-medium text-white ${
                isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
              }`}
            >
              保存时间与推送
            </button>
          </div>
        </section>

        {savedMsg && (
          <p
            role={savedError ? "alert" : "status"}
            data-testid="settings-feedback-msg"
            className={`text-center text-xs font-medium break-words ${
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
      </div>
    </div>
  );
}
