import { NextRequest, NextResponse } from "next/server";
import { getShanghaiDateStr } from "@/lib/sleep-metrics";
import { getSleepRepository } from "@/lib/store";
import type { SleepStoreSnapshot } from "@/lib/types";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const rawSnapshot = await repo.getSnapshot();
  const now = new Date();
  const todayStr = getShanghaiDateStr(now);
  const includeSecrets = request.nextUrl.searchParams.get("includeSecrets") === "1";

  const sanitizedProfile = {
    ...rawSnapshot.profile,
    shortcutToken: includeSecrets ? rawSnapshot.profile.shortcutToken : "[REDACTED]",
  };

  const sanitizedSnapshot: SleepStoreSnapshot = {
    ...rawSnapshot,
    profile: sanitizedProfile,
  };

  const payload = {
    schemaVersion: "1.2.0",
    exportedAt: now.toISOString(),
    snapshot: sanitizedSnapshot,
  };

  const response = new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="night-harbor-backup-${todayStr}.json"`,
    },
  });

  return attachVisitorCookie(response, visitor);
}
