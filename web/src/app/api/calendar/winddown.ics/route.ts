import { NextRequest, NextResponse } from "next/server";
import { resolveRequestLocale } from "@/lib/i18n";
import { generateWinddownIcs } from "@/lib/ics-parser";
import { getSleepRepository } from "@/lib/store";
import { attachVisitorCookie, resolveVisitorContext } from "@/lib/visitor";

export async function GET(request: NextRequest) {
  const visitor = resolveVisitorContext(request);
  const repo = getSleepRepository(visitor.userId);
  const profile = await repo.getProfile();
  const locale = resolveRequestLocale(request, profile);
  const icsBody = generateWinddownIcs({ ...profile, locale });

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
