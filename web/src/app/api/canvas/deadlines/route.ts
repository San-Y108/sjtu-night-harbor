import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSleepRepository } from "@/lib/store";
import type { DeadlineItem } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const deadlines = await repo.listDeadlines();
  return attachVisitorCookie(NextResponse.json({ deadlines }), visitor);
}

export async function POST(request: NextRequest) {
  try {
    const visitor = resolveVisitorContext(request);
    const body = (await request.json()) as {
      title?: string;
      dueAt?: string;
      courseCode?: string;
      courseName?: string;
      description?: string;
      url?: string;
    };

    const title = body.title?.trim();
    if (!title) {
      return NextResponse.json({ error: "请填写 DDL 任务名称" }, { status: 400 });
    }

    const parsedDue = body.dueAt ? Date.parse(body.dueAt) : NaN;
    const dueAt = Number.isFinite(parsedDue)
      ? new Date(parsedDue).toISOString()
      : new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    const nowIso = new Date().toISOString();
    const item: DeadlineItem = {
      id: `man_${randomUUID().slice(0, 8)}`,
      title: title.slice(0, 140),
      courseCode: body.courseCode?.trim() || undefined,
      courseName: body.courseName?.trim() || undefined,
      dueAt,
      description: body.description?.trim() || undefined,
      url: body.url?.trim() || undefined,
      source: "manual",
      status: "active",
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const repo = getSleepRepository(visitor.userId);
    const saved = await repo.addDeadline(item);
    return attachVisitorCookie(NextResponse.json({ deadline: saved }, { status: 201 }), visitor);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "无法添加 DDL" },
      { status: 400 },
    );
  }
}
