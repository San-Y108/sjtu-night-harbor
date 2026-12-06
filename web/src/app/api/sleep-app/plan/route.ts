import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { buildAllDailyNotifications } from "@/lib/sleep-app/copy-engine";
import { updateSleepAppState } from "@/lib/sleep-app/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const body = (await request.json().catch(() => ({}))) as {
    mode?: "select" | "update_preset";
    reasonId?: string;
    actionId?: string;
    customActionLabel?: string;
    shortTag?: string;
  };

  const now = new Date();

  try {
    const nextState = await updateSleepAppState(
      visitor.userId,
      (current) => {
        if (body.mode === "update_preset" && body.reasonId && body.customActionLabel?.trim()) {
          const cleanLabel = body.customActionLabel.trim().slice(0, 80);
          const targetExists = current.reasonPresets.some((p) => p.id === body.reasonId);
          if (!targetExists) {
            throw new Error("未找到对应的晚睡原因分组");
          }
          const newAction = {
            id:
              typeof body.actionId === "string" && body.actionId.trim()
                ? body.actionId.trim().slice(0, 48)
                : `act_${randomUUID().slice(0, 6)}`,
            label: cleanLabel,
            shortTag: (body.shortTag || cleanLabel.slice(0, 6)).trim().slice(0, 16),
          };
          const reasonPresets = current.reasonPresets.map((preset) => {
            if (preset.id !== body.reasonId) return preset;
            const filtered = preset.actions.filter((a) => a.id !== newAction.id);
            return {
              ...preset,
              actions: [newAction, ...filtered].slice(0, 6),
            };
          });
          return {
            ...current,
            reasonPresets,
            tonightPlan: {
              ...current.tonightPlan,
              reasonId: body.reasonId,
              actionId: newAction.id,
              actionLabel: newAction.label,
              actionShortTag: newAction.shortTag,
              completed: false,
              completedAt: null,
              updatedAt: now.toISOString(),
            },
          };
        }

        const chosenReasonId = body.reasonId || current.tonightPlan.reasonId;
        const preset =
          current.reasonPresets.find((r) => r.id === chosenReasonId) ?? current.reasonPresets[0];
        const chosenAction =
          preset.actions.find((a) => a.id === body.actionId) ??
          preset.actions[0] ?? {
            id: "act_custom",
            label: "把手机放远一点，早点上床闭眼",
            shortTag: "早点休息",
          };

        return {
          ...current,
          tonightPlan: {
            ...current.tonightPlan,
            reasonId: preset.id,
            actionId: chosenAction.id,
            actionLabel: chosenAction.label,
            actionShortTag: chosenAction.shortTag,
            completed: false,
            completedAt: null,
            updatedAt: now.toISOString(),
          },
        };
      },
      now,
    );

    const response = NextResponse.json({
      ok: true,
      state: nextState,
      notifications: buildAllDailyNotifications(nextState, now),
    });
    return attachVisitorCookie(response, visitor);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "保存今晚计划失败" },
      { status: 400 },
    );
  }
}
