import { NextRequest, NextResponse } from "next/server";
import { buildDelaStatus } from "@/lib/dela-bridge";
import { getSleepRepository } from "@/lib/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const snapshot = await repo.getSnapshot();
  const status = buildDelaStatus(snapshot);
  return attachVisitorCookie(NextResponse.json(status), visitor);
}
