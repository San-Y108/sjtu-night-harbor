export interface ThemePalette {
  canvas: string;
  surface: string;
  subtle: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  amber: string;
  sage: string;
  lavender: string;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function wrapTextLines(text: string, maxUnits: number, maxLines = 3): string[] {
  const words = text.trim();
  if (!words) return [];
  const lines: string[] = [];
  let cur = "";
  let units = 0;

  for (const ch of words) {
    const w = ch.charCodeAt(0) > 127 ? 2 : 1;
    if (units + w > maxUnits && cur.length > 0) {
      lines.push(cur.trimEnd());
      cur = ch === " " ? "" : ch;
      units = ch === " " ? 0 : w;
    } else {
      cur += ch;
      units += w;
    }
  }
  if (cur.trim()) lines.push(cur.trimEnd());
  return lines.slice(0, maxLines);
}

export function readThemePalette(): ThemePalette {
  const target =
    document.querySelector<HTMLElement>("[data-theme]") ?? document.documentElement;
  const styles = getComputedStyle(target);
  const pick = (name: string, fallback: string) =>
    styles.getPropertyValue(name).trim() || fallback;

  return {
    canvas: pick("--bg-canvas", "rgb(14, 16, 26)"),
    surface: pick("--bg-surface", "rgb(23, 27, 42)"),
    subtle: pick("--bg-subtle", "rgb(31, 36, 56)"),
    border: pick("--border-hairline", "rgba(255, 255, 255, 0.12)"),
    textPrimary: pick("--text-primary", "rgb(245, 240, 232)"),
    textSecondary: pick("--text-secondary", "rgb(185, 190, 205)"),
    textMuted: pick("--text-muted", "rgb(138, 145, 164)"),
    amber: pick("--accent-amber", "rgb(232, 168, 92)"),
    sage: pick("--accent-sage", "rgb(122, 184, 152)"),
    lavender: pick("--accent-lavender", "rgb(176, 155, 224)"),
  };
}

export function renderSvgTextLines(
  lines: string[],
  x: number,
  startY: number,
  dy: number,
  fill: string,
  size: number,
  weight = "500",
): string {
  return lines
    .map(
      (line, i) =>
        `<text x="${x}" y="${startY + i * dy}" fill="${fill}" font-size="${size}" font-weight="${weight}" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Segoe UI', sans-serif">${escapeXml(line)}</text>`,
    )
    .join("");
}

export function downloadSvgPoster(svg: string, filename: string): void {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadPngFromSvgPoster(
  svg: string,
  filename: string,
  width: number,
  height: number,
  onDone: () => void,
  onError: () => void,
): void {
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  const img = new window.Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) {
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = filename;
          a.click();
          URL.revokeObjectURL(pngUrl);
          onDone();
        } else {
          onError();
        }
        URL.revokeObjectURL(url);
      }, "image/png");
    } else {
      URL.revokeObjectURL(url);
      onError();
    }
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    onError();
  };
  img.src = url;
}
