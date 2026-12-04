"use client";

import type { CauseAttributionSummary } from "@/lib/types";

interface CauseBreakdownCardProps {
  causeAttribution: CauseAttributionSummary;
}

const CAUSE_BAR_COLOR: Record<string, string> = {
  rbp: "bg-[#E0A458]",
  ddl: "bg-[#9A9ED6]",
  phone: "bg-[#7CA98E]",
};

export function CauseBreakdownCard({ causeAttribution }: CauseBreakdownCardProps) {
  return (
    <section className="rounded-[26px] bg-[#131624]/85 p-5 ring-1 ring-white/[0.05]">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#F2EDE4]">晚睡诱因分布</h2>
        <span className="text-xs tabular-nums text-[#ABA7A0]">
          共标记 {causeAttribution.total} 次
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {causeAttribution.items.map((item) => (
          <div key={item.key} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#F2EDE4]">{item.label}</span>
              <span className="tabular-nums text-[#ABA7A0]">
                {item.count} 次 · {item.pct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  CAUSE_BAR_COLOR[item.key] || "bg-[#E0A458]"
                }`}
                style={{ width: `${Math.max(item.pct > 0 ? 6 : 0, item.pct)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <p className="mt-4 rounded-2xl bg-[#090B12]/50 px-3.5 py-2.5 text-xs leading-relaxed text-[#ABA7A0]">
        {causeAttribution.actionableTip}
      </p>
    </section>
  );
}
