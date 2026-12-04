import { NextRequest, NextResponse } from "next/server";
import { generateWinddownIcs } from "@/lib/ics-parser";
import { getSleepRepository } from "@/lib/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const profile = await repo.getProfile();
  const icsBody = generateWinddownIcs(profile);

  return attachVisitorCookie(
    new NextResponse(icsBody, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="sjtu-sleep-winddown.ics"',
        "Cache-Control": "no-store",
      },
    }),
    visitor,
  );
}
