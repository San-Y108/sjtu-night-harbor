import { NextResponse } from "next/server";

export function GET() {
  const manifest = {
    name: "晚安小记 - 交大睡眠支持",
    short_name: "晚安小记",
    description: "晨起情绪支持、防熬夜小动作、DDL 同步与睡前陪伴",
    start_url: "/sleep",
    display: "standalone",
    background_color: "#FAF9F5",
    theme_color: "#FAF9F5",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
    },
  });
}
