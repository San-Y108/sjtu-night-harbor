import { NextRequest, NextResponse } from "next/server";
import { getSleepRepository } from "@/lib/store";
import type { DeadlineStatus } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      status?: DeadlineStatus;
      concreteNextStep?: string;
      parkedSlot?: string;
      seal?: boolean;
    };

    const patch: Record<string, unknown> = {};
    const nowIso = new Date().toISOString();

    if (body.status === "active" || body.status === "parked" || body.status === "done") {
      patch.status = body.status;
      if (body.status === "done") {
        patch.completedAt = nowIso;
      } else if (body.status === "parked") {
        patch.sealedAt = nowIso;
      }
    }
    if (typeof body.concreteNextStep === "string") {
      patch.concreteNextStep = body.concreteNextStep.trim();
    }
    if (typeof body.parkedSlot === "string") {
      patch.parkedSlot = body.parkedSlot.trim();
    }
    if (body.seal === true) {
      patch.status = "parked";
      patch.sealedAt = nowIso;
    }

    const visitor = resolveVisitorContext(request);
    const repo = getSleepRepository(visitor.userId);
    const updated = await repo.updateDeadline(id, patch);
    if (!updated) {
      return attachVisitorCookie(
        NextResponse.json({ error: "未找到对应的 DDL 记录" }, { status: 404 }),
        visitor,
      );
    }
    return attachVisitorCookie(NextResponse.json({ deadline: updated }), visitor);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "更新 DDL 状态失败" },
      { status: 400 },
    );
  }
}
