"use client";

import { useState } from "react";
import { Check, ChevronDown, Clock, Moon, Watch } from "lucide-react";
import type {
  AppTheme,
  DdlNudgeNotification,
  ReasonPreset,
  SleepAppProfile,
  TonightPlan,
  WakeEventSummary,
} from "@/lib/sleep-app/types";

interface TonightHomeViewProps {
  theme: AppTheme;
  profile: SleepAppProfile;
  reasonPresets: ReasonPreset[];
  tonightPlan: TonightPlan;
  latestWakeEvent: WakeEventSummary;
  ddlNudge: DdlNudgeNotification;
  onSelectTonightPlan: (reasonId: string, actionId: string) => Promise<void>;
  onOpenBedtimeModal: () => void;
  onScheduleUrgentDdl: (ddlId: string) => Promise<void>;
  onGoToDdlPage: () => void;
  onStartFresh?: () => Promise<void>;
}

export function TonightHomeView({
  theme,
  profile,
  reasonPresets,
  tonightPlan,
  latestWakeEvent,
  ddlNudge,
  onSelectTonightPlan,
  onOpenBedtimeModal,
  onScheduleUrgentDdl,
  onGoToDdlPage,
  onStartFresh,
}: TonightHomeViewProps) {
  const [editingPlan, setEditingPlan] = useState(false);
  const [draftReasonId, setDraftReasonId] = useState(tonightPlan.reasonId);
  const [saving, setSaving] = useState(false);

  const isNight = theme === "night";
  const currentPreset =
    reasonPresets.find((r) => r.id === tonightPlan.reasonId) ?? reasonPresets[0];
  const draftPreset =
    reasonPresets.find((r) => r.id === draftReasonId) ?? reasonPresets[0];

  const cardBase = isNight
    ? "border-[#282C35] bg-[#1B1E24] text-[#EFECE6]"
    : "border-[#E7E3DA] bg-white text-[#1C1B18]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const handleChooseAction = async (reasonId: string, actionId: string) => {
    setSaving(true);
    try {
      await onSelectTonightPlan(reasonId, actionId);
      setEditingPlan(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-6" data-testid="home-page">
      {/* First Screen Above The Fold: Tonight's situation & preset micro-action */}
      <section className={`rounded-2xl border p-4 shadow-xs ${cardBase}`}>
        <div className="flex items-center justify-between">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              isNight ? "bg-[#242830] text-[#D7D2C9]" : "bg-[#F3EFE6] text-[#5B554C]"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>今晚 {profile.windDownTime} 准备上床</span>
          </span>

          <button
            type="button"
            onClick={() => {
              setDraftReasonId(tonightPlan.reasonId);
              setEditingPlan((v) => !v);
            }}
            data-testid="toggle-edit-plan-btn"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
              isNight
                ? "text-[#A7D8B6] hover:bg-[#232A26]"
                : "text-[#3D6A4B] hover:bg-[#EDF5EF]"
            }`}
          >
            <span>{editingPlan ? "收起调整" : "下午情况变了，点此改选"}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${editingPlan ? "rotate-180" : ""}`}
            />
          </button>
        </div>

        <div className="mt-4 space-y-2">
          <p className={`text-xs ${mutedText}`}>
            今晚最可能出现的情况 - <span className="font-medium">{currentPreset?.label}</span>
          </p>
          <h2 className="text-lg font-semibold leading-snug">
            {tonightPlan.actionLabel}
          </h2>
          <p className={`text-xs ${mutedText}`}>
            平时不发弹窗催你；想到要改时，随时点进来换一个选项就好。
          </p>
          {Boolean(tonightPlan.snoozedUntil && !tonightPlan.completed) && (
            <div
              data-testid="home-snooze-pill"
              className={`mt-1 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
                isNight ? "bg-[#2C251B] text-[#F5D6B8]" : "bg-[#FDF9EE] text-[#6C542A]"
              }`}
            >
              <span>已为你留出 10 分钟缓冲，按自己的节奏收尾就好</span>
            </div>
          )}
        </div>

        {editingPlan && (
          <div
            data-testid="plan-inline-editor"
            className={`mt-4 space-y-3 rounded-xl border p-3 ${
              isNight ? "border-[#2D323D] bg-[#14171C]" : "border-[#EAE6DD] bg-[#FAF9F5]"
            }`}
          >
            <div>
              <p className={`mb-2 text-xs font-medium ${mutedText}`}>
                1. 今晚最可能遇到哪种情况？
              </p>
              <div className="flex flex-wrap gap-1.5">
                {reasonPresets.map((preset) => {
                  const active = preset.id === draftReasonId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setDraftReasonId(preset.id)}
                      className={`rounded-xl border px-2.5 py-1.5 text-left text-xs transition ${
                        active
                          ? isNight
                            ? "border-[#6FA480] bg-[#1B3527] text-[#C4F0D2]"
                            : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A] font-medium"
                          : isNight
                            ? "border-[#2A2E38] bg-[#1B1E24] text-[#C5C0B8]"
                            : "border-[#E3DFD6] bg-white text-[#4A463F]"
                      }`}
                    >
                      {preset.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className={`mb-2 text-xs font-medium ${mutedText}`}>
                2. 点选一个今晚收尾小动作（免打字）：
              </p>
              <div className="space-y-1.5">
                {draftPreset?.actions.map((act) => {
                  const selected =
                    act.id === tonightPlan.actionId &&
                    draftReasonId === tonightPlan.reasonId;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      disabled={saving}
                      onClick={() => handleChooseAction(draftPreset.id, act.id)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                        selected
                          ? isNight
                            ? "border-[#6FA480] bg-[#1B3527] text-[#D7F7E1]"
                            : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A]"
                          : isNight
                            ? "border-[#2A2E38] bg-[#1B1E24] text-[#DFDCD4] hover:border-[#3E4554]"
                            : "border-[#E3DFD6] bg-white text-[#2F2D28] hover:border-[#C9C2B5]"
                      }`}
                    >
                      <span>{act.label}</span>
                      {selected && <Check className="ml-2 h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4">
          {tonightPlan.completed ? (
            <div
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm ${
                isNight
                  ? "border-[#29533E] bg-[#1A3528] text-[#BBF7D0]"
                  : "border-[#BBF7D0] bg-[#DCFCE7] text-[#14532D]"
              }`}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Check className="h-4 w-4" />
                今晚收尾动作已完成，放心去睡吧
              </span>
              <button
                type="button"
                onClick={onOpenBedtimeModal}
                className="text-xs underline underline-offset-2 opacity-80"
              >
                再看一眼
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenBedtimeModal}
              data-testid="start-winddown-btn"
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition ${
                isNight
                  ? "bg-[#3C6E4D] text-[#F4F9F5] hover:bg-[#477F5A]"
                  : "bg-[#2F5E40] text-white hover:bg-[#274F36]"
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>开始今晚的收尾动作</span>
            </button>
          )}
        </div>
      </section>

      {/* Gentle Proactive DDL Prompt when unscheduled within 7 days */}
      {ddlNudge.hasUrgent && ddlNudge.ddlId && (
        <section
          data-testid="ddl-nudge-card"
          className={`rounded-2xl border p-3.5 ${
            isNight
              ? "border-[#393226] bg-[#1E1C18] text-[#EFE5D4]"
              : "border-[#E9DFC9] bg-[#FDF9EE] text-[#4C3F27]"
          }`}
        >
          <p className="text-xs font-medium">{ddlNudge.title}</p>
          <p className="mt-1 text-xs leading-relaxed opacity-90">{ddlNudge.body}</p>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onScheduleUrgentDdl(ddlNudge.ddlId!)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                isNight ? "bg-[#5D4C2D] text-[#FFF4DE]" : "bg-[#6C542A] text-white"
              }`}
            >
              今天先安排做一点
            </button>
            <button
              type="button"
              onClick={onGoToDdlPage}
              className="rounded-lg px-2.5 py-1.5 text-xs underline underline-offset-2 opacity-80"
            >
              去待办列表看
            </button>
          </div>
        </section>
      )}

      {/* Divider inviting user to scroll down */}
      <div className={`flex items-center justify-center pt-2 text-xs ${mutedText}`}>
        <span>向下滑动，查看今早起床反馈与昨晚成就</span>
      </div>

      {/* Below The Fold: Today's Morning Support & Last Night's Achievement */}
      <section className={`rounded-2xl border p-4 shadow-xs ${cardBase}`} data-testid="morning-feedback-section">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium">
            <Watch className="h-3.5 w-3.5" />
            <span>
              {latestWakeEvent.sourceDeviceLabel} - {latestWakeEvent.wakeTime} 起床
            </span>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              latestWakeEvent.achievementTag === "我已经做到了"
                ? isNight
                  ? "bg-[#1A3528] text-[#BBF7D0]"
                  : "bg-[#DCFCE7] text-[#166534]"
                : isNight
                  ? "bg-[#2C2520] text-[#F5D6B8]"
                  : "bg-[#F4EDE4] text-[#6B4F35]"
            }`}
          >
            {latestWakeEvent.achievementTag}
          </span>
        </div>

        <h3 className="mt-3 text-base font-semibold">{latestWakeEvent.headline}</h3>
        <p className={`mt-1.5 text-sm leading-relaxed ${mutedText}`}>
          {latestWakeEvent.supportingCopy}
        </p>

        <div
          className={`mt-3 rounded-xl border p-3 text-xs ${
            isNight
              ? "border-[#292D36] bg-[#15181D] text-[#CFCAC2]"
              : "border-[#ECE8DF] bg-[#FAF9F5] text-[#4C4841]"
          }`}
        >
          <p className="font-medium">
            昨晚小动作：{latestWakeEvent.yesterdayActionLabel}
          </p>
          <p className={`mt-1 ${mutedText}`}>
            结果：
            {latestWakeEvent.yesterdayActionCompleted
              ? "我已经做到了（不给昨晚打分，先把照顾自己的这一小步算作收获）"
              : "我们又积累了一次经验（已经试着把这件事放在心上，今晚可以换一个更顺手的动作）"}
          </p>
        </div>
      </section>

      {profile.isDemoData && onStartFresh && (
        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => onStartFresh()}
            data-testid="home-start-fresh-btn"
            className={`text-xs underline underline-offset-2 ${mutedText}`}
          >
            当前为体验示例，点此清空并开始我的第一晚
          </button>
        </div>
      )}
    </div>
  );
}
