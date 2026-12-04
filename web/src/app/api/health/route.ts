import { NextResponse } from "next/server";
import { isVercelRuntime } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasKv = Boolean(
    (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) &&
      (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN),
  );
  const vercel = isVercelRuntime();
  const persistence = hasKv
    ? "upstash_redis"
    : vercel
      ? "tmp_ephemeral"
      : "local_json";

  return NextResponse.json(
    {
      ok: true,
      service: "night-harbor",
      version: "2.5.0",
      suitesCount: 30,
      runtime: vercel ? "vercel" : "local",
      persistence,
      nowIso: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
