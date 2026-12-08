"use client";

import { useState } from "react";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import type { AppTheme } from "@/lib/sleep-app/types";
import { TactileSheetFrame } from "./TactileSheetFrame";

interface ImportDdlModalProps {
  open: boolean;
  theme: AppTheme;
  onClose: () => void;
  onImport: (payload: {
    source: "canvas_token" | "canvas_ics" | "apple" | "xiaomi" | "huawei";
    token?: string;
    icsUrl?: string;
    rawIcsText?: string;
    text?: string;
    dryRun?: boolean;
  }) => Promise<{ ok: boolean; message?: string; error?: string }>;
}

type ImportTab = "canvas" | "apple" | "xiaomi" | "huawei";

const CANVAS_SAMPLE_ICS = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:sjtu-canvas-sample-01
SUMMARY:软件工程第 3 次迭代报告提交 [CS3312]
DTSTART:20261207T150000Z
DTEND:20261207T155900Z
END:VEVENT
BEGIN:VEVENT
UID:sjtu-canvas-sample-02
SUMMARY:数字图像处理实验三 [EE3402]
DTSTART:20261209T140000Z
DTEND:20261209T140000Z
END:VEVENT
END:VCALENDAR`;

const ECOSYSTEM_SAMPLES: Record<"apple" | "xiaomi" | "huawei", string> = {
  apple: `[ ] 明天 16:00 把实验室仪器登记表发给助教\n[ ] 后天 去图书馆还《线性控制理论》`,
  xiaomi: `[ ] 今天 20:30 核对小米笔记里的组会汇报提纲\n[ ] 周五 18:00 交体育课体测预约确认`,
  huawei: `[ ] 明天 19:00 整理华为备忘录里的期末复习章节清单\n[ ] 12月10日 提交大创中期汇报 PPT`,
};

export function ImportDdlModal({
  open,
  theme,
  onClose,
  onImport,
}: ImportDdlModalProps) {
  const [tab, setTab] = useState<ImportTab>("canvas");
  const [canvasMode, setCanvasMode] = useState<"ics" | "token">("ics");
  const [canvasIcsUrl, setCanvasIcsUrl] = useState("");
  const [canvasRawIcs, setCanvasRawIcs] = useState("");
  const [canvasToken, setCanvasToken] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem("nh_sjtu_canvas_token") || "";
    } catch {
      return "";
    }
  });
  const [ecoText, setEcoText] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const isNight = theme === "night";
  const secondaryBtnStyle = isNight
    ? "border-[#2B303A] bg-[#181B21] text-[#EFECE6]"
    : "border-[#E5E1D8] bg-white text-[#1C1B18]";
  const inputStyle = isNight
    ? "border-[#303540] bg-[#12151A] text-[#EFECE6] placeholder:text-[#747068]"
    : "border-[#E3DFD6] bg-[#FAF9F5] text-[#1C1B18] placeholder:text-[#9A948A]";
  const mutedText = isNight ? "text-[#9D9890]" : "text-[#6E6A63]";

  const handleSubmit = async (dryRun = false) => {
    triggerTactileFeedback("light");
    setLoading(true);
    setFeedback(null);
    setIsError(false);
    try {
      if (tab === "canvas") {
        if (canvasMode === "token") {
          try {
            window.localStorage.setItem("nh_sjtu_canvas_token", canvasToken.trim());
          } catch {
            // Ignore
          }
          const res = await onImport({
            source: "canvas_token",
            token: canvasToken.trim(),
            dryRun,
          });
          setFeedback(res.message || res.error || "完成");
          setIsError(!res.ok);
        } else {
          const res = await onImport({
            source: "canvas_ics",
            icsUrl: canvasIcsUrl.trim() || undefined,
            rawIcsText: canvasRawIcs.trim() || undefined,
          });
          setFeedback(res.message || res.error || "完成");
          setIsError(!res.ok);
        }
      } else {
        const res = await onImport({
          source: tab,
          text: ecoText,
        });
        setFeedback(res.message || res.error || "完成");
        setIsError(!res.ok);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <TactileSheetFrame
      open={open}
      theme={theme}
      onClose={onClose}
      testId="import-ddl-modal"
      ariaLabelledBy="import-ddl-modal-title"
      closeLabel="关闭"
      header={
        <h3 id="import-ddl-modal-title" className="text-base font-semibold">
          导入 DDL 与日历待办
        </h3>
      }
    >
        <div className="mt-1 grid grid-cols-4 gap-1.5 text-xs">
          {(
            [
              { id: "canvas", label: "交大 Canvas" },
              { id: "apple", label: "苹果" },
              { id: "xiaomi", label: "小米" },
              { id: "huawei", label: "华为" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                triggerTactileFeedback("light");
                setTab(t.id);
                setFeedback(null);
              }}
              className={`sleep-press rounded-xl border py-2 font-medium ${
                tab === t.id
                  ? isNight
                    ? "border-[#5D8A6B] bg-[#1A3528] text-[#C4F0D2]"
                    : "border-[#4B7958] bg-[#E8F4EB] text-[#1C472A]"
                  : isNight
                    ? "border-[#2D323C] bg-[#14171C] text-[#BDB8AF]"
                    : "border-[#E5E1D8] bg-[#FAF9F5] text-[#5B554C]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "canvas" ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  triggerTactileFeedback("light");
                  setCanvasMode("ics");
                }}
                className={`sleep-press rounded-lg px-2.5 py-1 ${
                  canvasMode === "ics"
                    ? isNight
                      ? "bg-[#2A2F3A] text-white"
                      : "bg-[#EAE5DA] text-[#1C1B18] font-medium"
                    : mutedText
                }`}
              >
                日历订阅链接 / .ics 文本
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerTactileFeedback("light");
                  setCanvasMode("token");
                }}
                className={`sleep-press rounded-lg px-2.5 py-1 ${
                  canvasMode === "token"
                    ? isNight
                      ? "bg-[#2A2F3A] text-white"
                      : "bg-[#EAE5DA] text-[#1C1B18] font-medium"
                    : mutedText
                }`}
              >
                oc.sjtu.edu.cn Token 直连
              </button>
            </div>

            {canvasMode === "ics" ? (
              <div className="space-y-2">
                <p className={`text-xs ${mutedText}`}>
                  在 oc.sjtu.edu.cn 右下角「日历订阅」复制 .ics 链接，或直接填入测试日历文本：
                </p>
                <input
                  type="url"
                  value={canvasIcsUrl}
                  onChange={(e) => setCanvasIcsUrl(e.target.value)}
                  placeholder="https://oc.sjtu.edu.cn/feeds/calendars/user_xxx.ics"
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputStyle}`}
                />
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] ${mutedText}`}>或直接粘贴 .ics 内容：</span>
                  <button
                    type="button"
                    onClick={() => {
                      triggerTactileFeedback("light");
                      setCanvasRawIcs(CANVAS_SAMPLE_ICS);
                    }}
                    data-testid="fill-canvas-sample-btn"
                    className="sleep-press-subtle text-[11px] underline underline-offset-2 opacity-80"
                  >
                    填入交大示例日历
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={canvasRawIcs}
                  onChange={(e) => setCanvasRawIcs(e.target.value)}
                  placeholder="BEGIN:VCALENDAR..."
                  className={`w-full rounded-xl border p-2.5 text-xs outline-none ${inputStyle}`}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <p className={`text-xs ${mutedText}`}>
                  在 oc.sjtu.edu.cn「账号 - 设置 - 已批准的集成」生成访问令牌。令牌仅保存在你当前浏览器，不会写进服务器。
                </p>
                <input
                  type="password"
                  value={canvasToken}
                  onChange={(e) => setCanvasToken(e.target.value)}
                  placeholder="粘贴你的 Canvas API Token..."
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputStyle}`}
                />
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className={`min-w-0 break-words text-xs ${mutedText}`}>
                {tab === "apple" && "支持苹果提醒事项清单、iOS 快捷指令 JSON 或 .ics 日历文本"}
                {tab === "xiaomi" && "支持小米待办 / 笔记勾选清单，或小米日历 .ics 文本"}
                {tab === "huawei" && "支持华为备忘录待办清单，或华为日历 .ics 文本"}
              </p>
              <button
                type="button"
                onClick={() => {
                  triggerTactileFeedback("light");
                  setEcoText(ECOSYSTEM_SAMPLES[tab]);
                }}
                data-testid="fill-eco-sample-btn"
                className="sleep-press-subtle shrink-0 text-[11px] underline underline-offset-2 opacity-80"
              >
                填入示例
              </button>
            </div>
            <textarea
              rows={5}
              value={ecoText}
              onChange={(e) => setEcoText(e.target.value)}
              placeholder="[ ] 明天 18:00 完成待办..."
              data-testid="eco-import-textarea"
              className={`w-full rounded-xl border p-3 text-xs outline-none ${inputStyle}`}
            />
          </div>
        )}

        {feedback && (
          <div
            data-testid="import-feedback-banner"
            className={`mt-3 rounded-xl border px-3 py-2 text-xs break-words ${
              isError
                ? isNight
                  ? "border-[#5A342B] bg-[#2B1B18] text-[#F3C6BA]"
                  : "border-[#E5B8A8] bg-[#FDF3EF] text-[#8C3B28]"
                : isNight
                  ? "border-[#29533E] bg-[#1A3528] text-[#BBF7D0]"
                  : "border-[#BBF7D0] bg-[#DCFCE7] text-[#14532D]"
            }`}
          >
            {feedback}
          </div>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          {tab === "canvas" && canvasMode === "token" && (
            <button
              type="button"
              disabled={loading || !canvasToken.trim()}
              onClick={() => handleSubmit(true)}
              className={`sleep-press rounded-xl border px-3 py-2 text-xs font-medium ${secondaryBtnStyle}`}
            >
              仅测试连接
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSubmit(false)}
            data-testid="submit-import-ddl-btn"
            className={`sleep-press rounded-xl px-4 py-2 text-xs font-medium text-white disabled:opacity-50 ${
              isNight ? "bg-[#3C6E4D]" : "bg-[#2F5E40]"
            }`}
          >
            {loading ? "正在读取..." : "确认导入到 DDL"}
          </button>
        </div>
    </TactileSheetFrame>
  );
}
