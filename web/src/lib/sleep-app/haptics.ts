export type TactileFeedbackKind = "light" | "medium" | "success" | "soft";

export interface WananNativeHttpResult {
  ok?: boolean;
  status?: number;
  statusText?: string;
  headers?: Record<string, string>;
  body?: string;
  text?: string;
  error?: string;
}

export interface WananNativeBridge {
  hapticTick?: (kind: string) => void;
  setTheme?: (isNight: boolean) => void;
  loadState?: () => string | null | undefined;
  saveState?: (nextJson: string, prevJson: string) => boolean;
  request?: (
    reqId: string,
    url: string,
    method: string,
    headersJson: string,
    body: string,
  ) => void;
  exportFile?: (filename: string, mimeType: string, text: string) => boolean | void;
  openCloud?: () => void;
  cloudSummary?: () => string | null | undefined;
  openXiaomi?: () => void;
  xiaomiSummary?: () => string | null | undefined;
  // Wave 9 Android native local reminders, campus sync & desktop widget bridge
  appVersion?: () => string;
  onStateSaved?: (rawJson: string) => void;
  getCampusPatch?: () => string;
  getReminderStatus?: () => string;
  saveReminderOptions?: (optionsJson: string) => string;
  testLocalNotification?: (delaySeconds: number) => string;
  openAppNotificationSettings?: () => void;
  getCampusStatus?: () => string;
  openCampusSource?: (sourceId: string) => void;
  syncCampus?: () => void;
  stopCampusSource?: (sourceId: string) => string;
  setCampusBackgroundSync?: (enabled: boolean) => string;
  saveCampusTermConfig?: (termJson: string) => string;
  addAgendaWidget?: () => string;
  takeOpenPage?: () => string;
}

declare global {
  interface Window {
    WananNative?: WananNativeBridge;
    WananRecordsChanged?: () => void;
    WananResult?: (reqId: string, payload: string | WananNativeHttpResult) => void;
    __wananHandleBack?: () => boolean;
    __wananMergeNativeCampus?: (patchJson: string) => void;
  }
}

const VIBRATION_PATTERNS: Record<TactileFeedbackKind, number | number[]> = {
  light: 8,
  medium: 14,
  success: [10, 26, 12],
  soft: 6,
};

function isReducedMotionPreferred(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function triggerTactileFeedback(kind: TactileFeedbackKind = "light"): void {
  if (typeof window === "undefined" || isReducedMotionPreferred()) {
    return;
  }

  try {
    const nativeTick = window.WananNative?.hapticTick;
    if (typeof nativeTick === "function") {
      nativeTick.call(window.WananNative, kind);
      return;
    }
  } catch {
    // Ignore native bridge exceptions and fall back safely
  }

  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(VIBRATION_PATTERNS[kind]);
    }
  } catch {
    // Ignore unsupported or blocked vibration calls
  }
}

export function syncNativeSystemBars(theme: "warm" | "night"): void {
  const isNight = theme === "night";
  const color = isNight ? "#131519" : "#FAF9F5";

  if (typeof document !== "undefined" && document.head) {
    try {
      const metas = Array.from(
        document.head.querySelectorAll('meta[name="theme-color"]'),
      ) as HTMLMetaElement[];
      if (metas.length === 0) {
        const meta = document.createElement("meta");
        meta.setAttribute("name", "theme-color");
        meta.setAttribute("content", color);
        document.head.appendChild(meta);
      } else {
        for (const meta of metas) {
          if (!meta.hasAttribute("media")) {
            meta.setAttribute("content", color);
          }
        }
        if (metas.every((meta) => meta.hasAttribute("media"))) {
          const meta = document.createElement("meta");
          meta.setAttribute("name", "theme-color");
          meta.setAttribute("content", color);
          document.head.appendChild(meta);
        }
      }
    } catch {
      // Ignore DOM head update failures
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.WananNative?.setTheme?.(isNight);
    } catch {
      // Ignore native bridge exceptions
    }
  }
}
