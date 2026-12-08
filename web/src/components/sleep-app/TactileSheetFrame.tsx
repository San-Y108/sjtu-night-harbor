"use client";

import type { ReactNode, TouchEvent } from "react";
import { useRef, useState } from "react";
import { X } from "lucide-react";
import { triggerTactileFeedback } from "@/lib/sleep-app/haptics";
import type { AppTheme } from "@/lib/sleep-app/types";

interface TactileSheetFrameProps {
  open: boolean;
  theme: AppTheme;
  onClose: () => void;
  testId: string;
  ariaLabelledBy?: string;
  header: ReactNode;
  closeLabel?: string;
  closeTestId?: string;
  bodyClassName?: string;
  children: ReactNode;
}

const DISMISS_THRESHOLD_PX = 72;

function isInteractiveControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest("button, a, input, textarea, select"));
}

type TactileSheetFrameContentProps = Omit<TactileSheetFrameProps, "open">;

function TactileSheetFrameContent({
  theme,
  onClose,
  testId,
  ariaLabelledBy,
  header,
  closeLabel = "关闭",
  closeTestId,
  bodyClassName = "",
  children,
}: TactileSheetFrameContentProps) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef<{ y: number; x: number; locked: boolean } | null>(null);

  const isNight = theme === "night";
  const panelStyle = isNight
    ? "border-[#2B303A] bg-[#181B21] text-[#EFECE6]"
    : "border-[#E5E1D8] bg-white text-[#1C1B18]";
  const handleColor = isNight ? "bg-[#3C424F]" : "bg-[#D8D2C6]";

  const handleDragStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1 || isInteractiveControl(e.target)) {
      dragStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;
    dragStartRef.current = { y: touch.clientY, x: touch.clientX, locked: false };
  };

  const handleDragMove = (e: TouchEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dy = touch.clientY - start.y;
    const dx = touch.clientX - start.x;

    if (!start.locked) {
      if (Math.max(Math.abs(dy), Math.abs(dx)) < 6) return;
      if (dy <= 0 || Math.abs(dx) > dy) {
        dragStartRef.current = null;
        return;
      }
      start.locked = true;
      setIsDragging(true);
    }

    if (dy > 0) {
      setDragY(Math.min(dy, 360));
    } else {
      setDragY(0);
    }
  };

  const finishDrag = (e: TouchEvent<HTMLDivElement>, cancelled: boolean) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;

    const endY = e.changedTouches[0]?.clientY ?? start.y;
    const finalDy = start.locked ? Math.max(0, endY - start.y) : 0;

    setIsDragging(false);
    setDragY(0);

    if (!cancelled && finalDy > DISMISS_THRESHOLD_PX) {
      triggerTactileFeedback("soft");
      onClose();
    }
  };

  const backdropAlpha = dragY > 0 ? Math.max(0.18, 0.45 * (1 - dragY / 340)) : 0.45;

  return (
    <div
      className="sleep-sheet-backdrop fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center"
      style={{
        backgroundColor: `rgba(0, 0, 0, ${backdropAlpha.toFixed(3)})`,
        transition: isDragging ? "none" : "background-color 200ms ease-out",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      data-testid={testId}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          triggerTactileFeedback("soft");
          onClose();
        }
      }}
    >
      <div
        className="w-full max-w-[420px]"
        style={{
          transform: dragY > 0 ? `translate3d(0, ${dragY}px, 0)` : "translate3d(0, 0, 0)",
          transition: isDragging ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          className={`sleep-sheet-panel flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border shadow-xl ${panelStyle}`}
        >
          {/* Pull-down handle & draggable top header zone */}
          <div
            onTouchStart={handleDragStart}
            onTouchMove={handleDragMove}
            onTouchEnd={(e) => finishDrag(e, false)}
            onTouchCancel={(e) => finishDrag(e, true)}
            className="shrink-0 touch-none select-none px-4 pt-2 pb-2"
          >
            <div className="flex justify-center pt-0.5 pb-2.5" aria-hidden="true">
              <span className={`block h-1.5 w-10 rounded-full transition-colors ${handleColor}`} />
            </div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">{header}</div>
              <button
                type="button"
                onClick={() => {
                  triggerTactileFeedback("soft");
                  onClose();
                }}
                aria-label={closeLabel}
                data-testid={closeTestId}
                className="sleep-press -mt-0.5 -mr-1 shrink-0 rounded-lg p-1.5 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className={`min-h-0 flex-1 overflow-x-clip overflow-y-auto px-4 pb-4 ${bodyClassName}`}
            style={{ overscrollBehavior: "contain" }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TactileSheetFrame({ open, ...props }: TactileSheetFrameProps) {
  if (!open) return null;
  return <TactileSheetFrameContent {...props} />;
}
