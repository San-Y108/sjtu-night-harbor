"use client";

import { useMemo, useState } from "react";
import { Check, Download, Plus, Trash2 } from "lucide-react";
import { formatDueRelativeLabel } from "@/lib/sleep-app/copy-engine";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import type { AppDdlItem, AppTheme, DdlSource } from "@/lib/sleep-app/types";

interface DdlTodoViewProps {
  theme: AppTheme;
  ddlItems: AppDdlItem[];
  deleteOnComplete: boolean;
  onToggleDeleteOnComplete: (nextVal: boolean) => Promise<void>;
  onAddDdl: (payload: { title: string; dueAt: string; courseOrGroup: string }) => Promise<void>;
  onToggleDdl: (id: string) => Promise<void>;
  onDeleteDdl: (id: string) => Promise<void>;
  onClearCompleted: () => Promise<void>;
  onScheduleToday: (id: string) => Promise<void>;
  onOpenImport: () => void;
}

const SOURCE_LABELS: Record<DdlSource, string> = {
  canvas: "Canvas",
  apple: "苹果",
  xiaomi: "小米",
  huawei: "华为",
  manual: "手动",
};

export function DdlTodoView({
  theme,
  ddlItems,
  deleteOnComplete,
  onToggleDeleteOnComplete,
  onAddDdl,
  onToggleDdl,
  onDeleteDdl,
  onClearCompleted,
  onScheduleToday,
  onOpenImport,
}: DdlTodoViewProps) {
  const [newTitle, setNewTitle] = useState("");
  const [dayOffset, setDayOffset] = useState<0 | 1 | 2>(1);
  const [busy, setBusy] = useState(false);

  const isNight = theme === "night";
  const cardBase = isNight
    ? "border-[#282C35] bg-[#1B1E24] text-[#EFECE6]"
    : "border-[#E7E3DA] bg-white text-[#1C1B18]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const sections = useMemo(() => {
    const now = new Date();
    const todayStr = getShanghaiDateStr(now);
    const todayStartMs = Date.parse(`${todayStr}T00:00:00+08:00`);

    const sorted = [...ddlItems].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return a.dueAt.localeCompare(b.dueAt);
    });

    const groups: Record<"today" | "twoDays" | "week" | "later", AppDdlItem[]> = {
      today: [],
      twoDays: [],
      week: [],
      later: [],
    };

    for (const item of sorted) {
      const dueMs = Date.parse(item.dueAt);
      const dayDiff = Math.floor((dueMs - todayStartMs) / (24 * 3600 * 1000));
      if (dayDiff <= 0) groups.today.push(item);
      else if (dayDiff <= 2) groups.twoDays.push(item);
      else if (dayDiff <= 7) groups.week.push(item);
      else groups.later.push(item);
    }

    return [
      { key: "today", label: "今天到期", items: groups.today },
      { key: "twoDays", label: "近两天", items: groups.twoDays },
      { key: "week", label: "近一周", items: groups.week },
      { key: "later", label: "更远一些", items: groups.later },
    ].filter((g) => g.items.length > 0);
  }, [ddlItems]);

  const completedCount = ddlItems.filter((i) => i.completed).length;

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    setBusy(true);
    try {
      const targetDate = getShanghaiDateStr(
        new Date(Date.now() + dayOffset * 24 * 3600 * 1000),
      );
      await onAddDdl({
        title,
        dueAt: new Date(`${targetDate}T23:59:00+08:00`).toISOString(),
        courseOrGroup: "随手记",
      });
      setNewTitle("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-w-0 space-y-3.5 pb-6" data-testid="ddl-page">
      {/* Top Toolbar */}
      <section className={`rounded-2xl border p-4 ${cardBase}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">近期 DDL 待办</h2>
            <p className={`text-xs ${mutedText}`}>
              点圆圈划掉已完成项；可选择直接删掉或留着看成果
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
      </section>

      {/* Quick Add Form */}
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
            className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none transition ${
              isNight
                ? "border-[#2F343E] bg-[#14171C] text-[#EFECE6] placeholder:text-[#747068]"
                : "border-[#E5E1D8] bg-[#FAF9F5] text-[#1C1B18] placeholder:text-[#9A948A]"
            }`}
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

        <div className="mt-2.5 flex items-center gap-1.5 text-xs">
          <span className={mutedText}>截止时间：</span>
          {[
            { offset: 0 as const, text: "今天" },
            { offset: 1 as const, text: "明天" },
            { offset: 2 as const, text: "后天" },
          ].map((opt) => (
            <button
              key={opt.offset}
              type="button"
              onClick={() => {
                triggerTactileFeedback("light");
                setDayOffset(opt.offset);
              }}
              className={`sleep-press rounded-full px-2.5 py-0.5 ${
                dayOffset === opt.offset
                  ? isNight
                    ? "bg-[#2B323D] text-[#EFECE6] font-medium"
                    : "bg-[#EAE5DA] text-[#1C1B18] font-medium"
                  : mutedText
              }`}
            >
              {opt.text}
            </button>
          ))}
        </div>
      </form>

      {/* Chronological Sections */}
      {sections.length === 0 ? (
        <div className={`rounded-2xl border p-6 text-center text-sm ${cardBase} ${mutedText}`}>
          近期没有待办 DDL，可以轻松去休息了。
        </div>
      ) : (
        sections.map((section) => (
          <section key={section.key} className="space-y-2">
            <h3 className={`px-1 text-xs font-medium ${mutedText}`}>
              {section.label} ({section.items.length})
            </h3>
            <div className="space-y-2">
              {section.items.map((item) => (
                <div
                  key={item.id}
                  data-testid={`ddl-row-${item.id}`}
                  className={`flex items-start justify-between gap-2.5 rounded-2xl border p-3.5 transition ${cardBase} ${
                    item.completed ? "opacity-60" : ""
                  }`}
                >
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
                      {item.title}
                    </p>
                    <div className={`mt-1 flex flex-wrap items-center gap-2 text-[11px] ${mutedText}`}>
                      <span
                        className={`rounded-md px-1.5 py-0.5 ${
                          isNight ? "bg-[#252932]" : "bg-[#F3EFE6]"
                        }`}
                      >
                        {SOURCE_LABELS[item.source]}
                      </span>
                      <span>{formatDueRelativeLabel(item.dueAt)}</span>
                      {item.scheduledToday && !item.completed && (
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
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {!item.completed && !item.scheduledToday && (
                      <button
                        type="button"
                        onClick={() => onScheduleToday(item.id)}
                        className={`sleep-press rounded-lg border px-2 py-1 text-[11px] ${
                          isNight
                            ? "border-[#303540] text-[#D8D4CC] hover:bg-[#242830]"
                            : "border-[#E3DFD6] text-[#4A463F] hover:bg-[#F5F2EA]"
                        }`}
                      >
                        今天先做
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
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
