import { NextRequest, NextResponse } from "next/server";
import { buildDelaStatus } from "@/lib/dela-bridge";
import { resolveRequestLocale } from "@/lib/i18n";
import { getSleepRepository } from "@/lib/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const snapshot = await repo.getSnapshot();
  const locale = resolveRequestLocale(request, snapshot.profile);
  const status = buildDelaStatus(snapshot, new Date(), locale);
  return attachVisitorCookie(NextResponse.json(status), visitor);
}
