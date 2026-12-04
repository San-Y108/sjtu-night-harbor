"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Anchor,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  HeartPulse,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Upload,
  VolumeX,
} from "lucide-react";
import type {
  BedtimeStepKey,
  CaffeineLogEntry,
  DeadlineItem,
  DelaStatusResponse,
  InsightsAnalytics,
  Locale,
  NormalizedSleepSession,
  PilotMetricsSummary,
  PilotPhase,
  SelfExperiment,
  TimeBlockRecommendation,
  UserProfile,
} from "@/lib/types";
import { BedtimeFlowSelector } from "./ToolkitSheet";
import {
  WEEKDAY_LABELS_EN,
  WEEKDAY_LABELS_ZH,
  formatDueRelative,
  formatMorning8amDays,
  formatShanghaiHHmm,
  getDelaStatusBadgeClass,
  getStoredCanvasTokenSnapshot,
  getTomorrowSlots,
  setStoredCanvasToken,
  subscribeCanvasToken,
  t,
  translateDelaStatusLabel,
} from "./types-ui";

interface ConnectViewProps {
  profile: UserProfile;
  deadlines: DeadlineItem[];
  latestSession: NormalizedSleepSession | null;
  summary: PilotMetricsSummary;
  delaStatus: DelaStatusResponse;
  isCloudDeploy: boolean;
  serverNowMs: number;
  locale: Locale;
  showPilotControls: boolean;
  onEnablePilotControls: () => void;
  onOpenPilotBattery?: () => void;
  onOpenChronotypeQuiz?: () => void;
  onOpenWelcomeGuide?: () => void;
  onOpenShareApp?: () => void;
  onProfileUpdated: (profile: UserProfile) => void;
  onToggleDormQuietMode?: (next: boolean) => Promise<void>;
  onDeadlinesReplaced: (deadlines: DeadlineItem[]) => void;
  onCanvasSynced?: (payload: {
    deadlines: DeadlineItem[];
    profile?: UserProfile;
    insights?: InsightsAnalytics;
    plannerBlocks?: TimeBlockRecommendation[];
  }) => void;
  onBackupRestored?: (payload: {
    profile: UserProfile;
    deadlines: DeadlineItem[];
    summary: PilotMetricsSummary;
    insights: InsightsAnalytics;
    experiments?: SelfExperiment[];
    caffeineLogs?: CaffeineLogEntry[];
    plannerBlocks?: TimeBlockRecommendation[];
  }) => void;
  onDeadlineUpdated: (deadline: DeadlineItem) => void;
  onDeadlineCreated: (deadline: DeadlineItem) => void;
  onDelaSynced: (
    nextStatus: DelaStatusResponse,
    nextProfile: UserProfile,
    nextDeadlines: DeadlineItem[],
  ) => void;
}

const subscribeNoop = () => () => {};
const getOriginSnapshot = () =>
  typeof window !== "undefined" ? window.location.origin : "";

export function ConnectView({
  profile,
  deadlines,
  latestSession,
  summary,
  delaStatus,
  isCloudDeploy,
  serverNowMs,
  locale,
  showPilotControls,
  onEnablePilotControls,
  onOpenPilotBattery,
  onOpenChronotypeQuiz,
  onOpenWelcomeGuide,
  onOpenShareApp,
  onProfileUpdated,
  onToggleDormQuietMode,
  onDeadlinesReplaced,
  onCanvasSynced,
  onBackupRestored,
  onDeadlineUpdated,
  onDeadlineCreated,
  onDelaSynced,
}: ConnectViewProps) {
  const origin = useSyncExternalStore(subscribeNoop, getOriginSnapshot, () => "");
  const storedCanvasToken = useSyncExternalStore(
    subscribeCanvasToken,
    getStoredCanvasTokenSnapshot,
    () => "",
  );

  const [targetBedtime, setTargetBedtime] = useState(profile.targetBedtime);
  const [wakeTimeTarget, setWakeTimeTarget] = useState(profile.wakeTimeTarget);
  const [meTimeMinutes, setMeTimeMinutes] = useState(profile.meTimeMinutes || 15);
  const [morning8amDays, setMorning8amDays] = useState<number[]>(profile.morning8amDays);
  const [savingProfile, setSavingProfile] = useState(false);

  const [tokenDraft, setTokenDraft] = useState<string | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [syncingCanvasApi, setSyncingCanvasApi] = useState(false);
  const [testingCanvasApi, setTestingCanvasApi] = useState(false);
  const [dryRunNote, setDryRunNote] = useState<string | null>(null);
  const [highlightIcsFallback, setHighlightIcsFallback] = useState(false);
  const [icsUrl, setIcsUrl] = useState(profile.canvasIcsUrl || "");
  const [syncingDela, setSyncingDela] = useState(false);
  const [syncingIcs, setSyncingIcs] = useState(false);
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [savingFlowSteps, setSavingFlowSteps] = useState(false);

  const canvasToken = tokenDraft ?? storedCanvasToken;

  const handleCanvasTokenChange = (val: string) => {
    setTokenDraft(val);
    setStoredCanvasToken(val);
  };

  const handleClearLocalToken = () => {
    setTokenDraft("");
    setShowToken(false);
    setStoredCanvasToken("");
    setStatusMsg(t(locale, "已清除本机 Canvas 令牌", "Cleared local Canvas token"));
  };

  const handleSaveFlowSteps = async (steps: BedtimeStepKey[]) => {
    setSavingFlowSteps(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bedtimeFlowSteps: steps }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t(locale, "保存睡前流程失败", "Failed to save flow"));
      }
      if (data.profile) onProfileUpdated(data.profile);
      setStatusMsg(
        t(
          locale,
          "已保存你的睡前 3 步流程，并同步至极简模式与睡前日历",
          "Saved your bedtime flow & synced to Zen Mode and calendar",
        ),
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t(locale, "保存失败", "Save failed"));
    } finally {
      setSavingFlowSteps(false);
    }
  };
  const [newTitle, setNewTitle] = useState("");
  const [newCourse, setNewCourse] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showShortcutParams, setShowShortcutParams] = useState(false);
  const [copiedKey, setCopiedKey] = useState<"webhook" | "token" | null>(null);

  const webhookUrl = `${origin}/api/health/apple-shortcut?uid=${encodeURIComponent(profile.id)}`;
  const showDelaCard = !isCloudDeploy || delaStatus.available;
  const weekdayLabels = locale === "en" ? WEEKDAY_LABELS_EN : WEEKDAY_LABELS_ZH;
  const defaultSlot = getTomorrowSlots(locale)[0].value;

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetBedtime,
          wakeTimeTarget,
          meTimeMinutes,
          morning8amDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t(locale, "保存失败", "Save failed"));
      onProfileUpdated(data.profile);
      setStatusMsg(t(locale, "作息与早八课表设置已保存", "Schedule preferences saved"));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t(locale, "保存失败", "Save failed"));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSyncDela = async () => {
    setSyncingDela(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/dela/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "local" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t(locale, "本机 Dela 同步失败", "Dela sync failed"));
      const nextStatus: DelaStatusResponse = {
        available: true,
        sourceMode: "local_db",
        lastSyncedAt: data.syncedAt ?? new Date().toISOString(),
        semester: data.semester ?? delaStatus.semester,
        counts: data.counts,
        morning8amDays: data.morning8amDays ?? [],
        tomorrowClassAdvice: data.tomorrowClassAdvice ?? null,
        lessons: data.lessons ?? [],
      };
      onDelaSynced(nextStatus, data.profile ?? profile, data.deadlines ?? deadlines);
      if (data.profile?.morning8amDays) setMorning8amDays(data.profile.morning8amDays);
      setStatusMsg(
        t(
          locale,
          `已同步 ${data.counts?.openCanvasDdls ?? 0} 项未完成作业与 ${data.counts?.lessons ?? 0} 节课程`,
          `Synced ${data.counts?.openCanvasDdls ?? 0} open assignments & ${data.counts?.lessons ?? 0} lessons`,
        ),
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t(locale, "Dela 同步失败", "Dela sync failed"));
    } finally {
      setSyncingDela(false);
    }
  };

  const runCanvasApiSync = async (dryRun: boolean) => {
    const trimmed = canvasToken.trim();
    if (!trimmed) {
      setErrorMsg(
        t(
          locale,
          "请先粘贴 SJTU Canvas 访问令牌（仅保存在本机浏览器）",
          "Please paste your SJTU Canvas Access Token first (stored in browser only)",
        ),
      );
      return;
    }
    if (dryRun) {
      setTestingCanvasApi(true);
    } else {
      setSyncingCanvasApi(true);
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setDryRunNote(null);
    setHighlightIcsFallback(false);
    setStoredCanvasToken(trimmed);
    try {
      const res = await fetch("/api/canvas/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-canvas-token": trimmed,
        },
        body: JSON.stringify(
          dryRun ? { mode: "canvas_api", dryRun: true } : { mode: "canvas_api" },
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 502 || data.fallbackSuggested === "ics") {
          setHighlightIcsFallback(true);
        }
        throw new Error(
          data.error ||
            t(
              locale,
              dryRun ? "Canvas 连通性测试失败" : "Canvas API 同步失败",
              dryRun ? "Canvas token check failed" : "Canvas API sync failed",
            ),
        );
      }

      if (dryRun) {
        const previewMsg = t(
          locale,
          `连通成功：发现 ${data.coursesCount ?? 0} 门在修课程、${data.openCount ?? 0} 项待办作业，点击左侧「同步」即可正式导入`,
          `Token valid: found ${data.coursesCount ?? 0} active courses and ${data.openCount ?? 0} open tasks—tap Sync to import`,
        );
        setDryRunNote(previewMsg);
        setStatusMsg(previewMsg);
        return;
      }

      if (onCanvasSynced) {
        onCanvasSynced({
          deadlines: data.deadlines || [],
          profile: data.profile,
          insights: data.insights,
          plannerBlocks: data.plannerBlocks,
        });
      } else {
        onDeadlinesReplaced(data.deadlines || []);
      }
      if (data.profile?.morning8amDays) {
        setMorning8amDays(data.profile.morning8amDays);
      }
      const skipNote =
        data.skippedArchivedCourses > 0
          ? t(
              locale,
              `（已温和跳过 ${data.skippedArchivedCourses} 门归档/未开放课程）`,
              ` (skipped ${data.skippedArchivedCourses} archived course(s))`,
            )
          : "";
      setStatusMsg(
        t(
          locale,
          `已从 Canvas 同步 ${data.coursesCount ?? 0} 门课程、${data.openCount ?? 0} 项待办与 ${data.lessonsCount ?? 0} 条日程${skipNote}`,
          `Synced ${data.coursesCount ?? 0} courses, ${data.openCount ?? 0} open tasks & ${data.lessonsCount ?? 0} events${skipNote}`,
        ),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t(locale, "Canvas API 同步失败", "Canvas API sync failed"),
      );
    } finally {
      if (dryRun) {
        setTestingCanvasApi(false);
      } else {
        setSyncingCanvasApi(false);
      }
    }
  };

  const handleSyncCanvas = async (useDemo: boolean) => {
    setSyncingIcs(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/canvas/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(useDemo ? { useDemo: true } : { icsUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t(locale, "同步失败", "Sync failed"));
      if (onCanvasSynced) {
        onCanvasSynced({
          deadlines: data.deadlines || [],
          profile: data.profile,
          insights: data.insights,
          plannerBlocks: data.plannerBlocks,
        });
      } else {
        onDeadlinesReplaced(data.deadlines || []);
      }
      setHighlightIcsFallback(false);
      setStatusMsg(
        useDemo
          ? t(locale, `已加载 ${data.count} 条示例作业`, `Loaded ${data.count} sample tasks`)
          : t(locale, `已同步 ${data.count} 条日历作业`, `Synced ${data.count} calendar tasks`),
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t(locale, "同步失败", "Sync failed"));
    } finally {
      setSyncingIcs(false);
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const res = await fetch("/api/canvas/deadlines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          courseCode: newCourse.trim() || undefined,
          dueAt: new Date(serverNowMs + 24 * 3600 * 1000).toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t(locale, "添加失败", "Add failed"));
      onDeadlineCreated(data.deadline);
      setNewTitle("");
      setNewCourse("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t(locale, "添加失败", "Add failed"));
    }
  };

  const handlePatchDeadline = async (
    item: DeadlineItem,
    status: "active" | "parked" | "done",
  ) => {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/canvas/deadlines/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          status === "parked"
            ? {
                status: "parked",
                concreteNextStep:
                  item.concreteNextStep ||
                  t(
                    locale,
                    `明早打开「${item.title}」先写第一步`,
                    `Open "${item.title}" tomorrow morning and draft the first step`,
                  ),
                parkedSlot: item.parkedSlot || defaultSlot,
                seal: true,
              }
            : { status },
        ),
      });
      const data = await res.json();
      if (res.ok && data.deadline) onDeadlineUpdated(data.deadline);
    } finally {
      setBusyId(null);
    }
  };

  const handlePhaseChange = async (phase: PilotPhase) => {
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pilotPhase: phase }),
    });
    const data = await res.json();
    if (res.ok && data.profile) onProfileUpdated(data.profile);
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setRestoringBackup(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as unknown;
      const res = await fetch("/api/import/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: restoreMode, backup: parsed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t(locale, "备份格式无效", "Invalid backup file"));
      }
      if (onBackupRestored && data.profile && data.summary && data.insights) {
        onBackupRestored({
          profile: data.profile,
          deadlines: data.deadlines ?? [],
          summary: data.summary,
          insights: data.insights,
          experiments: data.experiments,
          caffeineLogs: data.caffeineLogs,
          plannerBlocks: data.plannerBlocks,
        });
      }
      if (data.profile) {
        setTargetBedtime(data.profile.targetBedtime);
        setWakeTimeTarget(data.profile.wakeTimeTarget);
        setMeTimeMinutes(data.profile.meTimeMinutes || 15);
        setMorning8amDays(data.profile.morning8amDays || []);
      }
      const c = data.counts ?? {};
      setStatusMsg(
        t(
          locale,
          `已按「${restoreMode === "merge" ? "增量合并" : "完整覆盖"}」恢复：${c.morningCheckins ?? 0} 条晨间记录、${c.deadlines ?? 0} 项作业、${c.caffeineLogs ?? 0} 条咖啡因记录`,
          `Restored (${restoreMode}): ${c.morningCheckins ?? 0} check-ins, ${c.deadlines ?? 0} tasks, ${c.caffeineLogs ?? 0} caffeine logs`,
        ),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t(locale, "备份恢复失败", "Backup restore failed"),
      );
    } finally {
      setRestoringBackup(false);
    }
  };

  const copyText = async (text: string, key: "webhook" | "token") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0">
      {/* Left 6 Cols: Dela Sync + Schedule + iPhone Health */}
      <div className="space-y-5 lg:col-span-6">
        {statusMsg && (
          <p className="rounded-2xl bg-[var(--accent-sage-soft)] px-4 py-2.5 text-xs text-[var(--accent-sage)]">
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <p className="rounded-2xl bg-[var(--accent-dusk-soft)] px-4 py-2.5 text-xs text-[var(--accent-dusk)]">
            {errorMsg}
          </p>
        )}

        {(onOpenWelcomeGuide || onOpenShareApp) && (
          <section
            style={{ boxShadow: "var(--card-shadow)" }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Compass className="h-4 w-4 text-[var(--accent-amber)]" />
                <span>{t(locale, "新手指南与分享直达", "Quick Guide & Share")}</span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t(
                  locale,
                  "三步了解 Canvas 同步、下午小睡，或复制链接发给同学体验",
                  "Quick tour of Canvas sync & naps, or share mobile showcase links",
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenWelcomeGuide && (
                <button
                  type="button"
                  onClick={onOpenWelcomeGuide}
                  className="min-h-[36px] shrink-0 rounded-full bg-[var(--accent-amber-soft)] px-3.5 text-xs font-medium text-[var(--accent-amber)] transition-opacity hover:opacity-85"
                >
                  {t(locale, "新手 30 秒指南", "30s Quick Guide")}
                </button>
              )}
              {onOpenShareApp && (
                <button
                  type="button"
                  onClick={onOpenShareApp}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  <Share2 className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                  <span>{t(locale, "分享给同学", "Share Demo")}</span>
                </button>
              )}
            </div>
          </section>
        )}

        {showDelaCard && (
          <section
            style={{ boxShadow: "var(--card-shadow)" }}
            className="space-y-3 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Database className="h-4 w-4 text-[var(--accent-amber)]" />
                <span>
                  {t(locale, "本机 Dela 作业与早八课表", "Local Dela Assignments & Timetable")}
                </span>
              </h2>
              <span className="rounded-full bg-[var(--accent-sage-soft)] px-2.5 py-0.5 text-[11px] text-[var(--accent-sage)]">
                {delaStatus.available
                  ? t(locale, "已就绪", "Ready")
                  : t(locale, "等待同步", "Waiting")}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {t(
                locale,
                "仅只读同步课程、作业状态与早八时间，绝不读取邮件或聊天记录。",
                "Read-only sync of courses, task status, and 8 AM classes—never reads mail or chats.",
              )}
            </p>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-2xl bg-[var(--bg-subtle)] py-2">
                <div className="text-[10px] text-[var(--text-secondary)]">
                  {t(locale, "未完成", "Open")}
                </div>
                <div className="mt-0.5 font-semibold tabular-nums text-[var(--accent-amber)]">
                  {delaStatus.counts.openCanvasDdls}
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--bg-subtle)] py-2">
                <div className="text-[10px] text-[var(--text-secondary)]">
                  {t(locale, "课程节次", "Classes")}
                </div>
                <div className="mt-0.5 font-semibold tabular-nums text-[var(--text-primary)]">
                  {delaStatus.counts.lessons}
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--bg-subtle)] py-2">
                <div className="text-[10px] text-[var(--text-secondary)]">
                  {t(locale, "识别早八", "8 AM Days")}
                </div>
                <div className="mt-0.5 truncate px-1 font-medium text-[var(--accent-sage)]">
                  {formatMorning8amDays(delaStatus.morning8amDays, locale)}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={syncingDela}
              onClick={handleSyncDela}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-amber)] text-xs font-semibold text-[var(--accent-amber-ink)] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingDela ? "animate-spin" : ""}`} />
              <span>
                {syncingDela
                  ? t(locale, "同步中...", "Syncing...")
                  : t(locale, "从 Dela 同步真实 DDL 与课表", "Sync Assignments & Classes from Dela")}
              </span>
            </button>
          </section>
        )}

        {/* Schedule & Me-Time Preferences */}
        <section
          style={{ boxShadow: "var(--card-shadow)" }}
          className="space-y-3.5 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <SlidersHorizontal className="h-4 w-4 text-[var(--accent-lavender)]" />
              <span>{t(locale, "作息锚点与早八日子", "Sleep Anchors & 8 AM Days")}</span>
            </h2>
            {onOpenChronotypeQuiz && (
              <button
                type="button"
                onClick={onOpenChronotypeQuiz}
                className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full bg-[var(--accent-amber-soft)] px-3 text-[11px] font-medium text-[var(--accent-amber)] hover:opacity-85"
              >
                <Clock className="h-3 w-3" />
                <span>{t(locale, "5 题测生物钟", "45s Body Clock Check")}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="rounded-2xl bg-[var(--bg-subtle)] px-3 py-2.5">
              <span className="block text-[10px] text-[var(--text-secondary)]">
                {t(locale, "目标入睡", "Bedtime")}
              </span>
              <input
                type="time"
                value={targetBedtime}
                onChange={(e) => setTargetBedtime(e.target.value)}
                className="mt-1 w-full bg-transparent text-sm font-medium tabular-nums text-[var(--text-primary)] focus:outline-none"
              />
            </label>
            <label className="rounded-2xl bg-[var(--bg-subtle)] px-3 py-2.5">
              <span className="block text-[10px] text-[var(--text-secondary)]">
                {t(locale, "目标起床", "Wake")}
              </span>
              <input
                type="time"
                value={wakeTimeTarget}
                onChange={(e) => setWakeTimeTarget(e.target.value)}
                className="mt-1 w-full bg-transparent text-sm font-medium tabular-nums text-[var(--text-primary)] focus:outline-none"
              />
            </label>
            <label className="rounded-2xl bg-[var(--bg-subtle)] px-3 py-2.5">
              <span className="block text-[10px] text-[var(--text-secondary)]">
                {t(locale, "放松分钟", "Me-Time (m)")}
              </span>
              <input
                type="number"
                min={5}
                max={60}
                value={meTimeMinutes}
                onChange={(e) => setMeTimeMinutes(Number(e.target.value) || 15)}
                className="mt-1 w-full bg-transparent text-sm font-medium tabular-nums text-[var(--text-primary)] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weekdayLabels.map((label, idx) => {
              const active = morning8amDays.includes(idx);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() =>
                    setMorning8amDays((prev) =>
                      prev.includes(idx)
                        ? prev.filter((d) => d !== idx)
                        : [...prev, idx].sort((a, b) => a - b),
                    )
                  }
                  className={`min-h-[38px] rounded-xl text-xs transition-colors ${
                    active
                      ? "bg-[var(--accent-sage-soft)] font-medium text-[var(--accent-sage)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={savingProfile}
            onClick={handleSaveProfile}
            className="flex min-h-[42px] w-full items-center justify-center rounded-full bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-primary)] hover:opacity-85 disabled:opacity-60"
          >
            {savingProfile
              ? t(locale, "保存中...", "Saving...")
              : t(locale, "保存作息设置", "Save Schedule")}
          </button>

          <button
            type="button"
            aria-pressed={Boolean(profile.dormQuietMode)}
            onClick={() => {
              const next = !profile.dormQuietMode;
              if (onToggleDormQuietMode) {
                onToggleDormQuietMode(next);
              } else {
                fetch("/api/profile", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ dormQuietMode: next }),
                })
                  .then((r) => r.json())
                  .then((d) => {
                    if (d.profile) onProfileUpdated(d.profile);
                  })
                  .catch(() => undefined);
              }
            }}
            className={`flex min-h-[40px] w-full items-center justify-between rounded-2xl px-3.5 text-xs transition-colors ${
              profile.dormQuietMode
                ? "bg-[var(--accent-lavender-soft)] font-medium text-[var(--accent-lavender)]"
                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            <span className="flex items-center gap-2">
              <VolumeX className="h-3.5 w-3.5" />
              <span>{t(locale, "寝室静音护眠模式", "Dorm Quiet Mode")}</span>
            </span>
            <span>
              {profile.dormQuietMode
                ? t(locale, "已开启（建议耳机/静音）", "On (Headphones / Silent)")
                : t(locale, "未开启", "Off")}
            </span>
          </button>

          {/* Customizable 3-Step Bedtime Flow Builder */}
          <BedtimeFlowSelector
            key={`connect-flow-${(profile.bedtimeFlowSteps ?? []).join("-")}`}
            initialSteps={profile.bedtimeFlowSteps}
            locale={locale}
            saving={savingFlowSteps}
            onSaveSteps={handleSaveFlowSteps}
          />
        </section>

        {/* iPhone Health Shortcuts + Calendar + Export */}
        <section
          style={{ boxShadow: "var(--card-shadow)" }}
          className="space-y-3.5 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Smartphone className="h-4 w-4 text-[var(--accent-sage)]" />
              <span>
                {t(locale, "iPhone 健康同步与记录导出", "iPhone Health Sync & Data Export")}
              </span>
            </h2>
            <span className="text-[11px] text-[var(--accent-sage)]">
              {latestSession
                ? `${t(locale, "已同步", "Synced")} ${formatShanghaiHHmm(latestSession.bedtimeStart)}–${formatShanghaiHHmm(latestSession.wakeTime)}`
                : t(locale, "待同步", "Waiting")}
            </span>
          </div>

          <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 text-xs">
            <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <HeartPulse className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
              <span>
                {t(
                  locale,
                  "支持 Apple Watch 分期 / 华为小米手环写入 Apple 健康",
                  "Supports Apple Watch stages or fitness bands synced via Apple Health",
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowShortcutParams((v) => !v)}
              className="mt-2 text-[11px] text-[var(--accent-amber)] underline-offset-4 hover:underline"
            >
              {showShortcutParams
                ? t(locale, "收起快捷指令配置参数", "Hide Shortcut webhook details")
                : t(locale, "展开快捷指令配置参数", "Show Shortcut webhook details")}
            </button>

            {showShortcutParams && (
              <div className="mt-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-[10px] text-[var(--text-muted)]">Webhook URL</div>
                    <div className="truncate text-[11px] text-[var(--text-primary)]">
                      {webhookUrl}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(webhookUrl, "webhook")}
                    className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[10px]"
                  >
                    {copiedKey === "webhook" ? (
                      <Check className="inline h-3 w-3 text-[var(--accent-sage)]" />
                    ) : (
                      <Copy className="inline h-3 w-3 text-[var(--text-secondary)]" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-[10px] text-[var(--text-muted)]">x-sleep-token</div>
                    <div className="truncate text-[11px] text-[var(--accent-amber)]">
                      {profile.shortcutToken}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(profile.shortcutToken, "token")}
                    className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[10px]"
                  >
                    {copiedKey === "token" ? (
                      <Check className="inline h-3 w-3 text-[var(--accent-sage)]" />
                    ) : (
                      <Copy className="inline h-3 w-3 text-[var(--text-secondary)]" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          <a
            href="/api/calendar/winddown.ics"
            download="night-harbor-winddown.ics"
            className="flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--text-primary)] hover:opacity-85"
          >
            <Calendar className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            <span>
              {t(locale, "订阅 iPhone 睡前提醒日历", "Subscribe to iPhone Bedtime Calendar")}
            </span>
          </a>

          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <a
              href="/api/export/pilot-data?format=csv"
              download="sjtu-sleep-pilot-data.csv"
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
              <span>
                {t(locale, `导出 CSV (${summary.totalDaysLogged}天)`, `Export CSV (${summary.totalDaysLogged}d)`)}
              </span>
            </a>
            <a
              href="/api/export/pilot-data?format=json"
              download="sjtu-sleep-pilot-data.json"
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[var(--bg-subtle)] text-[var(--accent-sage)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t(locale, "导出 JSON", "Export JSON")}</span>
            </a>
          </div>

          {/* Full JSON Backup & Restore */}
          <div className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[var(--text-primary)]">
                {t(locale, "完整数据备份与迁移", "Full JSON Backup & Restore")}
              </span>
              <div className="inline-flex items-center rounded-full bg-[var(--bg-surface)] p-0.5 text-[10px]">
                {(
                  [
                    { id: "merge", zh: "增量合并", en: "Merge" },
                    { id: "replace", zh: "完整覆盖", en: "Replace" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={restoreMode === m.id}
                    onClick={() => setRestoreMode(m.id)}
                    className={`rounded-full px-2.5 py-1 font-medium transition-colors ${
                      restoreMode === m.id
                        ? "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {locale === "en" ? m.en : m.zh}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href="/api/export/backup"
                download="night-harbor-backup.json"
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)] hover:opacity-85"
              >
                <Download className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                <span>{t(locale, "下载完整备份", "Download Backup")}</span>
              </a>

              <label className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[var(--accent-sage-soft)] px-3 text-[11px] font-medium text-[var(--accent-sage)] hover:opacity-85">
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {restoringBackup
                    ? t(locale, "恢复中...", "Restoring...")
                    : t(locale, "从 JSON 恢复", "Restore JSON")}
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={restoringBackup}
                  onChange={handleRestoreBackupFile}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {showPilotControls ? (
            <div className="space-y-2 pt-1 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handlePhaseChange("baseline")}
                  className={`min-h-[38px] rounded-full ${
                    profile.pilotPhase === "baseline"
                      ? "bg-[var(--accent-lavender-soft)] font-medium text-[var(--accent-lavender)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {t(locale, "记录观察阶段", "Observation Phase")}
                </button>
                <button
                  type="button"
                  onClick={() => handlePhaseChange("intervention")}
                  className={`min-h-[38px] rounded-full ${
                    profile.pilotPhase === "intervention"
                      ? "bg-[var(--accent-sage-soft)] font-medium text-[var(--accent-sage)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {t(locale, "主动护航阶段", "Active Support Phase")}
                </button>
              </div>
              <button
                type="button"
                onClick={() => onOpenPilotBattery?.()}
                className="flex min-h-[40px] w-full items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--accent-lavender)] hover:opacity-85"
              >
                {t(locale, "填写 4 周研究对照问卷", "Open Pilot Survey Battery")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onEnablePilotControls}
              className="block w-full pt-1 text-center text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            >
              {t(locale, "研究试测模式", "Study mode options")}
            </button>
          )}
        </section>
      </div>

      {/* Right 6 Cols: SJTU Canvas API Token Sync + .ics Fallback + Task List */}
      <div className="space-y-5 lg:col-span-6">
        <section
          style={{ boxShadow: "var(--card-shadow)" }}
          className="space-y-3.5 rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <KeyRound className="h-4 w-4 text-[var(--accent-amber)]" />
              <span>
                {t(locale, "SJTU Canvas API 令牌直连", "SJTU Canvas API Token Sync")}
              </span>
            </h2>
            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
              {t(locale, `共 ${deadlines.length} 项`, `${deadlines.length} items`)}
            </span>
          </div>

          {/* Local-only Privacy Badge & 4-Step Guide */}
          <div className="space-y-2 rounded-2xl bg-[var(--bg-subtle)] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-sage-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-sage)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {t(
                    locale,
                    "仅存本机浏览器 localStorage · 绝不落盘服务器",
                    "Browser-only localStorage · Never saved on server",
                  )}
                </span>
              </span>
              <a
                href="https://oc.sjtu.edu.cn/profile/settings"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-amber)] underline-offset-4 hover:underline"
              >
                <span>{t(locale, "打开交大 Canvas 设置", "Open SJTU Canvas Settings")}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {t(
                locale,
                "4 步获取：登录 oc.sjtu.edu.cn → Account → Settings → Approved Integrations → + New Access Token",
                "4-step setup: Sign in at oc.sjtu.edu.cn -> Account -> Settings -> Approved Integrations -> + New Access Token",
              )}
            </p>
          </div>

          {/* Masked Token Input + Clear Button */}
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5">
              <input
                type={showToken ? "text" : "password"}
                value={canvasToken}
                onChange={(e) => handleCanvasTokenChange(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder={t(
                  locale,
                  "粘贴你的 Canvas Access Token...",
                  "Paste your Canvas Access Token...",
                )}
                className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                aria-label={
                  showToken
                    ? t(locale, "隐藏令牌", "Hide token")
                    : t(locale, "显示令牌", "Show token")
                }
                onClick={() => setShowToken((v) => !v)}
                className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>

            {canvasToken.trim().length > 0 && (
              <button
                type="button"
                onClick={handleClearLocalToken}
                title={t(locale, "清除本地令牌", "Clear Local Token")}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {t(locale, "清除本地令牌", "Clear Local Token")}
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={syncingCanvasApi || testingCanvasApi}
              onClick={() => runCanvasApiSync(false)}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[var(--accent-amber-ink)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingCanvasApi ? "animate-spin" : ""}`} />
              <span>
                {syncingCanvasApi
                  ? t(locale, "正在同步 Canvas...", "Syncing Canvas...")
                  : t(locale, "同步 Canvas 作业与日程", "Sync Canvas Tasks & Events")}
              </span>
            </button>

            <button
              type="button"
              disabled={syncingCanvasApi || testingCanvasApi}
              onClick={() => runCanvasApiSync(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] disabled:opacity-60"
            >
              <ShieldCheck
                className={`h-3.5 w-3.5 text-[var(--accent-sage)] ${testingCanvasApi ? "animate-pulse" : ""}`}
              />
              <span>
                {testingCanvasApi
                  ? t(locale, "测试中...", "Testing...")
                  : t(locale, "仅测试连通性", "Test Token")}
              </span>
            </button>
          </div>

          {dryRunNote && (
            <p className="rounded-2xl bg-[var(--accent-sage-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--accent-sage)]">
              {dryRunNote}
            </p>
          )}

          {/* .ics Feed Fallback & Sample Tasks */}
          <div
            className={`space-y-2.5 rounded-2xl border p-3.5 transition-colors ${
              highlightIcsFallback
                ? "border-[var(--accent-amber)]/45 bg-[var(--accent-amber-soft)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                <Calendar className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                <span>
                  {t(
                    locale,
                    ".ics 日历链接备选 · 早八课表补充",
                    ".ics Feed Fallback & 8 AM Supplement",
                  )}
                </span>
              </span>
            </div>

            {highlightIcsFallback && (
              <p className="text-[11px] leading-relaxed text-[var(--accent-amber)]">
                {t(
                  locale,
                  "云端海外节点暂时连不上 oc.sjtu.edu.cn，可直接粘贴 Canvas `.ics` 日历链接来稳定同步作业。",
                  "Cloud nodes outside campus may not reach oc.sjtu.edu.cn directly—paste your Canvas `.ics` feed URL below as a reliable fallback.",
                )}
              </p>
            )}

            <input
              type="url"
              value={icsUrl}
              onChange={(e) => setIcsUrl(e.target.value)}
              placeholder="https://oc.sjtu.edu.cn/feeds/calendars/user_xxxx.ics"
              className="w-full rounded-xl bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={syncingIcs}
                onClick={() => handleSyncCanvas(false)}
                className="min-h-[40px] rounded-full bg-[var(--accent-amber-soft)] text-xs font-medium text-[var(--accent-amber)] disabled:opacity-60"
              >
                {t(locale, "同步 Canvas .ics", "Sync Canvas .ics")}
              </button>
              <button
                type="button"
                disabled={syncingIcs}
                onClick={() => handleSyncCanvas(true)}
                className="min-h-[40px] rounded-full bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] ring-1 ring-[var(--border-hairline)] disabled:opacity-60"
              >
                {t(locale, "加载交大示例 DDL", "Load Sample Tasks")}
              </button>
            </div>
          </div>

          <form onSubmit={handleAddManual} className="grid grid-cols-12 gap-2 pt-1">
            <input
              type="text"
              value={newCourse}
              onChange={(e) => setNewCourse(e.target.value)}
              placeholder={t(locale, "课程号", "Course")}
              className="col-span-3 rounded-2xl bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={t(locale, "手动加一条任务...", "Add a task manually...")}
              className="col-span-6 rounded-2xl bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!newTitle.trim()}
              className="col-span-3 flex min-h-[38px] items-center justify-center gap-1 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--text-primary)] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
              <span>{t(locale, "添加", "Add")}</span>
            </button>
          </form>

          {deadlines.length === 0 ? (
            <p className="rounded-2xl bg-[var(--bg-subtle)] px-4 py-4 text-center text-xs text-[var(--text-secondary)]">
              {t(
                locale,
                "暂无待办作业，粘贴 Canvas `.ics` 链接或手动添加一条即可。",
                "No deadlines yet—paste your Canvas .ics URL or add one above.",
              )}
            </p>
          ) : (
            <div className="space-y-2 pt-1">
              {deadlines.map((item) => {
                const due = formatDueRelative(item.dueAt, serverNowMs, locale);
                const busy = busyId === item.id;
                const translatedLabel = translateDelaStatusLabel(item.delaStatusLabel, locale);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        {item.courseCode && (
                          <span className="text-[var(--accent-amber)]">{item.courseCode}</span>
                        )}
                        {translatedLabel && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 ${getDelaStatusBadgeClass(
                              item.delaStatusLabel,
                            )}`}
                          >
                            {translatedLabel}
                          </span>
                        )}
                        <span
                          className={
                            item.status === "done"
                              ? "text-[var(--text-muted)] line-through"
                              : due.isImminent
                                ? "text-[var(--accent-dusk)]"
                                : "text-[var(--text-secondary)]"
                          }
                        >
                          {item.status === "parked"
                            ? `${t(locale, "已停靠", "Parked")} · ${item.parkedSlot || defaultSlot}`
                            : item.status === "done"
                              ? t(locale, "已完成", "Done")
                              : due.label}
                        </span>
                      </div>
                      <div
                        className={`truncate text-xs font-medium ${
                          item.status === "done"
                            ? "text-[var(--text-muted)] line-through"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {item.title}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {item.status !== "done" ? (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handlePatchDeadline(item, "done")}
                            className="flex min-h-[32px] items-center gap-1 rounded-full bg-[var(--bg-surface)] px-2.5 text-[11px] text-[var(--accent-sage)]"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{t(locale, "完成", "Done")}</span>
                          </button>
                          {item.status === "active" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handlePatchDeadline(item, "parked")}
                              className="flex min-h-[32px] items-center gap-1 rounded-full bg-[var(--accent-amber-soft)] px-2.5 text-[11px] text-[var(--accent-amber)]"
                            >
                              <Anchor className="h-3 w-3" />
                              <span>{t(locale, "停靠", "Park")}</span>
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handlePatchDeadline(item, "active")}
                          className="flex min-h-[32px] items-center gap-1 rounded-full bg-[var(--bg-surface)] px-2.5 text-[11px] text-[var(--text-secondary)]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>{t(locale, "恢复", "Reopen")}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
