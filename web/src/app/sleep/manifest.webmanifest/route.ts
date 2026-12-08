import { NextResponse } from "next/server";

export function GET() {
  const manifest = {
    id: "/sleep",
    name: "晚安小记 - 交大睡眠支持",
    short_name: "晚安小记",
    description: "晨起情绪支持、防熬夜小动作、DDL 同步与睡前陪伴",
    lang: "zh-CN",
    start_url: "/sleep",
    scope: "/sleep",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF9F5",
    theme_color: "#FAF9F5",
    icons: [
      {
        src: "/sleep/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/sleep/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/sleep/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
