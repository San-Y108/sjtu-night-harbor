import { NextRequest, NextResponse } from "next/server";
import { ANDROID_APK_META } from "@/lib/sleep-app/android-release";

export function GET(request: NextRequest) {
  const wantMeta = request.nextUrl.searchParams.get("meta") === "1";

  if (wantMeta) {
    return NextResponse.json(
      {
        ok: true,
        ...ANDROID_APK_META,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const edition = (request.nextUrl.searchParams.get("edition") || "").trim().toLowerCase();
  const targetUrl =
    edition === "cn" ? ANDROID_APK_META.cnApkDirectUrl : ANDROID_APK_META.apkDirectUrl;

  return NextResponse.redirect(targetUrl, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
