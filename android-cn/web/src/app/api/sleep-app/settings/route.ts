import { NextRequest, NextResponse } from "next/server";
import { buildAllDailyNotifications } from "@/lib/sleep-app/copy-engine";
import {
  resetSleepAppState,
  startFreshSleepAppState,
  updateSleepAppState,
} from "@/lib/sleep-app/store";
import type {
  AppTheme,
  NavScheme,
  PushChannelConfig,
  ReasonPreset,
  WearableSource,
} from "@/lib/sleep-app/types";
import {
  findSleepAppGuardrailViolations,
  isValidAppTheme,
  isValidHHmm,
  isValidNavScheme,
  isValidWearableSource,
  sanitizeReasonPresets,
  validateSafeOutboundUrl,
} from "@/lib/sleep-app/validation";

function collectRawReasonPresetStrings(raw: unknown): string {
  if (!Array.isArray(raw)) return "";
  const chunks: string[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    for (const key of ["id", "label", "shortLabel", "regretHint"]) {
      if (typeof rec[key] === "string") chunks.push(rec[key]);
    }
    if (Array.isArray(rec.actions)) {
      for (const act of rec.actions) {
        if (!act || typeof act !== "object") continue;
        const a = act as Record<string, unknown>;
        for (const key of ["id", "label", "shortTag"]) {
          if (typeof a[key] === "string") chunks.push(a[key]);
        }
      }
    }
  }
  return chunks.join(" ");
}
import { attachVisitorCookie, resolveVisitorContext, sanitizeVisitorId } from "@/lib/visitor";

export async function POST(request: NextRequest) {
  const rawUid = request.nextUrl.searchParams.get("uid");
  if (rawUid !== null && !sanitizeVisitorId(rawUid)) {
    return NextResponse.json({ ok: false, error: "无效的 uid 参数" }, { status: 400 });
  }
  const visitor = resolveVisitorContext(request);
  const body = (await request.json().catch(() => ({}))) as {
    resetDemo?: boolean;
    startFresh?: boolean;
    windDownTime?: string;
    targetBedtime?: string;
    wakeTimeTarget?: string;
    wearableBrand?: WearableSource;
    navScheme?: NavScheme;
    theme?: AppTheme;
    ddlDeleteOnComplete?: boolean;
    pushChannels?: Partial<PushChannelConfig>;
    reasonPresets?: ReasonPreset[];
  };

  const now = new Date();

  if (body.resetDemo) {
    const fresh = await resetSleepAppState(visitor.userId, now);
    const resp = NextResponse.json({
      ok: true,
      state: fresh,
      notifications: buildAllDailyNotifications(fresh, now),
    });
    return attachVisitorCookie(resp, visitor);
  }

  if (body.startFresh) {
    const clean = await startFreshSleepAppState(visitor.userId, now);
    const resp = NextResponse.json({
      ok: true,
      state: clean,
      notifications: buildAllDailyNotifications(clean, now),
    });
    return attachVisitorCookie(resp, visitor);
  }

  if (body.pushChannels && typeof body.pushChannels.barkUrl === "string") {
    const trimmedBark = body.pushChannels.barkUrl.trim();
    if (trimmedBark) {
      const check = validateSafeOutboundUrl(trimmedBark, { requireHttps: true });
      if (!check.ok) {
        return NextResponse.json(
          { ok: false, error: `Bark 推送地址未通过安全校验：${check.reason}` },
          { status: 400 },
        );
      }
    }
  }

  let validatedPresets: ReasonPreset[] | null = null;
  if (body.reasonPresets !== undefined) {
    const rawViolations = findSleepAppGuardrailViolations(
      collectRawReasonPresetStrings(body.reasonPresets),
    );
    if (rawViolations.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "预设原因或动作文案包含不支持的字符或词句，请换一句更自然的表达",
        },
        { status: 400 },
      );
    }
    validatedPresets = sanitizeReasonPresets(body.reasonPresets);
    if (!validatedPresets) {
      return NextResponse.json(
        { ok: false, error: "预设原因与小动作格式无效，每组需至少包含 1 个有效动作" },
        { status: 400 },
      );
    }
    const sanitizedViolations = findSleepAppGuardrailViolations(
      collectRawReasonPresetStrings(validatedPresets),
    );
    if (sanitizedViolations.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "预设原因或动作文案包含不支持的字符或词句，请换一句更自然的表达",
        },
        { status: 400 },
      );
    }
  }

  const nextState = await updateSleepAppState(
    visitor.userId,
    (current) => ({
      ...current,
      profile: {
        ...current.profile,
        windDownTime: isValidHHmm(body.windDownTime)
          ? body.windDownTime
          : current.profile.windDownTime,
        targetBedtime: isValidHHmm(body.targetBedtime)
          ? body.targetBedtime
          : current.profile.targetBedtime,
        wakeTimeTarget: isValidHHmm(body.wakeTimeTarget)
          ? body.wakeTimeTarget
          : current.profile.wakeTimeTarget,
        wearableBrand: isValidWearableSource(body.wearableBrand)
          ? body.wearableBrand
          : current.profile.wearableBrand,
        navScheme: isValidNavScheme(body.navScheme)
          ? body.navScheme
          : current.profile.navScheme,
        theme: isValidAppTheme(body.theme) ? body.theme : current.profile.theme,
        ddlDeleteOnComplete:
          typeof body.ddlDeleteOnComplete === "boolean"
            ? body.ddlDeleteOnComplete
            : current.profile.ddlDeleteOnComplete,
        pushChannels: {
          webPushEnabled:
            typeof body.pushChannels?.webPushEnabled === "boolean"
              ? body.pushChannels.webPushEnabled
              : current.profile.pushChannels.webPushEnabled,
          barkUrl:
            typeof body.pushChannels?.barkUrl === "string"
              ? body.pushChannels.barkUrl.trim().slice(0, 300)
              : current.profile.pushChannels.barkUrl,
          ntfyTopic:
            typeof body.pushChannels?.ntfyTopic === "string"
              ? body.pushChannels.ntfyTopic
                  .trim()
                  .replace(/[^a-zA-Z0-9_-]/g, "")
                  .slice(0, 64)
              : current.profile.pushChannels.ntfyTopic,
        },
      },
      reasonPresets: validatedPresets ?? current.reasonPresets,
    }),
    now,
  );

  const response = NextResponse.json({
    ok: true,
    state: nextState,
    notifications: buildAllDailyNotifications(nextState, now),
  });
  return attachVisitorCookie(response, visitor);
}
