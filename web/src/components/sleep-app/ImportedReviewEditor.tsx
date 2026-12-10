"use client";

import { useState } from "react";
import { Check, EyeOff } from "lucide-react";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import {
  combineShanghaiDateTimeToIso,
  isRangedCampusItem,
  reviewDetails,
  toShanghaiDateInput,
  toShanghaiTimeInput,
} from "@/lib/sleep-app/import-review";
import type { AppDdlItem, AppTheme, ReviewImportPatch } from "@/lib/sleep-app/types";

interface ImportedReviewEditorProps {
  item: AppDdlItem;
  theme: AppTheme;
  onConfirm: (id: string, patch: ReviewImportPatch) => Promise<{ ok: boolean; error?: string }>;
  onHide: (id: string) => Promise<void>;
  onClose?: () => void;
}

export function ImportedReviewEditor({
  item,
  theme,
  onConfirm,
  onHide,
  onClose,
}: ImportedReviewEditorProps) {
  const ranged = isRangedCampusItem(item);
  const details = reviewDetails(item);

  const initialStartIso = ranged ? item.startsAt || item.dueAt : item.dueAt;
  const [title, setTitle] = useState(item.title || "");
  const [courseOrGroup, setCourseOrGroup] = useState(item.courseOrGroup || "");
  const [location, setLocation] = useState(item.location || "");
  const [dateStr, setDateStr] = useState(toShanghaiDateInput(initialStartIso, item.eventDate));
  const [timeStr, setTimeStr] = useState(
    toShanghaiTimeInput(initialStartIso) || (ranged ? "08:00" : "23:59"),
  );
  const [endDateStr, setEndDateStr] = useState(
    toShanghaiDateInput(item.endsAt, item.eventDate) ||
      toShanghaiDateInput(initialStartIso, item.eventDate),
  );
  const [endTimeStr, setEndTimeStr] = useState(toShanghaiTimeInput(item.endsAt) || "10:00");
  const [clearDue, setClearDue] = useState(!ranged && !initialStartIso);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isNight = theme === "night";
  const boxStyle = isNight
    ? "border-[#4A3D28] bg-[#16191F] text-[#EFECE6]"
    : "border-[#E6D6B8] bg-[#FCF9F1] text-[#1C1B18]";
  const inputStyle = isNight
    ? "border-[#303540] bg-[#111419] text-[#EFECE6] placeholder:text-[#747068]"
    : "border-[#E3DFD6] bg-white text-[#1C1B18] placeholder:text-[#9A948A]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const handleConfirm = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("请填写具体事项名称后再确认加入日程");
      return;
    }

    const patch: ReviewImportPatch = {
      title: cleanTitle,
      courseOrGroup: courseOrGroup.trim() || undefined,
      location: location.trim(),
    };

    if (clearDue) {
      patch.clearDue = true;
    } else if (ranged) {
      const startIso = combineShanghaiDateTimeToIso(dateStr, timeStr);
      const endIso = combineShanghaiDateTimeToIso(endDateStr || dateStr, endTimeStr);
      if (!startIso) {
        setError("请补全开始日期与开始时间（北京时间）");
        return;
      }
      if (endIso && Date.parse(endIso) <= Date.parse(startIso)) {
        setError("结束时间需要晚于开始时间");
        return;
      }
      patch.startsAt = startIso;
      patch.dueAt = startIso;
      if (endIso) {
        patch.endsAt = endIso;
      }
    } else if (dateStr.trim()) {
      const dueIso = combineShanghaiDateTimeToIso(dateStr, timeStr || "23:59");
      if (!dueIso) {
        setError("请填写有效的截止日期与时间（北京时间）");
        return;
      }
      patch.dueAt = dueIso;
    } else {
      patch.clearDue = true;
    }

    triggerTactileFeedback("medium");
    setBusy(true);
    setError(null);
    try {
      const res = await onConfirm(item.id, patch);
      if (res.ok) {
        onClose?.();
      } else {
        setError(res.error || "核对保存未完成，请重试");
      }
    } catch {
      setError("核对保存未完成，请重试");
    } finally {
      setBusy(false);
    }
  };

  const handleHide = async () => {
    triggerTactileFeedback("soft");
    setBusy(true);
    setError(null);
    try {
      await onHide(item.id);
      onClose?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid={`review-editor-${item.id}`}
      className={`sleep-detail-fade mt-2.5 space-y-2.5 rounded-xl border p-3 text-xs ${boxStyle}`}
    >
      <div className="space-y-0.5">
        <p className="font-medium">请对照校园原页面核对，确认前不触发本地提醒或影响晚间节奏</p>
        <p className={`text-[11px] leading-relaxed ${mutedText}`}>{details.summaryLine}</p>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className={mutedText}>事项名称</span>
          <input
            type="text"
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="填写准确名称"
            data-testid={`review-title-input-${item.id}`}
            className={`w-full min-w-0 rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputStyle}`}
          />
        </label>

        <label className="block space-y-1">
          <span className={mutedText}>课程 / 分组</span>
          <input
            type="text"
            maxLength={64}
            value={courseOrGroup}
            onChange={(e) => setCourseOrGroup(e.target.value)}
            placeholder="例如：高等数学 / 体育馆"
            className={`w-full min-w-0 rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputStyle}`}
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className={mutedText}>地点（可选）</span>
        <input
          type="text"
          maxLength={120}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="例如：东中院 1-101 / 霍英东体育中心"
          className={`w-full min-w-0 rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputStyle}`}
        />
      </label>

      {!clearDue && (
        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className={mutedText}>
              {ranged ? (item.kind === "exam" ? "考试日期" : "预约日期") : "截止日期"}
            </span>
            <input
              type="date"
              value={dateStr}
              onChange={(e) => {
                setDateStr(e.target.value);
                if (ranged && !endDateStr) setEndDateStr(e.target.value);
              }}
              className={`w-full min-w-0 rounded-lg border px-2 py-1.5 text-xs outline-none ${inputStyle}`}
            />
          </label>
          <label className="block space-y-1">
            <span className={mutedText}>{ranged ? "开始时间" : "截止时间"}</span>
            <input
              type="time"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              className={`w-full min-w-0 rounded-lg border px-2 py-1.5 text-xs outline-none ${inputStyle}`}
            />
          </label>
        </div>
      )}

      {ranged && !clearDue && (
        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className={mutedText}>结束日期</span>
            <input
              type="date"
              value={endDateStr}
              onChange={(e) => setEndDateStr(e.target.value)}
              className={`w-full min-w-0 rounded-lg border px-2 py-1.5 text-xs outline-none ${inputStyle}`}
            />
          </label>
          <label className="block space-y-1">
            <span className={mutedText}>结束时间</span>
            <input
              type="time"
              value={endTimeStr}
              onChange={(e) => setEndTimeStr(e.target.value)}
              className={`w-full min-w-0 rounded-lg border px-2 py-1.5 text-xs outline-none ${inputStyle}`}
            />
          </label>
        </div>
      )}

      {!ranged && (
        <label className={`inline-flex cursor-pointer items-center gap-1.5 text-[11px] ${mutedText}`}>
          <input
            type="checkbox"
            checked={clearDue}
            onChange={(e) => setClearDue(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[#2F5E40]"
          />
          <span>暂未确定具体截止时间（放入时间待确认）</span>
        </label>
      )}

      {error && (
        <p
          role="alert"
          className={`text-[11px] font-medium ${isNight ? "text-[#F3C6BA]" : "text-[#8C3B28]"}`}
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          disabled={busy}
          onClick={handleConfirm}
          data-testid={`review-confirm-${item.id}`}
          className={`sleep-press inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 ${
            isNight ? "bg-[#3C6E4D] hover:bg-[#477F5A]" : "bg-[#2F5E40] hover:bg-[#264E35]"
          }`}
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{busy ? "保存中..." : "确认无误并加入日程"}</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={handleHide}
          data-testid={`review-hide-${item.id}`}
          className={`sleep-press inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs ${
            isNight
              ? "border-[#303540] bg-[#1B1E24] text-[#CFCAC2] hover:bg-[#242830]"
              : "border-[#E3DFD6] bg-white text-[#4A463F] hover:bg-[#F5F2EA]"
          }`}
        >
          <EyeOff className="h-3.5 w-3.5 shrink-0" />
          <span>忽略隐藏</span>
        </button>

        {onClose && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              triggerTactileFeedback("soft");
              onClose();
            }}
            className={`sleep-press-subtle px-2 py-1 text-xs underline underline-offset-2 ${mutedText}`}
          >
            收起
          </button>
        )}
      </div>
    </div>
  );
}
