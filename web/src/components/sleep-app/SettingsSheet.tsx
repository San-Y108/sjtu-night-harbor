"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Bell,
  BellRing,
  CalendarClock,
  Cloud,
  Download,
  ExternalLink,
  LayoutGrid,
  Plus,
  RefreshCw,
  RotateCcw,
  School,
  Smartphone,
  Watch,
} from "lucide-react";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import type {
  AppTheme,
  CampusBridgeStatus,
  CampusSourceId,
  CampusSourceStatus,
  LocalReminderStatus,
  NavScheme,
  ReasonPreset,
  SleepAppProfile,
  SleepAppState,
  WearableSource,
} from "@/lib/sleep-app/types";
import { TactileSheetFrame } from "./TactileSheetFrame";

interface SettingsSheetProps {
  open: boolean;
  focusSection?: "campus" | null;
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

const DEFAULT_CAMPUS_SOURCES: ReadonlyArray<{ id: CampusSourceId; label: string }> = [
  { id: "study_courses", label: "早八课表 学在交大" },
  { id: "study_exams", label: "我的考试 学在交大" },
  { id: "venue", label: "交大体育场馆预约" },
  { id: "chaoxing", label: "超星学习通作业" },
];

const DEFAULT_REMINDER_STATUS: LocalReminderStatus = {
  enabled: true,
  winddownEnabled: true,
  bedtimeEnabled: true,
  earlyClassEnabled: true,
  ddlAtDueEnabled: true,
  ddlBeforeEnabled: true,
  ddlBeforeMinutes: 30,
  examWeekEnabled: true,
  nightQuietGuard: true,
  notificationsGranted: false,
  exactAlarmGranted: false,
  nextSummary: "",
  scheduledCount: 0,
};

const nativeSyncListeners = new Set<() => void>();

function notifyNativeSyncListeners(): void {
  for (const listener of nativeSyncListeners) {
    listener();
  }
}

function subscribeNativeSyncEvents(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  nativeSyncListeners.add(onStoreChange);
  const handleVisibility = () => {
    if (document.visibilityState === "visible") {
      onStoreChange();
    }
  };
  window.addEventListener("focus", onStoreChange);
  window.addEventListener("wanan-records-changed", onStoreChange);
  window.addEventListener("wanan:native-state-updated", onStoreChange);
  window.addEventListener("wanan:campus-status", onStoreChange);
  document.addEventListener("visibilitychange", handleVisibility);
  return () => {
    nativeSyncListeners.delete(onStoreChange);
    window.removeEventListener("focus", onStoreChange);
    window.removeEventListener("wanan-records-changed", onStoreChange);
    window.removeEventListener("wanan:native-state-updated", onStoreChange);
    window.removeEventListener("wanan:campus-status", onStoreChange);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}

function getHasNativeCloud(): boolean {
  if (typeof window === "undefined") return false;
  return typeof window.WananNative?.openCloud === "function";
}

function getHasNativeReminders(): boolean {
  if (typeof window === "undefined") return false;
  return typeof window.WananNative?.getReminderStatus === "function";
}

function getHasNativeCampus(): boolean {
  if (typeof window === "undefined") return false;
  return typeof window.WananNative?.getCampusStatus === "function";
}

function getHasNativeWidget(): boolean {
  if (typeof window === "undefined") return false;
  return typeof window.WananNative?.addAgendaWidget === "function";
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

function getNativeReminderJson(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = window.WananNative?.getReminderStatus?.();
    return typeof raw === "string" ? raw : "";
  } catch {
    return "";
  }
}

function getNativeCampusJson(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = window.WananNative?.getCampusStatus?.();
    return typeof raw === "string" ? raw : "";
  } catch {
    return "";
  }
}

function parseReminderStatus(raw: string): LocalReminderStatus {
  if (!raw.trim()) return DEFAULT_REMINDER_STATUS;
  try {
    const parsed = JSON.parse(raw) as Partial<LocalReminderStatus>;
    if (!parsed || typeof parsed !== "object") return DEFAULT_REMINDER_STATUS;
    return {
      enabled: parsed.enabled ?? DEFAULT_REMINDER_STATUS.enabled,
      winddownEnabled: parsed.winddownEnabled ?? DEFAULT_REMINDER_STATUS.winddownEnabled,
      bedtimeEnabled: parsed.bedtimeEnabled ?? DEFAULT_REMINDER_STATUS.bedtimeEnabled,
      earlyClassEnabled: parsed.earlyClassEnabled ?? DEFAULT_REMINDER_STATUS.earlyClassEnabled,
      ddlAtDueEnabled: parsed.ddlAtDueEnabled ?? DEFAULT_REMINDER_STATUS.ddlAtDueEnabled,
      ddlBeforeEnabled: parsed.ddlBeforeEnabled ?? DEFAULT_REMINDER_STATUS.ddlBeforeEnabled,
      ddlBeforeMinutes:
        typeof parsed.ddlBeforeMinutes === "number" && Number.isFinite(parsed.ddlBeforeMinutes)
          ? parsed.ddlBeforeMinutes
          : DEFAULT_REMINDER_STATUS.ddlBeforeMinutes,
      examWeekEnabled: parsed.examWeekEnabled ?? DEFAULT_REMINDER_STATUS.examWeekEnabled,
      nightQuietGuard: parsed.nightQuietGuard ?? DEFAULT_REMINDER_STATUS.nightQuietGuard,
      notificationsGranted: Boolean(parsed.notificationsGranted),
      exactAlarmGranted: Boolean(parsed.exactAlarmGranted),
      nextSummary: typeof parsed.nextSummary === "string" ? parsed.nextSummary : "",
      scheduledCount:
        typeof parsed.scheduledCount === "number" && Number.isFinite(parsed.scheduledCount)
          ? Math.max(0, Math.floor(parsed.scheduledCount))
          : 0,
    };
  } catch {
    return DEFAULT_REMINDER_STATUS;
  }
}

function parseCampusStatus(raw: string): CampusBridgeStatus {
  const fallbackSources: CampusSourceStatus[] = DEFAULT_CAMPUS_SOURCES.map((s) => ({
    id: s.id,
    label: s.label,
    connected: false,
    statusText: "未连接",
    itemCount: 0,
    lastSyncAt: "",
    needsReviewCount: 0,
  }));

  if (!raw.trim()) {
    return {
      backgroundSyncEnabled: false,
      campusUpdatedAt: "",
      term: {},
      sources: fallbackSources,
    };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<CampusBridgeStatus>;
    const byId = new Map<string, CampusSourceStatus>();
    if (Array.isArray(parsed?.sources)) {
      for (const src of parsed.sources) {
        if (src && typeof src.id === "string") {
          byId.set(src.id, src);
        }
      }
    }
    const mergedSources: CampusSourceStatus[] = DEFAULT_CAMPUS_SOURCES.map((def) => {
      const hit = byId.get(def.id);
      if (!hit) {
        return {
          id: def.id,
          label: def.label,
          connected: false,
          statusText: "未连接",
          itemCount: 0,
          lastSyncAt: "",
          needsReviewCount: 0,
        };
      }
      return {
        id: def.id,
        label: def.label,
        connected: Boolean(hit.connected),
        statusText: typeof hit.statusText === "string" && hit.statusText.trim()
          ? hit.statusText.trim()
          : hit.connected
            ? "已连接"
            : "未连接",
        itemCount:
          typeof hit.itemCount === "number" && Number.isFinite(hit.itemCount)
            ? Math.max(0, Math.floor(hit.itemCount))
            : 0,
        lastSyncAt: typeof hit.lastSyncAt === "string" ? hit.lastSyncAt : "",
        needsReviewCount:
          typeof hit.needsReviewCount === "number" && Number.isFinite(hit.needsReviewCount)
            ? Math.max(0, Math.floor(hit.needsReviewCount))
            : 0,
      };
    });

    return {
      backgroundSyncEnabled: Boolean(parsed?.backgroundSyncEnabled),
      campusUpdatedAt:
        typeof parsed?.campusUpdatedAt === "string" ? parsed.campusUpdatedAt : "",
      term: parsed?.term && typeof parsed.term === "object" ? parsed.term : {},
      sources: mergedSources,
    };
  } catch {
    return {
      backgroundSyncEnabled: false,
      campusUpdatedAt: "",
      term: {},
      sources: fallbackSources,
    };
  }
}

export function SettingsSheet({
  open,
  focusSection,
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

  // Native Wave 9 panel local overrides & feedback
  const [reminderOverrideJson, setReminderOverrideJson] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setReminderOverrideJson(null);
    }
  }
  const [campusOverrideJson, setCampusOverrideJson] = useState<string | null>(null);
  const [reminderToast, setReminderToast] = useState<string | null>(null);
  const [campusToast, setCampusToast] = useState<string | null>(null);
  const [widgetToast, setWidgetToast] = useState<string | null>(null);
  const [termDateDraft, setTermDateDraft] = useState<string | null>(null);
  const campusPanelRef = useRef<HTMLElement | null>(null);

  const hasNativeCloud = useSyncExternalStore(
    subscribeNativeSyncEvents,
    getHasNativeCloud,
    () => false,
  );
  const hasNativeReminders = useSyncExternalStore(
    subscribeNativeSyncEvents,
    getHasNativeReminders,
    () => false,
  );
  const hasNativeCampus = useSyncExternalStore(
    subscribeNativeSyncEvents,
    getHasNativeCampus,
    () => false,
  );
  const hasNativeWidget = useSyncExternalStore(
    subscribeNativeSyncEvents,
    getHasNativeWidget,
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
  const nativeReminderJson = useSyncExternalStore(
    subscribeNativeSyncEvents,
    getNativeReminderJson,
    () => "",
  );
  const nativeCampusJson = useSyncExternalStore(
    subscribeNativeSyncEvents,
    getNativeCampusJson,
    () => "",
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const resetReminderOverride = () => {
      setReminderOverrideJson(null);
      notifyNativeSyncListeners();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        resetReminderOverride();
      }
    };
    const onCampusStatusEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<unknown>).detail;
      if (typeof detail === "string" && detail.trim()) {
        setCampusOverrideJson(detail);
      } else {
        setCampusOverrideJson(null);
      }
    };
    window.addEventListener("focus", resetReminderOverride);
    window.addEventListener("wanan:native-state-updated", resetReminderOverride);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("wanan:campus-status", onCampusStatusEvent);
    return () => {
      window.removeEventListener("focus", resetReminderOverride);
      window.removeEventListener("wanan:native-state-updated", resetReminderOverride);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("wanan:campus-status", onCampusStatusEvent);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    notifyNativeSyncListeners();
  }, [open]);

  useEffect(() => {
    if (!open || focusSection !== "campus") return;
    const timer = window.setTimeout(() => {
      campusPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [open, focusSection]);

  const reminderStatus = useMemo(
    () => parseReminderStatus(reminderOverrideJson ?? nativeReminderJson),
    [reminderOverrideJson, nativeReminderJson],
  );
  const campusStatus = useMemo(
    () => parseCampusStatus(campusOverrideJson ?? nativeCampusJson),
    [campusOverrideJson, nativeCampusJson],
  );

  if (!open) return null;

  const isNight = profile.theme === "night";
  const subCard = isNight
    ? "border-[#2D323C] bg-[#13161B] text-[#DFDCD4]"
    : "border-[#EAE6DD] bg-[#FAF9F5] text-[#2B2924]";
  const inputStyle = isNight
    ? "border-[#303540] bg-[#12151A] text-[#EFECE6]"
    : "border-[#E3DFD6] bg-white text-[#1C1B18]";
  const activeToggleStyle = isNight
    ? "border-[#5D8A6B] bg-[#1A3528] text-[#C4F0D2]"
    : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] font-medium";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const effectiveTermStartDate =
    termDateDraft !== null ? termDateDraft : campusStatus.term?.termStartDate || "";

  const handleUpdateReminderOptions = (patch: Partial<LocalReminderStatus>) => {
    triggerTactileFeedback("light");
    const subToggleKeys = [
      "winddownEnabled",
      "bedtimeEnabled",
      "earlyClassEnabled",
      "ddlAtDueEnabled",
      "ddlBeforeEnabled",
      "examWeekEnabled",
    ] as const;
    const turningOnSubToggle = subToggleKeys.some((key) => patch[key] === true);
    const nextEnabled =
      patch.enabled !== undefined
        ? patch.enabled
        : !reminderStatus.enabled && turningOnSubToggle
          ? true
          : reminderStatus.enabled;
    const nextPayload = {
      winddownEnabled: reminderStatus.winddownEnabled,
      bedtimeEnabled: reminderStatus.bedtimeEnabled,
      earlyClassEnabled: reminderStatus.earlyClassEnabled,
      ddlAtDueEnabled: reminderStatus.ddlAtDueEnabled,
      ddlBeforeEnabled: reminderStatus.ddlBeforeEnabled,
      ddlBeforeMinutes: reminderStatus.ddlBeforeMinutes,
      examWeekEnabled: reminderStatus.examWeekEnabled,
      nightQuietGuard: reminderStatus.nightQuietGuard,
      ...patch,
      enabled: nextEnabled,
    };
    try {
      const updatedJson = window.WananNative?.saveReminderOptions?.(JSON.stringify(nextPayload));
      if (typeof updatedJson === "string" && updatedJson.trim()) {
        setReminderOverrideJson(updatedJson);
      } else {
        setReminderOverrideJson(JSON.stringify({ ...reminderStatus, ...nextPayload }));
      }
      notifyNativeSyncListeners();
      setReminderToast(nextEnabled ? "已更新本机提醒计划" : "已暂停本机定时通知");
    } catch {
      setReminderToast("更新本机提醒失败，请稍后重试");
    }
  };

  const handleTestLocalNotification = (delaySeconds: number) => {
    triggerTactileFeedback("medium");
    try {
      const raw = window.WananNative?.testLocalNotification?.(delaySeconds);
      if (typeof raw === "string" && raw.trim()) {
        const parsed = JSON.parse(raw) as { ok?: boolean; message?: string };
        setReminderToast(
          parsed.message ||
            (delaySeconds > 0
              ? `已安排 ${delaySeconds} 秒后的锁屏测试通知`
              : "已发送测试通知，请查看通知栏"),
        );
      } else {
        setReminderToast(
          delaySeconds > 0
            ? `已安排 ${delaySeconds} 秒后的测试通知`
            : "已发送测试通知",
        );
      }
    } catch {
      setReminderToast("发送测试通知未成功，请先检查系统通知权限");
    }
  };

  const handleOpenNotificationSettings = () => {
    triggerTactileFeedback("light");
    setReminderOverrideJson(null);
    try {
      window.WananNative?.openAppNotificationSettings?.();
    } catch {
      setReminderToast("未能直接打开系统通知设置，请在手机系统设置中开启");
    }
  };

  const handleOpenCampusSource = (sourceId: CampusSourceId) => {
    triggerTactileFeedback("light");
    try {
      window.WananNative?.openCampusSource?.(sourceId);
      setCampusToast("正在打开校园只读登录页，读取后请到待办页核对确认");
    } catch {
      setCampusToast("未能打开校园登录页，请稍后再试");
    }
  };

  const handleStopCampusSource = (sourceId: CampusSourceId) => {
    triggerTactileFeedback("soft");
    try {
      const updated = window.WananNative?.stopCampusSource?.(sourceId);
      if (typeof updated === "string" && updated.trim()) {
        setCampusOverrideJson(updated);
      }
      setCampusToast("已停止该校园数据源并清理自动同步");
    } catch {
      setCampusToast("停止连接失败，请重试");
    }
  };

  const handleSyncCampus = () => {
    triggerTactileFeedback("medium");
    try {
      window.WananNative?.syncCampus?.();
      setCampusToast("正在检查已连接校园来源的最新变动...");
    } catch {
      setCampusToast("检查更新失败，请检查网络连接");
    }
  };

  const handleToggleCampusBgSync = () => {
    triggerTactileFeedback("light");
    const nextEnabled = !campusStatus.backgroundSyncEnabled;
    try {
      const updated = window.WananNative?.setCampusBackgroundSync?.(nextEnabled);
      if (typeof updated === "string" && updated.trim()) {
        setCampusOverrideJson(updated);
      }
      setCampusToast(nextEnabled ? "已开启后台每小时静默检查" : "已关闭后台自动检查");
    } catch {
      setCampusToast("切换后台检查失败，请稍后重试");
    }
  };

  const handleSaveTermConfig = () => {
    triggerTactileFeedback("light");
    try {
      const payload = {
        ...campusStatus.term,
        termStartDate: effectiveTermStartDate.trim(),
      };
      const updated = window.WananNative?.saveCampusTermConfig?.(JSON.stringify(payload));
      if (typeof updated === "string" && updated.trim()) {
        setCampusOverrideJson(updated);
      }
      setTermDateDraft(null);
      setCampusToast("已保存学期首周周一日期，早八周次已重新计算");
    } catch {
      setCampusToast("保存学期配置失败，请重试");
    }
  };

  const handleAddAgendaWidget = () => {
    triggerTactileFeedback("medium");
    try {
      const raw = window.WananNative?.addAgendaWidget?.();
      if (typeof raw === "string" && raw.trim()) {
        const parsed = JSON.parse(raw) as { ok?: boolean; supported?: boolean; message?: string };
        setWidgetToast(
          parsed.message ||
            (parsed.ok
              ? "已请求添加 4x2 日程小部件，请按系统提示确认"
              : "当前桌面暂不支持一键添加，请长按手机桌面空白处手动添加「晚安小记」小部件"),
        );
      } else {
        setWidgetToast("已唤起系统桌面小部件添加请求");
      }
    } catch {
      setWidgetToast("请长按手机桌面空白处，在「小部件」中手动添加晚安小记");
    }
  };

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
          偏好、校园连接与本机提醒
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
              profile.navScheme === "dots" ? activeToggleStyle : inputStyle
            }`}
          >
            方案 A：底部三圆点 + 左滑右滑
          </button>
          <button
            type="button"
            onClick={() => onSaveSettings({ navScheme: "sidebar" })}
            data-testid="choose-nav-sidebar"
            className={`sleep-press rounded-xl border px-3 py-2 text-left ${
              profile.navScheme === "sidebar" ? activeToggleStyle : inputStyle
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
                  profile.wearableBrand === b.id ? activeToggleStyle : inputStyle
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Wave 9 Native Panel 1: Local Scheduled Reminders & Night Quiet Guard */}
      {hasNativeReminders && (
        <section
          data-testid="native-reminder-panel"
          className={`space-y-3 rounded-2xl border p-3.5 ${subCard}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold">
                <Bell className={`h-3.5 w-3.5 shrink-0 ${isNight ? "text-[#7EA98C]" : "text-[#2F5E40]"}`} />
                <span>本机定时通知与晚间免打扰</span>
              </p>
              <p className={`mt-0.5 text-[11px] leading-relaxed ${mutedText}`}>
                {reminderStatus.nextSummary ||
                  `已排程 ${reminderStatus.scheduledCount} 条本机离线提醒，无网络也会准点响起`}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${
                reminderStatus.notificationsGranted
                  ? isNight
                    ? "bg-[#1A3528] text-[#9AD4AD]"
                    : "bg-[#E8F4EB] text-[#2F5E40]"
                  : isNight
                    ? "bg-[#2C251B] text-[#F5DFAF]"
                    : "bg-[#FDF6E7] text-[#6E4D12]"
              }`}
            >
              {reminderStatus.notificationsGranted ? "通知已允许" : "需允许通知"}
            </span>
          </div>

          <button
            type="button"
            data-testid="native-reminder-master-toggle"
            aria-pressed={reminderStatus.enabled}
            onClick={() => handleUpdateReminderOptions({ enabled: !reminderStatus.enabled })}
            className={`sleep-press flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium ${
              reminderStatus.enabled ? activeToggleStyle : inputStyle
            }`}
          >
            <span className="min-w-0 leading-snug">开启本机定时通知</span>
            <span className="shrink-0 text-[11px]">
              {reminderStatus.enabled ? "已开启" : "已关闭"}
            </span>
          </button>

          <div
            className={`grid grid-cols-2 gap-1.5 text-xs transition-opacity ${
              reminderStatus.enabled ? "" : "opacity-75"
            }`}
          >
            {(
              [
                { key: "winddownEnabled", label: "睡前收尾提醒" },
                { key: "bedtimeEnabled", label: "目标入睡提醒" },
                { key: "earlyClassEnabled", label: "早课前夜提醒" },
                { key: "ddlAtDueEnabled", label: "待办到期提醒" },
                { key: "ddlBeforeEnabled", label: "待办提前提醒" },
                { key: "examWeekEnabled", label: "考试提前一周提醒" },
              ] as const
            ).map((opt) => {
              const active = reminderStatus[opt.key];
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleUpdateReminderOptions({ [opt.key]: !active })}
                  className={`sleep-press flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left text-[11px] ${
                    active ? activeToggleStyle : inputStyle
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  <span className="shrink-0 opacity-85">{active ? "开" : "关"}</span>
                </button>
              );
            })}
          </div>

          {reminderStatus.ddlBeforeEnabled && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className={mutedText}>提前提醒时长：</span>
              {[15, 30, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleUpdateReminderOptions({ ddlBeforeMinutes: mins })}
                  className={`sleep-press rounded-full border px-2.5 py-0.5 ${
                    reminderStatus.ddlBeforeMinutes === mins ? activeToggleStyle : inputStyle
                  }`}
                >
                  {mins} 分钟
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            aria-pressed={reminderStatus.nightQuietGuard}
            onClick={() =>
              handleUpdateReminderOptions({
                nightQuietGuard: !reminderStatus.nightQuietGuard,
              })
            }
            className={`sleep-press flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs ${
              reminderStatus.nightQuietGuard ? activeToggleStyle : inputStyle
            }`}
          >
            <span className="min-w-0 leading-snug">夜间 22:30-07:30 免惊扰前移至 20:00</span>
            <span className="shrink-0 text-[11px]">
              {reminderStatus.nightQuietGuard ? "已开启" : "已关闭"}
            </span>
          </button>

          <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
            <button
              type="button"
              data-testid="native-test-notif-now-btn"
              onClick={() => handleTestLocalNotification(0)}
              className={`sleep-press inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-medium ${inputStyle}`}
            >
              <BellRing className="h-3.5 w-3.5 shrink-0" />
              <span>立即发一条测试通知</span>
            </button>
            <button
              type="button"
              data-testid="native-test-notif-30s-btn"
              onClick={() => handleTestLocalNotification(30)}
              className={`sleep-press inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-medium ${inputStyle}`}
            >
              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
              <span>30 秒锁屏通知测试</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="native-open-notif-settings-btn"
            onClick={handleOpenNotificationSettings}
            className={`sleep-press-subtle inline-flex items-center gap-1 text-[11px] underline underline-offset-2 ${mutedText}`}
          >
            <span>打开系统通知设置</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </button>

          {reminderToast && (
            <p role="status" className={`text-[11px] ${isNight ? "text-[#9AD4AD]" : "text-[#2F5E40]"}`}>
              {reminderToast}
            </p>
          )}
        </section>
      )}

      {/* Wave 9 Native Panel 2: SJTU Campus Read-Only Connections */}
      {hasNativeCampus && (
        <section
          ref={campusPanelRef}
          data-testid="native-campus-panel"
          className={`space-y-3 rounded-2xl border p-3.5 ${subCard}`}
        >
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <School className={`h-3.5 w-3.5 shrink-0 ${isNight ? "text-[#7EA98C]" : "text-[#2F5E40]"}`} />
              <span>交大校园连接（只读导入，需核对后生效）</span>
            </p>
            <p className={`text-[11px] leading-relaxed ${mutedText}`}>
              仅在你本人登录后于本机只读抓取，绝不上传账号密码；未核对的条目不会触发夜间提醒。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              data-testid="native-campus-sync-btn"
              onClick={handleSyncCampus}
              className={`sleep-press inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-medium text-white ${
                isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
              }`}
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              <span>检查已连接更新</span>
            </button>

            <button
              type="button"
              aria-pressed={campusStatus.backgroundSyncEnabled}
              data-testid="native-campus-bgsync-btn"
              onClick={handleToggleCampusBgSync}
              className={`sleep-press rounded-xl border px-3 py-1.5 text-[11px] ${
                campusStatus.backgroundSyncEnabled ? activeToggleStyle : inputStyle
              }`}
            >
              后台每小时自动检查：{campusStatus.backgroundSyncEnabled ? "开" : "关"}
            </button>
          </div>

          <div className="space-y-2">
            {campusStatus.sources.map((src) => (
              <div
                key={src.id}
                data-testid={`campus-source-card-${src.id}`}
                className={`space-y-2 rounded-xl border p-2.5 text-xs ${inputStyle}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{src.label}</p>
                    <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                      {src.statusText}
                      {src.itemCount > 0 ? ` / ${src.itemCount} 条` : ""}
                      {src.needsReviewCount > 0 ? ` / ${src.needsReviewCount} 待核对` : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      src.connected
                        ? isNight
                          ? "bg-[#1A3528] text-[#9AD4AD]"
                          : "bg-[#E8F4EB] text-[#2F5E40]"
                        : isNight
                          ? "bg-[#242830] text-[#9D9890]"
                          : "bg-[#F3EFE6] text-[#6E6A63]"
                    }`}
                  >
                    {src.connected ? "已连接" : "未连接"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    data-testid={`campus-open-${src.id}`}
                    onClick={() => handleOpenCampusSource(src.id)}
                    className={`sleep-press rounded-lg border px-2.5 py-1 font-medium ${
                      isNight
                        ? "border-[#3C6E4D] bg-[#1A3528] text-[#C4F0D2]"
                        : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A]"
                    }`}
                  >
                    打开登录页读取
                  </button>
                  {src.connected && (
                    <button
                      type="button"
                      data-testid={`campus-stop-${src.id}`}
                      onClick={() => handleStopCampusSource(src.id)}
                      className={`sleep-press rounded-lg border px-2.5 py-1 ${mutedText} ${inputStyle}`}
                    >
                      停止
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className={`space-y-1.5 rounded-xl border p-2.5 text-xs ${inputStyle}`}>
            <span className={`block text-[11px] ${mutedText}`}>
              教学第 1 周周一日期（用于准确判断早八单双周与具体日期）
            </span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="教学第 1 周周一日期"
                value={effectiveTermStartDate}
                onChange={(e) => setTermDateDraft(e.target.value)}
                className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs ${inputStyle}`}
              />
              <button
                type="button"
                data-testid="native-campus-save-term-btn"
                onClick={handleSaveTermConfig}
                className={`sleep-press shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-white ${
                  isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
                }`}
              >
                保存首周
              </button>
            </div>
          </div>

          {campusToast && (
            <p role="status" className={`text-[11px] ${isNight ? "text-[#9AD4AD]" : "text-[#2F5E40]"}`}>
              {campusToast}
            </p>
          )}
        </section>
      )}

      {/* Wave 9 Native Panel 3: Desktop 4x2 Agenda Widget */}
      {hasNativeWidget && (
        <section
          data-testid="native-widget-panel"
          className={`space-y-2 rounded-2xl border p-3.5 ${subCard}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold">
                <LayoutGrid className={`h-3.5 w-3.5 shrink-0 ${isNight ? "text-[#7EA98C]" : "text-[#2F5E40]"}`} />
                <span>桌面 4x2 日程小部件</span>
              </p>
              <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                在手机桌面一眼看到今晚收尾计划、明早早课与已核对的近期待办
              </p>
            </div>
            <button
              type="button"
              data-testid="native-add-widget-btn"
              onClick={handleAddAgendaWidget}
              className={`sleep-press shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium text-white ${
                isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
              }`}
            >
              添加到桌面
            </button>
          </div>
          {widgetToast && (
            <p role="status" className={`text-[11px] ${isNight ? "text-[#9AD4AD]" : "text-[#2F5E40]"}`}>
              {widgetToast}
            </p>
          )}
        </section>
      )}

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
              免翻墙离线可用，支持标准版与国内版包名覆盖升级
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
