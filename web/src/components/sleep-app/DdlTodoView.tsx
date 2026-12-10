"use client";

import { useMemo, useState } from "react";
import { Check, Download, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { mergeCampusTodos } from "@/lib/sleep-app/campus-todos";
import { formatDueRelativeLabel } from "@/lib/sleep-app/copy-engine";
import {
  DDL_SECTION_META,
  isScheduledForToday,
  partitionDdlSections,
} from "@/lib/sleep-app/ddl-sections";
import { addDaysDateKey, shanghaiDateKey } from "@/lib/sleep-app/early-classes";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import {
  combineShanghaiDateTimeToIso,
  isRangedCampusItem,
  needsReview,
  reviewDetails,
} from "@/lib/sleep-app/import-review";
import type {
  AppDdlItem,
  AppTheme,
  CampusEvent,
  DdlSource,
  ReviewImportPatch,
} from "@/lib/sleep-app/types";
import { ImportedReviewEditor } from "./ImportedReviewEditor";

interface DdlTodoViewProps {
  theme: AppTheme;
  ddlItems: AppDdlItem[];
  campusEvents?: CampusEvent[];
  tonightCycleDate?: string;
  deleteOnComplete: boolean;
  onToggleDeleteOnComplete: (nextVal: boolean) => Promise<void>;
  onAddDdl: (payload: {
    title: string;
    dueAt?: string;
    clearDue?: boolean;
    courseOrGroup: string;
  }) => Promise<void>;
  onToggleDdl: (id: string) => Promise<void>;
  onDeleteDdl: (id: string) => Promise<void>;
  onClearCompleted: () => Promise<void>;
  onScheduleToday: (id: string, scheduled?: boolean) => Promise<void>;
  onReviewImport?: (
    id: string,
    patch: ReviewImportPatch,
  ) => Promise<{ ok: boolean; error?: string }>;
  onHideCampus?: (id: string) => Promise<void>;
  onOpenImport: () => void;
}

const SOURCE_LABELS: Record<DdlSource, string> = {
  canvas: "Canvas",
  chaoxing: "学习通",
  sjtu: "学在交大",
  apple: "苹果",
  xiaomi: "小米",
  huawei: "华为",
  manual: "手动",
};

function getKindBadge(item: AppDdlItem): string | null {
  if (item.kind === "exam") return "考试";
  if (item.kind === "venue" || item.kind === "reservation") return "场馆预约";
  return null;
}

export function DdlTodoView({
  theme,
  ddlItems,
  campusEvents,
  tonightCycleDate,
  deleteOnComplete,
  onToggleDeleteOnComplete,
  onAddDdl,
  onToggleDdl,
  onDeleteDdl,
  onClearCompleted,
  onScheduleToday,
  onReviewImport,
  onHideCampus,
  onOpenImport,
}: DdlTodoViewProps) {
  const initialTodayKey = shanghaiDateKey(new Date());
  const [newTitle, setNewTitle] = useState("");
  const [dueDateStr, setDueDateStr] = useState(() => addDaysDateKey(initialTodayKey, 1));
  const [dueTimeStr, setDueTimeStr] = useState("23:59");
  const [undatedNew, setUndatedNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expandedEditorIds, setExpandedEditorIds] = useState<Record<string, boolean>>({});
  const [collapsedReviewIds, setCollapsedReviewIds] = useState<Record<string, boolean>>({});

  const isNight = theme === "night";
  const cardBase = isNight
    ? "border-[#282C35] bg-[#1B1E24] text-[#EFECE6]"
    : "border-[#E7E3DA] bg-white text-[#1C1B18]";
  const inputBase = isNight
    ? "border-[#2F343E] bg-[#14171C] text-[#EFECE6] placeholder:text-[#747068]"
    : "border-[#E5E1D8] bg-[#FAF9F5] text-[#1C1B18] placeholder:text-[#9A948A]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const todayKey = shanghaiDateKey(new Date());

  const mergedItems = useMemo(
    () => mergeCampusTodos({ ddlItems, campusEvents }),
    [ddlItems, campusEvents],
  );

  const partitioned = useMemo(() => partitionDdlSections(mergedItems), [mergedItems]);

  const visibleSections = useMemo(
    () =>
      DDL_SECTION_META.map((meta) => ({
        ...meta,
        items: partitioned[meta.key],
      })).filter((s) => s.items.length > 0),
    [partitioned],
  );

  const completedCount = partitioned.completed.length;
  const reviewCount = partitioned.needsReview.length;

  const setQuickOffset = (offset: 0 | 1 | 2) => {
    triggerTactileFeedback("light");
    setUndatedNew(false);
    setDueDateStr(addDaysDateKey(todayKey, offset));
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    setBusy(true);
    try {
      if (undatedNew || !dueDateStr.trim()) {
        await onAddDdl({
          title,
          clearDue: true,
          courseOrGroup: "随手记",
        });
      } else {
        const iso =
          combineShanghaiDateTimeToIso(dueDateStr, dueTimeStr || "23:59") ??
          new Date(`${dueDateStr}T23:59:00+08:00`).toISOString();
        await onAddDdl({
          title,
          dueAt: iso,
          courseOrGroup: "随手记",
        });
      }
      setNewTitle("");
    } finally {
      setBusy(false);
    }
  };

  const isReviewEditorOpen = (item: AppDdlItem, isReviewSection: boolean): boolean => {
    if (isReviewSection) {
      return !collapsedReviewIds[item.id];
    }
    return Boolean(expandedEditorIds[item.id]);
  };

  const toggleReviewEditor = (item: AppDdlItem, isReviewSection: boolean) => {
    triggerTactileFeedback("light");
    if (isReviewSection) {
      setCollapsedReviewIds((cur) => ({ ...cur, [item.id]: !cur[item.id] }));
    } else {
      setExpandedEditorIds((cur) => ({ ...cur, [item.id]: !cur[item.id] }));
    }
  };

  return (
    <div className="min-w-0 space-y-3.5 pb-6" data-testid="ddl-page">
      {/* Top Toolbar */}
      <section className={`rounded-2xl border p-4 ${cardBase}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">近期 DDL 与校园日程</h2>
            <p className={`text-xs ${mutedText}`}>
              点圆圈划掉已完成项；校园导入事项核对确认后才会参与提醒与节律判断
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerTactileFeedback("light");
              onOpenImport();
            }}
            data-testid="open-import-ddl-btn"
            className={`sleep-press inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium ${
              isNight
                ? "bg-[#2C352E] text-[#C8EDD3] hover:bg-[#364239]"
                : "bg-[#2F5E40] text-white hover:bg-[#274F36]"
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>导入日程/DDL</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 border-current/10">
          <button
            type="button"
            onClick={() => onToggleDeleteOnComplete(!deleteOnComplete)}
            data-testid="toggle-delete-on-complete-btn"
            className={`sleep-press rounded-full border px-3 py-1 text-xs ${
              deleteOnComplete
                ? isNight
                  ? "border-[#4A3D28] bg-[#241E15] text-[#F5E1BE]"
                  : "border-[#E9D9B8] bg-[#FDF7E8] text-[#5B451D]"
                : isNight
                  ? "border-[#2D323B] bg-[#14171C] text-[#CFCAC2]"
                  : "border-[#E4E0D6] bg-[#FAF9F5] text-[#4A463F]"
            }`}
          >
            完成方式：{deleteOnComplete ? "划掉后自动删除" : "先划掉保留（可手动删）"}
          </button>

          <div className="flex items-center gap-3">
            {reviewCount > 0 && (
              <span
                data-testid="ddl-needs-review-count"
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  isNight ? "bg-[#2B2316] text-[#F5DFAF]" : "bg-[#FDF6E7] text-[#6E4D12]"
                }`}
              >
                待核对 {reviewCount} 项
              </span>
            )}
            {completedCount > 0 && (
              <button
                type="button"
                onClick={() => onClearCompleted()}
                data-testid="clear-completed-ddl-btn"
                className={`sleep-press-subtle text-xs underline underline-offset-2 ${mutedText}`}
              >
                清除已划掉 ({completedCount})
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Quick Add Form with Date + Time Picker */}
      <form
        onSubmit={handleQuickAdd}
        className={`rounded-2xl border p-3.5 ${cardBase}`}
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="记一条近期 DDL 或小任务..."
            data-testid="quick-add-ddl-input"
            className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none transition ${inputBase}`}
          />
          <button
            type="submit"
            disabled={busy || !newTitle.trim()}
            data-testid="quick-add-ddl-submit"
            className={`sleep-press inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium disabled:opacity-40 ${
              isNight ? "bg-[#3C6E4D] text-white" : "bg-[#2F5E40] text-white"
            }`}
          >
            <Plus className="h-4 w-4" />
            <span>添加</span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className={mutedText}>截止：</span>
          {[
            { offset: 0 as const, text: "今天" },
            { offset: 1 as const, text: "明天" },
            { offset: 2 as const, text: "后天" },
          ].map((opt) => {
            const targetKey = addDaysDateKey(todayKey, opt.offset);
            const active = !undatedNew && dueDateStr === targetKey;
            return (
              <button
                key={opt.offset}
                type="button"
                onClick={() => setQuickOffset(opt.offset)}
                className={`sleep-press rounded-full px-2.5 py-0.5 ${
                  active
                    ? isNight
                      ? "bg-[#2B323D] text-[#EFECE6] font-medium"
                      : "bg-[#EAE5DA] text-[#1C1B18] font-medium"
                    : mutedText
                }`}
              >
                {opt.text}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              triggerTactileFeedback("light");
              setUndatedNew((v) => !v);
            }}
            className={`sleep-press rounded-full px-2.5 py-0.5 ${
              undatedNew
                ? isNight
                  ? "bg-[#2B323D] text-[#EFECE6] font-medium"
                  : "bg-[#EAE5DA] text-[#1C1B18] font-medium"
                : mutedText
            }`}
          >
            暂不定时间
          </button>
        </div>

        {!undatedNew && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input
              type="date"
              aria-label="截止日期"
              value={dueDateStr}
              onChange={(e) => setDueDateStr(e.target.value)}
              className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs outline-none ${inputBase}`}
            />
            <input
              type="time"
              aria-label="截止时间"
              value={dueTimeStr}
              onChange={(e) => setDueTimeStr(e.target.value)}
              className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs outline-none ${inputBase}`}
            />
          </div>
        )}
      </form>

      {/* 8 Strictly Disjoint Sections */}
      {visibleSections.length === 0 ? (
        <div className={`rounded-2xl border p-6 text-center text-sm ${cardBase} ${mutedText}`}>
          近期没有待办 DDL，可以轻松去休息了。
        </div>
      ) : (
        visibleSections.map((section) => {
          const isReviewSection = section.key === "needsReview";
          return (
            <section
              key={section.key}
              data-testid={`ddl-section-${section.key}`}
              className="space-y-2"
            >
              <h3 className={`px-1 text-xs font-medium ${mutedText}`}>
                {section.label} ({section.items.length})
              </h3>
              <div className="space-y-2">
                {section.items.map((item) => {
                  const scheduledNow = isScheduledForToday(item, todayKey);
                  const itemNeedsReview = needsReview(item);
                  const kindBadge = getKindBadge(item);
                  const details = reviewDetails(item);
                  const isParked = Boolean(
                    !item.completed &&
                      ((tonightCycleDate && item.parkedFromCycleDate === tonightCycleDate) ||
                        item.parkedForMorningDate),
                  );
                  const editorVisible = isReviewEditorOpen(item, isReviewSection);

                  return (
                    <div
                      key={item.id}
                      data-testid={`ddl-row-${item.id}`}
                      className={`rounded-2xl border p-3.5 transition ${cardBase} ${
                        item.completed ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => onToggleDdl(item.id)}
                          aria-label={`标记完成：${item.title}`}
                          data-testid={`ddl-toggle-${item.id}`}
                          className="sleep-press -m-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                        >
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${
                              item.completed
                                ? "sleep-check-pop border-[#4E7A5B] bg-[#4E7A5B] text-white"
                                : isNight
                                  ? "border-[#4A505E] hover:border-[#7EA98C]"
                                  : "border-[#C5BFB4] hover:border-[#4E7A5B]"
                            }`}
                          >
                            {item.completed && <Check className="h-3 w-3" />}
                          </span>
                        </button>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium leading-snug break-words ${
                              item.completed ? "line-through" : ""
                            }`}
                          >
                            {item.title || "导入事项待核对"}
                          </p>
                          <div
                            className={`mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] ${mutedText}`}
                          >
                            <span
                              className={`rounded-md px-1.5 py-0.5 ${
                                isNight ? "bg-[#252932]" : "bg-[#F3EFE6]"
                              }`}
                            >
                              {SOURCE_LABELS[item.source] || "校园"}
                            </span>

                            {kindBadge && (
                              <span
                                className={`rounded-md px-1.5 py-0.5 font-medium ${
                                  item.kind === "exam"
                                    ? isNight
                                      ? "bg-[#312617] text-[#F5DFAF]"
                                      : "bg-[#FDF5E1] text-[#6E4D12]"
                                    : isNight
                                      ? "bg-[#1C2C38] text-[#BBDDF7]"
                                      : "bg-[#EAF3FA] text-[#225073]"
                                }`}
                              >
                                {kindBadge}
                              </span>
                            )}

                            <span>
                              {isRangedCampusItem(item)
                                ? details.timeLabel
                                : item.dueAt
                                  ? formatDueRelativeLabel(item.dueAt)
                                  : "时间待确认"}
                            </span>

                            {item.location && (
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="h-3 w-3 shrink-0 opacity-75" />
                                <span>{item.location}</span>
                              </span>
                            )}

                            {scheduledNow && !item.completed && !itemNeedsReview && (
                              <span
                                className={`rounded-md px-1.5 py-0.5 font-medium ${
                                  isNight
                                    ? "bg-[#1A3528] text-[#BBF7D0]"
                                    : "bg-[#DCFCE7] text-[#166534]"
                                }`}
                              >
                                已排进今天
                              </span>
                            )}

                            {isParked && (
                              <span
                                data-testid={`ddl-parked-badge-${item.id}`}
                                className={`rounded-md px-1.5 py-0.5 font-medium ${
                                  isNight
                                    ? "bg-[#29241B] text-[#F5D6B8]"
                                    : "bg-[#FAF0E0] text-[#6C4F20]"
                                }`}
                              >
                                已暂存到明早
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {!item.completed && !itemNeedsReview && (
                            <button
                              type="button"
                              onClick={() => onScheduleToday(item.id, !scheduledNow)}
                              data-testid={`ddl-schedule-today-${item.id}`}
                              className={`sleep-press rounded-lg border px-2 py-1 text-[11px] ${
                                scheduledNow
                                  ? isNight
                                    ? "border-[#3C6E4D] bg-[#1A3528] text-[#C4F0D2]"
                                    : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A]"
                                  : isNight
                                    ? "border-[#303540] text-[#D8D4CC] hover:bg-[#242830]"
                                    : "border-[#E3DFD6] text-[#4A463F] hover:bg-[#F5F2EA]"
                              }`}
                            >
                              {scheduledNow ? "取消今日安排" : "排到今天"}
                            </button>
                          )}

                          {(item.campusItem || itemNeedsReview) && !item.completed && onReviewImport && (
                            <button
                              type="button"
                              onClick={() => toggleReviewEditor(item, isReviewSection)}
                              aria-label={`核对或修改 ${item.title}`}
                              data-testid={`ddl-review-toggle-${item.id}`}
                              className={`sleep-press rounded-lg border px-2 py-1 text-[11px] ${
                                isNight
                                  ? "border-[#303540] text-[#D8D4CC] hover:bg-[#242830]"
                                  : "border-[#E3DFD6] text-[#4A463F] hover:bg-[#F5F2EA]"
                              }`}
                            >
                              {itemNeedsReview ? (
                                editorVisible ? "收起核对" : "核对"
                              ) : (
                                <Pencil className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onDeleteDdl(item.id)}
                            aria-label={`删除 ${item.title}`}
                            data-testid={`ddl-delete-${item.id}`}
                            className={`sleep-press rounded-lg p-1.5 ${mutedText} hover:text-[#8C3B28]`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {editorVisible && onReviewImport && !item.completed && (
                        <ImportedReviewEditor
                          item={item}
                          theme={theme}
                          onConfirm={onReviewImport}
                          onHide={async (id) => {
                            if (onHideCampus) {
                              await onHideCampus(id);
                            } else {
                              await onDeleteDdl(id);
                            }
                          }}
                          onClose={() => {
                            if (isReviewSection) {
                              setCollapsedReviewIds((cur) => ({ ...cur, [item.id]: true }));
                            } else {
                              setExpandedEditorIds((cur) => ({ ...cur, [item.id]: false }));
                            }
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
