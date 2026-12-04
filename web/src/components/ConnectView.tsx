"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Anchor,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  HeartPulse,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
} from "lucide-react";
import type {
  DeadlineItem,
  DelaStatusResponse,
  NormalizedSleepSession,
  PilotMetricsSummary,
  PilotPhase,
  UserProfile,
} from "@/lib/types";
import {
  TOMORROW_SLOTS,
  WEEKDAY_LABELS,
  formatDueRelative,
  formatMorning8amDays,
  formatShanghaiHHmm,
  getDelaStatusBadgeClass,
} from "./types-ui";

interface ConnectViewProps {
  profile: UserProfile;
  deadlines: DeadlineItem[];
  latestSession: NormalizedSleepSession | null;
  summary: PilotMetricsSummary;
  delaStatus: DelaStatusResponse;
  isCloudDeploy: boolean;
  serverNowMs: number;
  showPilotControls: boolean;
  onEnablePilotControls: () => void;
  onProfileUpdated: (profile: UserProfile) => void;
  onDeadlinesReplaced: (deadlines: DeadlineItem[]) => void;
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
  showPilotControls,
  onEnablePilotControls,
  onProfileUpdated,
  onDeadlinesReplaced,
  onDeadlineUpdated,
  onDeadlineCreated,
  onDelaSynced,
}: ConnectViewProps) {
  const origin = useSyncExternalStore(subscribeNoop, getOriginSnapshot, () => "");

  const [targetBedtime, setTargetBedtime] = useState(profile.targetBedtime);
  const [wakeTimeTarget, setWakeTimeTarget] = useState(profile.wakeTimeTarget);
  const [meTimeMinutes, setMeTimeMinutes] = useState(profile.meTimeMinutes || 15);
  const [morning8amDays, setMorning8amDays] = useState<number[]>(profile.morning8amDays);
  const [savingProfile, setSavingProfile] = useState(false);

  const [icsUrl, setIcsUrl] = useState(profile.canvasIcsUrl || "");
  const [syncingDela, setSyncingDela] = useState(false);
  const [syncingIcs, setSyncingIcs] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCourse, setNewCourse] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showShortcutParams, setShowShortcutParams] = useState(false);
  const [copiedKey, setCopiedKey] = useState<"webhook" | "token" | null>(null);

  const webhookUrl = `${origin}/api/health/apple-shortcut?uid=${encodeURIComponent(profile.id)}`;
  const showDelaCard = !isCloudDeploy || delaStatus.available;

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
      if (!res.ok) throw new Error(data.error || "保存失败");
      onProfileUpdated(data.profile);
      setStatusMsg("作息与早八课表设置已保存");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "保存失败");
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
      if (!res.ok) throw new Error(data.error || "本机 Dela 同步失败");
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
        `已同步 ${data.counts?.openCanvasDdls ?? 0} 项未完成作业与 ${data.counts?.lessons ?? 0} 节课程`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Dela 同步失败");
    } finally {
      setSyncingDela(false);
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
      if (!res.ok) throw new Error(data.error || "同步失败");
      onDeadlinesReplaced(data.deadlines || []);
      setStatusMsg(
        useDemo ? `已加载 ${data.count} 条示例作业` : `已同步 ${data.count} 条日历作业`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "同步失败");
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
      if (!res.ok) throw new Error(data.error || "添加失败");
      onDeadlineCreated(data.deadline);
      setNewTitle("");
      setNewCourse("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "添加失败");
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
                  item.concreteNextStep || `明早打开「${item.title}」先写第一步`,
                parkedSlot: item.parkedSlot || TOMORROW_SLOTS[0],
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
      {/* Left 6 Cols: Dela Sync (if available/local) + Schedule + iPhone Health */}
      <div className="space-y-5 lg:col-span-6">
        {statusMsg && (
          <p className="rounded-2xl bg-[#7CA98E]/14 px-4 py-2.5 text-xs text-[#7CA98E]">
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <p className="rounded-2xl bg-[#D4836A]/15 px-4 py-2.5 text-xs text-[#D4836A]">
            {errorMsg}
          </p>
        )}

        {showDelaCard && (
          <section className="space-y-3 rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F2EDE4]">
                <Database className="h-4 w-4 text-[#E0A458]" />
                <span>本机 Dela 作业与早八课表</span>
              </h2>
              <span className="rounded-full bg-[#7CA98E]/15 px-2.5 py-0.5 text-[11px] text-[#7CA98E]">
                {delaStatus.available ? "已就绪" : "等待同步"}
              </span>
            </div>
            <p className="text-xs text-[#ABA7A0]">
              仅只读同步课程、作业状态与早八时间，绝不读取邮件或聊天记录。
            </p>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-2xl bg-[#090B12]/50 py-2">
                <div className="text-[10px] text-[#ABA7A0]">未完成</div>
                <div className="mt-0.5 font-semibold tabular-nums text-[#E0A458]">
                  {delaStatus.counts.openCanvasDdls}
                </div>
              </div>
              <div className="rounded-2xl bg-[#090B12]/50 py-2">
                <div className="text-[10px] text-[#ABA7A0]">课程节次</div>
                <div className="mt-0.5 font-semibold tabular-nums text-[#F2EDE4]">
                  {delaStatus.counts.lessons}
                </div>
              </div>
              <div className="rounded-2xl bg-[#090B12]/50 py-2">
                <div className="text-[10px] text-[#ABA7A0]">识别早八</div>
                <div className="mt-0.5 truncate px-1 font-medium text-[#7CA98E]">
                  {formatMorning8amDays(delaStatus.morning8amDays)}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={syncingDela}
              onClick={handleSyncDela}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#E0A458] text-xs font-semibold text-[#090B12] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingDela ? "animate-spin" : ""}`} />
              <span>{syncingDela ? "同步中..." : "从 Dela 同步真实 DDL 与课表"}</span>
            </button>
          </section>
        )}

        {/* Schedule & Me-Time Preferences */}
        <section className="space-y-3.5 rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F2EDE4]">
            <SlidersHorizontal className="h-4 w-4 text-[#9A9ED6]" />
            <span>作息锚点与早八日子</span>
          </h2>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="rounded-2xl bg-[#090B12]/50 px-3 py-2.5">
              <span className="block text-[10px] text-[#ABA7A0]">目标入睡</span>
              <input
                type="time"
                value={targetBedtime}
                onChange={(e) => setTargetBedtime(e.target.value)}
                className="mt-1 w-full bg-transparent text-sm font-medium tabular-nums text-[#F2EDE4] focus:outline-none"
              />
            </label>
            <label className="rounded-2xl bg-[#090B12]/50 px-3 py-2.5">
              <span className="block text-[10px] text-[#ABA7A0]">目标起床</span>
              <input
                type="time"
                value={wakeTimeTarget}
                onChange={(e) => setWakeTimeTarget(e.target.value)}
                className="mt-1 w-full bg-transparent text-sm font-medium tabular-nums text-[#F2EDE4] focus:outline-none"
              />
            </label>
            <label className="rounded-2xl bg-[#090B12]/50 px-3 py-2.5">
              <span className="block text-[10px] text-[#ABA7A0]">放松分钟</span>
              <input
                type="number"
                min={5}
                max={60}
                value={meTimeMinutes}
                onChange={(e) => setMeTimeMinutes(Number(e.target.value) || 15)}
                className="mt-1 w-full bg-transparent text-sm font-medium tabular-nums text-[#F2EDE4] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAY_LABELS.map((label, idx) => {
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
                      ? "bg-[#7CA98E]/22 text-[#F2EDE4]"
                      : "bg-[#090B12]/45 text-[#74727A]"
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
            className="flex min-h-[42px] w-full items-center justify-center rounded-full bg-white/[0.08] text-xs font-medium text-[#F2EDE4] hover:bg-white/[0.14] disabled:opacity-60"
          >
            {savingProfile ? "保存中..." : "保存作息设置"}
          </button>
        </section>

        {/* iPhone Health Shortcuts + Calendar + Export */}
        <section className="space-y-3.5 rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F2EDE4]">
              <Smartphone className="h-4 w-4 text-[#7CA98E]" />
              <span>iPhone 健康同步与记录导出</span>
            </h2>
            <span className="text-[11px] text-[#7CA98E]">
              {latestSession
                ? `已同步 ${formatShanghaiHHmm(latestSession.bedtimeStart)}–${formatShanghaiHHmm(latestSession.wakeTime)}`
                : "待同步"}
            </span>
          </div>

          <div className="rounded-2xl bg-[#090B12]/50 p-3.5 text-xs">
            <div className="flex items-center gap-1.5 text-[#ABA7A0]">
              <HeartPulse className="h-3.5 w-3.5 text-[#7CA98E]" />
              <span>支持 Apple Watch 分期 / 华为小米手环写入 Apple 健康</span>
            </div>
            <button
              type="button"
              onClick={() => setShowShortcutParams((v) => !v)}
              className="mt-2 text-[11px] text-[#E0A458] underline-offset-4 hover:underline"
            >
              {showShortcutParams ? "收起快捷指令配置参数" : "展开快捷指令配置参数"}
            </button>

            {showShortcutParams && (
              <div className="mt-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#74727A]">Webhook URL</div>
                    <div className="truncate text-[11px] text-[#F2EDE4]">{webhookUrl}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(webhookUrl, "webhook")}
                    className="shrink-0 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px]"
                  >
                    {copiedKey === "webhook" ? (
                      <Check className="inline h-3 w-3 text-[#7CA98E]" />
                    ) : (
                      <Copy className="inline h-3 w-3" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#74727A]">x-sleep-token</div>
                    <div className="truncate text-[11px] text-[#E0A458]">
                      {profile.shortcutToken}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(profile.shortcutToken, "token")}
                    className="shrink-0 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px]"
                  >
                    {copiedKey === "token" ? (
                      <Check className="inline h-3 w-3 text-[#7CA98E]" />
                    ) : (
                      <Copy className="inline h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          <a
            href="/api/calendar/winddown.ics"
            download="night-harbor-winddown.ics"
            className="flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-white/[0.06] text-xs text-[#F2EDE4] hover:bg-white/[0.1]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#E0A458]" />
            <span>订阅 iPhone 睡前提醒日历</span>
          </a>

          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <a
              href="/api/export/pilot-data?format=csv"
              download="sjtu-sleep-pilot-data.csv"
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-white/[0.05] text-[#F2EDE4]"
            >
              <Download className="h-3.5 w-3.5 text-[#E0A458]" />
              <span>导出 CSV ({summary.totalDaysLogged}天)</span>
            </a>
            <a
              href="/api/export/pilot-data?format=json"
              download="sjtu-sleep-pilot-data.json"
              className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-white/[0.05] text-[#7CA98E]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>导出 JSON</span>
            </a>
          </div>

          {showPilotControls ? (
            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={() => handlePhaseChange("baseline")}
                className={`min-h-[38px] rounded-full ${
                  profile.pilotPhase === "baseline"
                    ? "bg-[#9A9ED6]/24 text-[#F2EDE4]"
                    : "bg-[#090B12]/50 text-[#74727A]"
                }`}
              >
                记录观察阶段
              </button>
              <button
                type="button"
                onClick={() => handlePhaseChange("intervention")}
                className={`min-h-[38px] rounded-full ${
                  profile.pilotPhase === "intervention"
                    ? "bg-[#7CA98E]/24 text-[#F2EDE4]"
                    : "bg-[#090B12]/50 text-[#74727A]"
                }`}
              >
                主动护航阶段
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onEnablePilotControls}
              className="block w-full pt-1 text-center text-[11px] text-[#74727A] hover:text-[#ABA7A0]"
            >
              研究试测模式
            </button>
          )}
        </section>
      </div>

      {/* Right 6 Cols: Canvas .ics Import + Clean DDL Task List */}
      <div className="space-y-5 lg:col-span-6">
        <section className="space-y-3.5 rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F2EDE4]">
              <Calendar className="h-4 w-4 text-[#E0A458]" />
              <span>Canvas 日历 (.ics) 与任务清单</span>
            </h2>
            <span className="text-xs tabular-nums text-[#ABA7A0]">
              共 {deadlines.length} 项
            </span>
          </div>

          <input
            type="url"
            value={icsUrl}
            onChange={(e) => setIcsUrl(e.target.value)}
            placeholder="https://oc.sjtu.edu.cn/feeds/calendars/user_xxxx.ics"
            className="w-full rounded-2xl bg-[#090B12]/60 px-3.5 py-2.5 text-xs text-[#F2EDE4] placeholder:text-[#74727A] focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={syncingIcs}
              onClick={() => handleSyncCanvas(false)}
              className="min-h-[42px] rounded-full bg-[#E0A458]/18 text-xs font-medium text-[#E0A458] disabled:opacity-60"
            >
              同步 Canvas .ics
            </button>
            <button
              type="button"
              disabled={syncingIcs}
              onClick={() => handleSyncCanvas(true)}
              className="min-h-[42px] rounded-full bg-white/[0.06] text-xs text-[#F2EDE4] disabled:opacity-60"
            >
              加载交大示例 DDL
            </button>
          </div>

          <form onSubmit={handleAddManual} className="grid grid-cols-12 gap-2 pt-1">
            <input
              type="text"
              value={newCourse}
              onChange={(e) => setNewCourse(e.target.value)}
              placeholder="课程号"
              className="col-span-3 rounded-2xl bg-[#090B12]/60 px-3 py-2 text-xs text-[#F2EDE4] placeholder:text-[#74727A] focus:outline-none"
            />
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="手动加一条任务..."
              className="col-span-6 rounded-2xl bg-[#090B12]/60 px-3 py-2 text-xs text-[#F2EDE4] placeholder:text-[#74727A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!newTitle.trim()}
              className="col-span-3 flex min-h-[38px] items-center justify-center gap-1 rounded-full bg-white/[0.08] text-xs text-[#F2EDE4] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5 text-[#E0A458]" />
              <span>添加</span>
            </button>
          </form>

          {deadlines.length === 0 ? (
            <p className="rounded-2xl bg-[#090B12]/45 px-4 py-4 text-center text-xs text-[#ABA7A0]">
              暂无待办作业，粘贴 Canvas `.ics` 链接或手动添加一条即可。
            </p>
          ) : (
            <div className="space-y-2 pt-1">
              {deadlines.map((item) => {
                const due = formatDueRelative(item.dueAt, serverNowMs);
                const busy = busyId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#090B12]/50 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        {item.courseCode && (
                          <span className="text-[#E0A458]">{item.courseCode}</span>
                        )}
                        {item.delaStatusLabel && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 ${getDelaStatusBadgeClass(
                              item.delaStatusLabel,
                            )}`}
                          >
                            {item.delaStatusLabel}
                          </span>
                        )}
                        <span
                          className={
                            item.status === "done"
                              ? "text-[#74727A] line-through"
                              : due.isImminent
                                ? "text-[#D4836A]"
                                : "text-[#ABA7A0]"
                          }
                        >
                          {item.status === "parked"
                            ? `已停靠 · ${item.parkedSlot || "明早"}`
                            : item.status === "done"
                              ? "已完成"
                              : due.label}
                        </span>
                      </div>
                      <div
                        className={`truncate text-xs font-medium ${
                          item.status === "done"
                            ? "text-[#74727A] line-through"
                            : "text-[#F2EDE4]"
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
                            className="flex min-h-[32px] items-center gap-1 rounded-full bg-white/[0.06] px-2.5 text-[11px] text-[#7CA98E]"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>完成</span>
                          </button>
                          {item.status === "active" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handlePatchDeadline(item, "parked")}
                              className="flex min-h-[32px] items-center gap-1 rounded-full bg-[#E0A458]/16 px-2.5 text-[11px] text-[#E0A458]"
                            >
                              <Anchor className="h-3 w-3" />
                              <span>停靠</span>
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handlePatchDeadline(item, "active")}
                          className="flex min-h-[32px] items-center gap-1 rounded-full bg-white/[0.06] px-2.5 text-[11px] text-[#ABA7A0]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>恢复</span>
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
