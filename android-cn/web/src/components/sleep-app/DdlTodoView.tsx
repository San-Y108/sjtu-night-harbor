"use client";

import { useEffect, useMemo, useState } from "react";
import {ImportedReviewEditor} from "./ImportedReviewEditor";
import {imported,needsReview,itemLabel,displayTitle,importedTime,examWeekEnabled} from "@/lib/sleep-app/import-review";
import { Check, Download, Plus, Trash2 } from "lucide-react";
import { formatDueRelativeLabel } from "@/lib/sleep-app/copy-engine";
import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import { groupDdlItems } from "@/lib/sleep-app/ddl-sections";
import type { AppDdlItem, AppTheme, DdlSource, ReviewDetails } from "@/lib/sleep-app/types";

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
  onReviewImported:(id:string,details:ReviewDetails)=>Promise<{ok:boolean;error?:string}>;
  onSetDue: (id: string, dueAt: string) => Promise<void>;
  onOpenImport: () => void;
}

const SOURCE_LABELS: Record<DdlSource, string> = {
  canvas: "Canvas",
  apple: "苹果",
  xiaomi: "小米",
  huawei: "华为",
  manual: "手动",
  chaoxing: "学习通",
  sjtu: "交大",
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
  onReviewImported,
  onSetDue,
  onOpenImport,
}: DdlTodoViewProps) {
  const [newTitle, setNewTitle] = useState("");
  const [dueDate, setDueDate] = useState(() => getShanghaiDateStr(new Date(Date.now() + 86_400_000)));
  const [dueTime, setDueTime] = useState("23:59");
  const [busy, setBusy] = useState(false);
  const [editingTime, setEditingTime] = useState<string | null>(null);
  const [reviewEditing,setReviewEditing]=useState<string|null>(null);
  const [confirmedDate, setConfirmedDate] = useState(() => getShanghaiDateStr(new Date()));
  const [confirmedTime, setConfirmedTime] = useState("23:59");
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setClock(new Date()), 60_000); return () => clearInterval(timer); }, []);

  const isNight = theme === "night";
  const cardBase = isNight
    ? "border-[#282C35] bg-[#1B1E24] text-[#EFECE6]"
    : "border-[#E7E3DA] bg-white text-[#1C1B18]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const visibleItems=ddlItems.filter(i=>!i.campusItem||needsReview(i)||i.completed||!i.endsAt||Date.parse(i.endsAt)>=clock.getTime());
  const sections = useMemo(() => groupDdlItems(visibleItems, clock), [ddlItems, clock]);

  const completedCount = ddlItems.filter((i) => i.completed).length;

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    setBusy(true);
    try {
      await onAddDdl({
        title,
        dueAt: new Date(`${dueDate}T${dueTime}:00+08:00`).toISOString(),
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
            <h2 className="text-base font-semibold">待办</h2>
            <p className={`text-xs ${mutedText}`}>
              点圆圈划掉已完成项；可选择直接删掉或留着看成果
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenImport}
            data-testid="open-import-ddl-btn"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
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
            className={`rounded-full border px-3 py-1 text-xs transition ${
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
              className={`text-xs underline underline-offset-2 ${mutedText}`}
            >
              清除已划掉 ({completedCount})
            </button>
          )}
        </div>
      </section>

      {(window as any).WananNative&&<button className="text-xs underline underline-offset-4 opacity-70" onClick={()=>(window as any).WananNative.openCampusConnections?.()} data-testid="todo-campus-connect">连接考试、预约和学习通</button>}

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
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium transition disabled:opacity-40 ${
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
              onClick={() => setDueDate(getShanghaiDateStr(new Date(Date.now() + opt.offset * 86_400_000)))}
              className={`rounded-full px-2.5 py-0.5 transition ${
                dueDate === getShanghaiDateStr(new Date(Date.now() + opt.offset * 86_400_000))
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
        <div className="mt-2 flex min-w-0 items-center gap-2">
          <label className={`min-w-0 flex-1 text-xs ${mutedText}`}>日期
            <input type="date" required value={dueDate} onChange={e => setDueDate(e.target.value)} data-testid="quick-add-ddl-date" className={`mt-1 block w-full min-w-0 rounded-lg border px-2 py-1.5 ${isNight ? "border-[#303540] bg-[#12151A]" : "border-[#E3DFD6] bg-white"}`} />
          </label>
          <label className={`min-w-0 flex-1 text-xs ${mutedText}`}>时间
            <input type="time" required value={dueTime} onChange={e => setDueTime(e.target.value)} data-testid="quick-add-ddl-time" className={`mt-1 block w-full min-w-0 rounded-lg border px-2 py-1.5 ${isNight ? "border-[#303540] bg-[#12151A]" : "border-[#E3DFD6] bg-white"}`} />
          </label>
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
                    disabled={item.patternItem||needsReview(item)}
                    onClick={() => onToggleDdl(item.id)}
                    aria-label={`标记完成：${item.title}`}
                    data-testid={`ddl-toggle-${item.id}`}
                    className="-m-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${
                        item.completed
                          ? "border-[#4E7A5B] bg-[#4E7A5B] text-white"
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
                      {itemLabel(item)&&<span className="mr-1.5 inline-block rounded border border-current/20 px-1.5 py-0.5 text-[11px] no-underline" data-testid={'kind-'+item.id}>{itemLabel(item)}</span>}{displayTitle(item)}
                    </p>
                    <div className={`mt-1 flex flex-wrap items-center gap-2 text-[11px] ${mutedText}`}>
                      <span
                        className={`rounded-md px-1.5 py-0.5 ${
                          isNight ? "bg-[#252932]" : "bg-[#F3EFE6]"
                        }`}
                      >
                        {item.kind==="exam"?"学在交大／教务":item.kind==="reservation"?"交大场馆":SOURCE_LABELS[item.source]}
                      </span>
                      <span className="break-words">{imported(item)?importedTime(item):formatDueRelativeLabel(item.dueAt)}</span>
                      {item.location&&<span>{item.location}</span>}
                      {needsReview(item)?<span>内容与时间待核对</span>:imported(item)&&<span>已核对</span>}
                      {item.kind==='exam'&&!needsReview(item)&&<span>{examWeekEnabled()?'考试提前一周提醒':'考试一周提醒已关闭'}</span>}
                      {item.sourceMissing&&<span>来源暂未返回，保留记录</span>}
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
                    {!imported(item)&&!item.campusItem&&!item.dueAt&&!item.completed&&(
                      editingTime===item.id?<div className="mt-2 flex flex-wrap items-center gap-2">
                        <input aria-label="确认截止日期" type="date" value={confirmedDate} onChange={e=>setConfirmedDate(e.target.value)} className="min-w-0 max-w-full rounded border bg-transparent px-1 py-1 text-xs"/>
                        <input aria-label="确认截止时间" type="time" value={confirmedTime} onChange={e=>setConfirmedTime(e.target.value)} className="min-w-0 max-w-full rounded border bg-transparent px-1 py-1 text-xs"/>
                        <button type="button" disabled={busy||!confirmedDate||!confirmedTime} className="rounded border px-2 py-1 text-xs" onClick={async()=>{
                          setBusy(true);try{await onSetDue(item.id,new Date(`${confirmedDate}T${confirmedTime}:00+08:00`).toISOString());setEditingTime(null);}finally{setBusy(false);}
                        }}>保存时间</button>
                        <button type="button" className="text-xs underline" onClick={()=>setEditingTime(null)}>取消</button>
                      </div>:<button type="button" className="mt-2 text-xs underline underline-offset-4" onClick={()=>setEditingTime(item.id)}>确认截止时间</button>
                    )}
                    {imported(item)&&(reviewEditing===item.id?<ImportedReviewEditor key={item.id+item.reviewSource} item={item} onSave={onReviewImported} onClose={()=>setReviewEditing(null)}/>:<div className="mt-2 flex flex-wrap gap-x-3 gap-y-2 text-xs">
                      <button type="button" onClick={()=>setReviewEditing(item.id)} data-testid={'review-'+item.id} className="underline underline-offset-4">{needsReview(item)?'核对内容与时间':'修改内容与时间'}</button>
                      {(window as any).WananNative?.openCampusSource&&<button type="button" onClick={()=>(window as any).WananNative.openCampusSource(item.source==='chaoxing'?'chaoxing':item.kind==='exam'?'exams':'venues')} className="underline underline-offset-4 opacity-75">查看官方记录</button>}
                    </div>)}
                  </div>

                  <div className="flex max-w-[42%] shrink-0 flex-wrap items-center justify-end gap-1">
                    {item.patternItem?<button type="button" className="rounded-lg border px-2 py-1 text-[11px]" onClick={()=>(window as any).WananNative?.configureCampusTerm?.()}>确认教学周</button>:!item.completed&&!needsReview(item) && (
                      <button
                        type="button"
                        onClick={() => onScheduleToday(item.id)}
                        aria-pressed={item.scheduledToday}
                        aria-label={`${item.scheduledToday ? "撤销排到今天" : "排到今天"}：${item.title}`}
                        data-testid={`ddl-schedule-${item.id}`}
                        className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                          isNight
                            ? "border-[#303540] text-[#D8D4CC] hover:bg-[#242830]"
                            : "border-[#E3DFD6] text-[#4A463F] hover:bg-[#F5F2EA]"
                        }`}
                      >
                        {item.scheduledToday ? "已排到今天 · 撤销" : "排到今天"}
                      </button>
                    )}


                    <button
                      type="button"
                      onClick={() => onDeleteDdl(item.id)}
                      aria-label={`删除 ${item.title}`}
                      data-testid={`ddl-delete-${item.id}`}
                      className={`rounded-lg p-1.5 transition ${mutedText} hover:text-[#8C3B28]`}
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
