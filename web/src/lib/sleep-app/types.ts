export type StayUpReasonId =
  | "ddl_rush"
  | "busy_phone"
  | "low_mood"
  | "depleted_revenge"
  | (string & {});

export type ExperienceBlockerId = "ddl_sudden" | "phone_hook" | "dorm_or_mood";

export type WearableSource =
  | "apple_watch"
  | "xiaomi_band"
  | "huawei_band"
  | "phone_wakeup";

export type DdlSource = "canvas" | "apple" | "xiaomi" | "huawei" | "manual";

export type NavScheme = "dots" | "sidebar";

export type AppTheme = "warm" | "night";

export interface MicroActionOption {
  id: string;
  label: string;
  shortTag: string;
}

export interface ReasonPreset {
  id: StayUpReasonId;
  label: string;
  shortLabel: string;
  regretHint: string;
  actions: MicroActionOption[];
}

export interface SleepDayRecord {
  date: string; // YYYY-MM-DD in Asia/Shanghai
  bedtime: string; // HH:mm
  wakeTime: string; // HH:mm
  isEarlySleep: boolean;
  sleepQuality: "good" | "suboptimal";
  wearableSource: WearableSource;
  reasonId: StayUpReasonId;
  actionId: string;
  actionLabel: string;
  actionShortTag: string;
  actionCompleted: boolean;
  experienceBlocker?: ExperienceBlockerId | null;
  statusNote: string;
}

export interface AppDdlItem {
  id: string;
  uid?: string;
  title: string;
  courseOrGroup: string;
  dueAt: string; // ISO-8601
  source: DdlSource;
  completed: boolean;
  completedAt: string | null;
  scheduledToday: boolean;
  url?: string;
}

export interface TonightPlan {
  date: string; // YYYY-MM-DD in Asia/Shanghai
  reasonId: StayUpReasonId;
  actionId: string;
  actionLabel: string;
  actionShortTag: string;
  completed: boolean;
  updatedAt: string;
  completedAt: string | null;
  snoozedUntil?: string | null;
}

export interface PushChannelConfig {
  webPushEnabled: boolean;
  barkUrl: string;
  ntfyTopic: string;
}

export interface SleepAppProfile {
  displayName: string;
  windDownTime: string; // HH:mm e.g. "23:00"
  targetBedtime: string; // HH:mm e.g. "23:30"
  wakeTimeTarget: string; // HH:mm e.g. "07:30"
  wearableBrand: WearableSource;
  navScheme: NavScheme;
  theme: AppTheme;
  ddlDeleteOnComplete: boolean;
  isDemoData?: boolean;
  pushChannels: PushChannelConfig;
}

export interface WakeEventSummary {
  date: string;
  wakeTime: string;
  bedtime: string;
  isEarlySleep: boolean;
  sleepQuality: "good" | "suboptimal";
  wearableSource: WearableSource;
  sourceDeviceLabel: string;
  yesterdayActionLabel: string;
  yesterdayActionCompleted: boolean;
  headline: string;
  supportingCopy: string;
  achievementTag: string;
}

export interface SleepAppState {
  userId: string;
  profile: SleepAppProfile;
  reasonPresets: ReasonPreset[];
  tonightPlan: TonightPlan;
  calendarDays: SleepDayRecord[];
  ddlItems: AppDdlItem[];
  latestWakeEvent: WakeEventSummary;
  updatedAt: string;
}

export interface MorningWakeNotification {
  title: string;
  body: string;
  badgeText: string;
  sourceLabel: string;
  tone: "praise_sleep" | "praise_effort" | "experience";
}

export interface MorningPlanPromptNotification {
  title: string;
  body: string;
  adaptedFromBlockerLabel?: string | null;
  reasons: ReasonPreset[];
}

export interface DdlNudgeNotification {
  hasUrgent: boolean;
  title: string;
  body: string;
  ddlId: string | null;
  ddlTitle: string | null;
  dueLabel: string | null;
}

export interface BedtimeCompanionNotification {
  title: string;
  actionLabel: string;
  reasonLabel: string;
  wishLine: string;
  regretLine: string;
  windDownTime: string;
  channelsSummary: string;
}

export interface SleepAppNotificationsBundle {
  morningWake: MorningWakeNotification;
  morningPlanPrompt: MorningPlanPromptNotification;
  ddlNudge: DdlNudgeNotification;
  bedtimeCompanion: BedtimeCompanionNotification;
}
