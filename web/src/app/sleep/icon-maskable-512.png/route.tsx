import { renderSleepAppIcon } from "@/lib/sleep-app/icon-image";

export function GET() {
  return renderSleepAppIcon({ size: 512, maskable: true });
}
