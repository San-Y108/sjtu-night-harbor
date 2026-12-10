import { ImageResponse } from "next/og";

export const SLEEP_ICON_CACHE_CONTROL = "public, max-age=31536000, immutable";

export function renderSleepAppIcon(options: {
  size: 192 | 512;
  maskable?: boolean;
}): ImageResponse {
  const { size, maskable = false } = options;
  // For maskable icons, keep the full artwork strictly inside the center 72% safe zone
  // (using 68% here gives generous breathing room for circular / squircle adaptive masks).
  const graphicSize = Math.round(size * (maskable ? 0.68 : 0.84));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FAF9F5",
        }}
      >
        <svg
          width={graphicSize}
          height={graphicSize}
          viewBox="0 0 256 256"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Soft warm-sage emblem badge */}
          <circle cx="128" cy="128" r="118" fill="#F1EFE6" />
          <circle cx="128" cy="128" r="96" fill="#E6EFE8" />

          {/* Calm sage crescent moon */}
          <path
            d="M158 64C127.6 64 103 88.6 103 119C103 144.4 120.2 165.8 143.6 172.1C138.1 173.5 132.3 174.2 126.4 174.2C89.2 174.2 59 144 59 106.8C59 73.7 82.9 46.2 114.4 40.6C129.8 45.2 144.9 53.3 158 64Z"
            transform="translate(10 10)"
            fill="#2F5E40"
          />

          {/* Minimalist four-point quiet star */}
          <path
            d="M174 74L177.8 84.2L188 88L177.8 91.8L174 102L170.2 91.8L160 88L170.2 84.2L174 74Z"
            fill="#2F5E40"
            fillOpacity="0.82"
          />
          <circle cx="192" cy="116" r="4.5" fill="#5D8A6B" fillOpacity="0.72" />

          {/* Minimalist rest/journal horizon arcs */}
          <path
            d="M74 196C94 205 112 209 128 209C144 209 162 205 182 196"
            stroke="#2F5E40"
            strokeWidth="10"
            strokeLinecap="round"
            strokeOpacity="0.86"
          />
          <path
            d="M98 216C109 220 119 222 128 222C137 222 147 220 158 216"
            stroke="#7EA98C"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </svg>
      </div>
    ),
    {
      width: size,
      height: size,
      headers: {
        "Cache-Control": SLEEP_ICON_CACHE_CONTROL,
      },
    },
  );
}
