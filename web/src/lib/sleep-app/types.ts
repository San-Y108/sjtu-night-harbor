export type StayUpReasonId =
  | "ddl_rush"
  | "busy_phone"
  | "low_mood"
  | "depleted_revenge"
  | (string & {});

export type ExperienceBlockerId =
  | "ddl_sudden"
  | "phone_hook"
  | "dorm_or_mood"
  | "revenge_play";

export type MorningEnergyLevel = "fresh" | "okay" | "groggy";

export type MicroPsychPhaseId =
  | "evening_optimism"
  | "autonomy_reclaim"
  | "ddl_rumination"
  | "scroll_paralysis"
  | "post_midnight_safe"
  | "morning_truth"
  | "daytime_steady";

export type NightCardArmId =
  | "guilt_free_20m"
  | "park_one_ddl"
  | "breath_447"
  | "morning_capsule";

export type BanditContextBucket =
  | "autonomy_window"
  | "ddl_rumination"
  | "scroll_paralysis";

export type WindowShiftDecision =
  | "shift_earlier_15"
  | "shift_earlier_20"
  | "shift_earlier_25"
  | "hold_baseline"
  | "relax_ddl_night";

export type SilenceMode =
  | "deliver_normal"
  | "in_app_only"
  | "silent_backoff";

export type MicroSignalEventType =
  | "route_exposure"
  | "breath_start"
  | "breath_complete_15s"
  | "breath_skip"
  | "card_tap"
  | "companion_dismiss";

export interface BetaArmPosterior {
  obsSuccess: number;
  obsFail: number;
  pulls: number;
  updatedAt: string;
}

export interface ZeroTypingPsychFeatures {
  cycleDate: string;
  openNightMin: number;
  shanghaiHour: number;
  shanghaiMinute: number;
  deltaToWinddownMin: number;
  deltaToMedianBedMin: number;
  isWeekendNight: boolean;
  medianBed7dMin: number | null;
  iqrBed7dMin: number | null;
  gapMedianToTargetMin: number;
  lateStreakDays: number;
  ddlDue12hCnt: number;
  ddlDue48hCnt: number;
  ddlDue72hUnparkedCnt: number;
  ddlUrgencyScore: number;
  ddlUnscheduled48hCnt: number;
  nearestParkableDdlId: string | null;
  verifiedExamDue7dCnt: number;
  hasEarlyClassTomorrow: boolean;
  usedLeisure20m: boolean;
  leisureExpiredAgoMin: number;
  snoozeCount: number;
  capsuleSavedTonight: boolean;
  parkedDdlTonight: boolean;
  lastReasonId: StayUpReasonId;
  lastBlockerId: ExperienceBlockerId | null;
  personalFreshLift: number;
  hasPersonalProof: boolean;
  actionAcceptRate14d: number;
  morningFeelRate7d: number;
  consecutiveIgnoredDays: number;
  daysSinceLastOpen: number;
  cohortDayBucket: "d1_d2" | "d3_d7" | "d8_plus";
}

export interface BanditDecisionFeaturesSnapshot {
  openNightMin: number;
  medianBed7dMin: number | null;
  iqrBed7dMin: number | null;
  ddlDue12hCnt: number;
  ddlDue48hCnt: number;
  ddlUrgencyScore?: number;
  usedLeisure20m: boolean;
  snoozeCount: number;
  lateStreakDays: number;
  consecutiveIgnoredDays: number;
  daysSinceLastOpen?: number;
  hasPersonalProof: boolean;
  isWeekendNight?: boolean;
  hasEarlyClassTomorrow?: boolean;
  verifiedExamDue7dCnt?: number;
  capsuleSavedTonight?: boolean;
}

export interface BanditDecisionLog {
  cycleDate: string; // 05:00 cutoff YYYY-MM-DD in Asia/Shanghai
  decidedAt: string; // ISO-8601
  phase: MicroPsychPhaseId;
  contextBucket: BanditContextBucket;
  chosenArm: NightCardArmId;
  propensity: number; // 0 < p <= 1
  windowShift: WindowShiftDecision;
  silenceMode: SilenceMode;
  features: BanditDecisionFeaturesSnapshot;
  acceptedTonight?: boolean;
  outcomeBedtime?: string | null;
  outcomeActionCompleted?: boolean | null;
  outcomeGentleShiftWin?: boolean | null;
  rewardSettled: boolean;
  rewardSettledAt?: string | null;
  rewardValue?: number | null; // 0..1 composite delayed reward
}

export interface MicroPsychRoutingRecommendation {
  cycleDate: string;
  phase: MicroPsychPhaseId;
  contextBucket: BanditContextBucket | null;
  primaryArm: NightCardArmId;
  orderedArms: NightCardArmId[];
  eligibleArms: NightCardArmId[];
  windowShift: WindowShiftDecision;
  recommendedBedtime?: string;
  silenceMode: SilenceMode;
  propensity: number;
  reasonTag: string;
  primaryCtaLabel: string;
  helperLine: string;
  welcomeBackLine?: string | null;
  reusedExistingDecision?: boolean;
  features: BanditDecisionFeaturesSnapshot;
}

export interface AnonymousResearchExportBundle {
  ok: true;
  schemaVersion: "wanan-stage2-anon-v1";
  userHash: string;
  exportedAt: string;
  privacyGuarantee: string;
  summary: {
    totalRecordedNights: number;
    ratedMorningNights: number;
    decisionLogCount: number;
    settledBanditCount: number;
  };
  sleepTrajectories: Array<{
    cycleDate: string;
    dayIndex: number;
    bedtime: string;
    wakeTime: string;
    isEarlySleep: boolean;
    isGentleShiftWin: boolean;
    actionCompleted: boolean;
    reasonId: string;
    experienceBlocker: ExperienceBlockerId | null;
    morningEnergy: MorningEnergyLevel | null;
  }>;
  banditTrajectories: Array<{
    cycleDate: string;
    phase: MicroPsychPhaseId;
    contextBucket: BanditContextBucket;
    chosenArm: NightCardArmId;
    propensity: number;
    windowShift: WindowShiftDecision;
    silenceMode: SilenceMode;
    features: BanditDecisionFeaturesSnapshot;
    rewardSettled: boolean;
    rewardValue: number | null;
  }>;
  banditPosteriors: Record<string, BetaArmPosterior>;
}

export interface MorningCapsulePreset {
  id: string;
  label: string;
  shortTag: string;
  morningPrompt: string;
}

export interface TonightCapsuleState {
  date: string; // YYYY-MM-DD in Asia/Shanghai
  capsuleId: string;
  label: string;
  shortTag: string;
  savedAt: string; // ISO-8601
  unsealedAt: string | null;
}

export interface AdaptiveSleepWindow {
  targetBedtime: string;
  gentleWindowTime: string;
  isSteppingStone: boolean;
  coachCopy: string;
  recentShiftMinutes: number;
  recentMedianBedtime?: string | null;
}

export interface PersonalBodyFeelProof {
  totalRatedDays: number;
  goodHabitFreshPct: number | null;
  baselineFreshPct: number | null;
  summaryLine: string;
  hasEnoughData: boolean;
  goodHabitCount?: number;
  goodHabitFreshCount?: number;
  baselineCount?: number;
  baselineFreshCount?: number;
}

export type WearableSource =
  | "apple_watch"
  | "xiaomi_band"
  | "huawei_band"
  | "phone_wakeup";

export type DdlSource =
  | "canvas"
  | "chaoxing"
  | "sjtu"
  | "apple"
  | "xiaomi"
  | "huawei"
  | "manual";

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
  morningEnergy?: MorningEnergyLevel | null;
  isGentleShiftWin?: boolean;
  statusNote: string;
}

export interface AppDdlItem {
  id: string;
  uid?: string;
  title: string;
  courseOrGroup: string;
  dueAt: string; // ISO-8601 or empty string when undated
  source: DdlSource;
  completed: boolean;
  completedAt: string | null;
  scheduledToday: boolean;
  url?: string;
  parkedForMorningDate?: string | null;
  parkedFromCycleDate?: string | null;
  kind?: "todo" | "assignment" | "exam" | "venue" | "course" | string;
  origin?: string;
  campusOrigin?: string;
  location?: string;
  startsAt?: string;
  endsAt?: string;
  eventDate?: string;
  campusItem?: boolean;
  hidden?: boolean;
  sourceMissing?: boolean;
  sourceStatus?: string;
  sourceReadAt?: string;
  reviewRequired?: boolean;
  reviewSource?: string;
  reviewedSource?: string;
  reviewedAt?: string;
  reviewEdits?: number | Record<string, unknown>;
  scheduledForDate?: string;
  dayOfWeek?: number;
  weekday?: number;
  weeks?: number[] | string;
  startTime?: string;
  endTime?: string;
}

export interface CampusEvent {
  id: string;
  uid?: string;
  title: string;
  courseOrGroup?: string;
  dueAt?: string;
  source?: DdlSource;
  completed?: boolean;
  completedAt?: string | null;
  scheduledToday?: boolean;
  url?: string;
  parkedForMorningDate?: string | null;
  parkedFromCycleDate?: string | null;
  kind?: "todo" | "assignment" | "exam" | "venue" | "course" | string;
  origin?: string;
  campusOrigin?: string;
  location?: string;
  startsAt?: string;
  endsAt?: string;
  eventDate?: string;
  date?: string;
  campusItem?: boolean;
  hidden?: boolean;
  userMuted?: boolean;
  status?: string;
  sourceMissing?: boolean;
  sourceStatus?: string;
  sourceReadAt?: string;
  reviewRequired?: boolean;
  reviewSource?: string;
  reviewedSource?: string;
  reviewedAt?: string;
  reviewEdits?: number | Record<string, unknown>;
  scheduledForDate?: string;
  dayOfWeek?: number;
  weekday?: number;
  weeks?: number[] | string;
  startTime?: string;
  endTime?: string;
}

export interface CampusTermConfig {
  termStartDate?: string;
  schoolYear?: string;
  semester?: string;
}

export interface ReviewImportPatch {
  title?: string;
  courseOrGroup?: string;
  location?: string;
  dueAt?: string;
  startsAt?: string;
  endsAt?: string;
  clearDue?: boolean;
}

export interface ReviewDetails {
  sourceLabel: string;
  kindLabel: string;
  readAtLabel: string | null;
  locationLabel: string | null;
  timeLabel: string;
  editsCount: number;
  needsReview: boolean;
  summaryLine: string;
}

export interface LocalReminderStatus {
  enabled: boolean;
  winddownEnabled: boolean;
  bedtimeEnabled: boolean;
  earlyClassEnabled: boolean;
  ddlAtDueEnabled: boolean;
  ddlBeforeEnabled: boolean;
  ddlBeforeMinutes: number;
  examWeekEnabled: boolean;
  nightQuietGuard: boolean;
  notificationsGranted: boolean;
  exactAlarmGranted: boolean;
  nextSummary: string;
  scheduledCount: number;
}

export type CampusSourceId = "study_courses" | "study_exams" | "venue" | "chaoxing";

export interface CampusSourceStatus {
  id: CampusSourceId;
  label: string;
  connected: boolean;
  statusText: string;
  itemCount: number;
  lastSyncAt: string;
  needsReviewCount: number;
}

export interface CampusBridgeStatus {
  backgroundSyncEnabled: boolean;
  campusUpdatedAt: string;
  term: CampusTermConfig;
  sources: CampusSourceStatus[];
}

export interface TonightPlan {
  date: string; // 05:00 sleep-cycle YYYY-MM-DD in Asia/Shanghai
  reasonId: StayUpReasonId;
  actionId: string;
  actionLabel: string;
  actionShortTag: string;
  completed: boolean;
  updatedAt: string;
  completedAt: string | null;
  snoozedUntil?: string | null;
  leisureAllowanceUntil?: string | null;
  usedLeisure20mTonight?: boolean;
  snoozeCountTonight?: number;
  parkedDdlId?: string | null;
  breathingCompletedAt?: string | null;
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
  morningEnergy?: MorningEnergyLevel | null;
}

export interface SleepAppState {
  userId: string;
  profile: SleepAppProfile;
  reasonPresets: ReasonPreset[];
  tonightPlan: TonightPlan;
  tonightCapsule?: TonightCapsuleState | null;
  pendingMorningCapsule?: TonightCapsuleState | null;
  calendarDays: SleepDayRecord[];
  ddlItems: AppDdlItem[];
  campusEvents?: CampusEvent[];
  campusTerm?: CampusTermConfig;
  campusUpdatedAt?: string;
  latestWakeEvent: WakeEventSummary;
  banditPosteriors?: Record<string, BetaArmPosterior>;
  decisionLogs?: BanditDecisionLog[];
  lastActiveCycleDate?: string | null;
  consecutiveIgnoredDays?: number;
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
  isMorningParkedReminder?: boolean;
}

export interface BedtimeCompanionNotification {
  title: string;
  actionLabel: string;
  reasonLabel: string;
  wishLine: string;
  regretLine: string;
  personalProofEcho?: string | null;
  windDownTime: string;
  channelsSummary: string;
}

export interface SleepAppNotificationsBundle {
  morningWake: MorningWakeNotification;
  morningPlanPrompt: MorningPlanPromptNotification;
  ddlNudge: DdlNudgeNotification;
  bedtimeCompanion: BedtimeCompanionNotification;
  adaptiveWindow?: AdaptiveSleepWindow;
  personalProof?: PersonalBodyFeelProof;
  psychRouting?: MicroPsychRoutingRecommendation;
}
