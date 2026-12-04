import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "夜泊 Night Harbor · 交大睡眠支持",
    short_name: "夜泊",
    description:
      "面向交大同学的心理安全感睡眠支持助手：Safe Harbor DDL 停靠、15 分钟无负罪感专属时光与 10 秒晨间精力校准。",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#10121B",
    theme_color: "#10121B",
    lang: "zh-CN",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
