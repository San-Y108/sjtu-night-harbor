export type PilotPhase = "baseline" | "intervention";

export type PilotCheckpoint = "day0" | "day18" | "day28";

export interface PilotSurveyEntry {
  id: string;
  checkpoint: PilotCheckpoint;
  completedAt: string;
  consentAccepted: boolean;
  bps9Raw: number[];
  wsps6Raw: number[];
  isi3Raw: number[];
  bps9Total: number;
  bps9Mean: number;
  wsps6Total: number;
  isi3Total: number;
}

export type Locale = "zh" | "en";

export type ThemeMode = "dark" | "warm-light";

export type DensityMode = "auto" | "studio" | "zen";

export type BedtimeStepKey =
  | "park_ddl"
  | "me_time"
  | "sound_mixer"
  | "sigh_breath"
  | "mind_shuffle"
  | "dim_lights";

export type DemoPersonaKey = "ddl_sprinter" | "rbp_night_owl" | "steady_recovery";

export type DailyLifestyleTag =
  | "caffeine_late"
  | "heavy_dinner"
  | "evening_workout"
  | "dorm_noise"
  | "high_stress"
  | "screen_in_bed"
  | "afternoon_nap"
  | "morning_daylight";

export type RootCauseTag = "rbp" | "ddl" | "phone";

export type WearableTier =
  | "tier_a_apple_watch"
  | "tier_b_apple_health_sync"
  | "manual_watch"
  | "zero_wearable";

export type FrictionHelperId =
  | "grayscale"
  | "charger_across_room"
  | "dnd_batching"
  | "mindful_pause_shortcut"
  | "audio_fadeout"
  | "breakpoint_bookmark";

export type DeadlineStatus = "active" | "parked" | "done";

export type DeadlineSource =
  | "canvas_api"
  | "canvas_ics"
  | "canvas_demo"
  | "manual"
  | "dela_canvas"
  | "dela_todo";

export interface UserProfile {
  id: string;
  displayName: string;
  targetBedtime: string; // HH:mm in Asia/Shanghai, e.g. "23:30"
  wakeTimeTarget: string; // HH:mm in Asia/Shanghai, e.g. "07:30"
  chronotype: "early" | "intermediate" | "evening";
  chronotypeQuizAnswers?: number[];
  chronotypeScore?: number;
  chronotypeShiftMin?: number;
  morning8amDays: number[]; // 0=Sun..6=Sat, e.g. [1, 4, 5]
  chosenHelpers: FrictionHelperId[]; // user-selected 2 autonomy-preserving helpers
  meTimeMinutes: number; // default 15
  shortcutToken: string; // personal webhook bearer / x-sleep-token
  pilotPhase: PilotPhase;
  pilotStartDate: string; // YYYY-MM-DD
  canvasIcsUrl?: string;
  canvasLastSyncedAt?: string;
  canvasEtag?: string;
  canvasCoursesCount?: number;
  canvasSyncMode?: "canvas_api" | "ics" | "demo";
  delaLastSyncedAt?: string;
  delaSemester?: string;
  isDemoMode?: boolean;
  demoPersona?: DemoPersonaKey;
  locale?: Locale;
  theme?: ThemeMode;
  densityMode?: DensityMode;
  bedtimeFlowSteps?: BedtimeStepKey[];
  finalsMode?: boolean;
  finalsAnchorHours?: 4.5 | 6.0;
  dormQuietMode?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeadlineItem {
  id: string;
  uid?: string;
  title: string;
  courseCode?: string;
  courseName?: string;
  dueAt: string | null; // ISO-8601, or null for undated Canvas/Dela tasks
  url?: string;
  description?: string;
  source: DeadlineSource;
  status: DeadlineStatus;
  delaStatusLabel?: string; // e.g. "未完成" | "已提交" | "已批改" | "线下 / 无需在线提交"
  concreteNextStep?: string;
  parkedSlot?: string;
  sealedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimetableLesson {
  id: string;
  semester: string;
  courseCode: string;
  courseName: string;
  classroom?: string;
  campus?: string;
  weekday: number; // 1=Mon..7=Sun (Dela convention)
  startPeriod: number;
  endPeriod: number;
  periodsText: string;
  startTime: string; // HH:mm, e.g. "08:00"
  endTime: string; // HH:mm, e.g. "09:40"
  weekNumbers: number[];
}

export interface TomorrowClassAdvice {
  tomorrowWeekday: number; // 1=Mon..7=Sun
  hasEarlyClass: boolean;
  firstClass: TimetableLesson | null;
  recommendedBedtime: string; // HH:mm
  recommendedWakeTime: string; // HH:mm
  headline: string;
  detail: string;
}

export interface DelaSyncCounts {
  courses: number;
  totalTodos: number;
  openCanvasDdls: number;
  doneCanvasDdls: number;
  lessons: number;
}

export interface DelaStatusResponse {
  available: boolean;
  sourceMode: "local_db" | "pushed" | "unavailable";
  lastSyncedAt: string | null;
  semester: string | null;
  counts: DelaSyncCounts;
  morning8amDays: number[];
  tomorrowClassAdvice: TomorrowClassAdvice | null;
  lessons: TimetableLesson[];
}

export interface DelaPushCourse {
  id: string | number;
  name?: string;
  code?: string;
  term?: string;
  archived?: boolean;
}

export interface DelaPushTodo {
  id: string;
  title: string;
  dueAt: string | null;
  status: "open" | "unknown" | "done" | string;
  statusLabel?: string;
  completedAt?: string | null;
  url?: string | null;
  source?: string;
  groupId?: string | null;
  groupLabel?: string | null;
}

export interface DelaPushLesson {
  id?: string | number;
  semester?: string;
  courseCode: string;
  courseName: string;
  classroom?: string | null;
  campus?: string | null;
  weekday: number;
  startPeriod: number;
  endPeriod: number;
  periodsText?: string;
  weekNumbers?: number[];
}

export interface DelaPushPayload {
  semester?: string | null;
  courses?: DelaPushCourse[];
  todos?: DelaPushTodo[];
  lessons?: DelaPushLesson[];
}

export interface AppleHealthRawSample {
  startDate: string; // ISO-8601
  endDate: string; // ISO-8601
  value: string; // Core | Deep | REM | Awake | InBed | Asleep | asleepCore | ...
  sourceName?: string;
}

export interface AppleShortcutIngestPayload {
  date?: string; // YYYY-MM-DD wake date (Asia/Shanghai)
  timezone?: string; // defaults to "Asia/Shanghai"
  sleepSamples: AppleHealthRawSample[];
  hrvSdnnMs?: number | null;
  hrvSamples?: Array<{ date: string; value: number }>;
  restingHeartRateBpm?: number | null;
  heartRateSamples?: Array<{ date: string; value: number }>;
  sourceDeviceHint?: string;
}

export interface SleepStagesBreakdown {
  coreMin: number | null;
  deepMin: number | null;
  remMin: number | null;
  awakeMin: number | null;
  unspecifiedMin: number | null;
}

export interface NormalizedSleepSession {
  id: string;
  sleepDate: string; // YYYY-MM-DD wake-up morning date (Asia/Shanghai)
  tier: WearableTier;
  sourceName: string;
  bedtimeStart: string; // ISO-8601
  wakeTime: string; // ISO-8601
  timeInBedMin: number;
  totalSleepMin: number;
  sleepEfficiencyPct: number | null;
  stages: SleepStagesBreakdown;
  hrvSdnnMs: number | null;
  restingHrBpm: number | null;
  napsCount: number;
  rawSampleCount: number;
  ingestedAt: string;
}

export interface ConcreteNextStepEntry {
  deadlineId?: string;
  taskTitle: string;
  nextStep: string;
  tomorrowSlot: string;
}

export interface EveningShutdownLog {
  id: string;
  eveningDate: string; // YYYY-MM-DD (local evening calendar date)
  sleepDate: string; // YYYY-MM-DD (upcoming wake-up morning date)
  meTimeBudgetMin: number;
  meTimeCompleted: boolean;
  parkedDeadlineIds: string[];
  concreteNextSteps: ConcreteNextStepEntry[];
  cardSealed: boolean;
  ifThenTrigger?: string;
  ifThenAction?: string;
  causeTag?: RootCauseTag;
  tags?: DailyLifestyleTag[];
  lateNightRecoveryUsed: boolean;
  mindfulPauseAbortedCount: number;
  breakpointBookmark?: string;
  bedtimeProxyAt: string; // ISO-8601
  createdAt: string;
}

export interface PacingAdvice {
  headline: string;
  body: string;
  napSuggestion: string;
  cognitiveWindow: string;
}

export interface MorningCheckinLog {
  id: string;
  sleepDate: string; // YYYY-MM-DD
  intendedBedtime: string; // HH:mm
  actualBedtime: string; // ISO-8601
  wakeTime: string; // ISO-8601
  sleepOnsetLatencyMin: number;
  totalSleepMin: number;
  sqsScore: number; // 0-10 Single-Item Sleep Quality Scale
  morningEnergy: 1 | 2 | 3 | 4 | 5;
  causeTag?: RootCauseTag;
  tags?: DailyLifestyleTag[];
  wearableTier: WearableTier;
  linkedSleepSessionId?: string;
  bedtimeDelayGapMin: number; // actual lights-out minus intended bedtime (signed min)
  pacingAdvice: PacingAdvice;
  createdAt: string;
}

export interface PilotMetricsSummary {
  totalDaysLogged: number;
  baselineNights: number;
  interventionNights: number;
  avgBedtimeDelayGapMin: number | null;
  baselineAvgDelayGapMin: number | null;
  interventionAvgDelayGapMin: number | null;
  avgSolMin: number | null;
  avgSqsScore: number | null;
  avgSleepMin: number | null;
  sriScore: number | null; // 0-100 Sleep Regularity Index
  causeBreakdown: Record<RootCauseTag, number>;
  wearableSyncCount: number;
}

export type EnergyZone =
  | "deep_sleep"
  | "wake_ramp"
  | "morning_peak"
  | "afternoon_dip"
  | "second_wind"
  | "wind_down"
  | "melatonin";

export interface EnergyCurvePoint {
  hour: number; // 0..23
  label: string; // "00:00".."23:00"
  energy: number; // 0..100
  zone: EnergyZone;
}

export interface EnergyWindowsSummary {
  morningPeak: string;
  afternoonDip: string;
  secondWind: string;
  melatoninWindow: string;
  currentZoneLabel: string;
  currentAdvice: string;
}

export interface DailyInsightPoint {
  date: string; // YYYY-MM-DD
  weekdayLabel: string; // "周一".."周日"
  sleepHours: number;
  targetHours: number;
  delayGapMin: number;
  sqsScore: number;
  morningEnergy: number;
  has8amNextDay: boolean;
  causeTag: RootCauseTag | null;
}

export interface CauseAttributionSummary {
  total: number;
  dominant: RootCauseTag | null;
  items: Array<{
    key: RootCauseTag;
    label: string;
    count: number;
    pct: number;
  }>;
  actionableTip: string;
}

export interface EarlyClassComparisonSummary {
  earlyNightsCount: number;
  earlyAvgSleepHours: number | null;
  earlyAvgDelayMin: number | null;
  normalNightsCount: number;
  normalAvgSleepHours: number | null;
  normalAvgDelayMin: number | null;
  summaryTip: string;
}

export interface WearableInsightsSummary {
  hasWearableData: boolean;
  latestDate: string | null;
  tier: WearableTier | null;
  totalSleepMin: number | null;
  deepPct: number | null;
  corePct: number | null;
  remPct: number | null;
  awakePct: number | null;
  hrvSdnnMs: number | null;
  restingHrBpm: number | null;
  hrvTrendDeltaMs: number | null;
  interpretation: string;
}

export type CaffeinePresetKey =
  | "americano"
  | "milk_tea"
  | "espresso"
  | "matcha"
  | "custom";

export interface CaffeineLogEntry {
  id: string;
  date: string; // YYYY-MM-DD in Asia/Shanghai
  timeHHmm: string; // HH:mm in Asia/Shanghai
  mg: number;
  presetKey?: CaffeinePresetKey;
  labelZh: string;
  labelEn: string;
  createdAt: string;
}

export interface NapPlanSummary {
  recommendedType: "power_20" | "nasa_26" | "full_90" | "skip";
  windowStart: string;
  windowEnd: string;
  durationMin: number;
  reasonZh: string;
  reasonEn: string;
}

export interface SleepCycleOption {
  cycles: 3 | 4 | 5 | 6;
  sleepHours: number;
  wakeHHmm: string;
  tagZh: string;
  tagEn: string;
}

export interface CaffeineImpactSummary {
  todayTotalMg: number;
  bedtimeResidualMg: number;
  predictedDelayMin: number;
  cutoffAdviceZh: string;
  cutoffAdviceEn: string;
  adjustedEnergyCurve: EnergyCurvePoint[];
}

export interface SelfExperiment {
  id: string;
  presetKey?: string;
  titleZh: string;
  titleEn: string;
  hypothesisZh: string;
  hypothesisEn: string;
  targetDays: number;
  startDate: string;
  active: boolean;
  logs: Array<{ date: string; adhered: boolean }>;
}

export interface ExperimentEvaluation {
  experiment: SelfExperiment;
  adheredDays: number;
  nonAdheredDays: number;
  avgDelayDeltaMin: number | null;
  avgSolDeltaMin: number | null;
  avgSqsDelta: number | null;
  hrvDeltaMs: number | null;
  statusTextZh: string;
  statusTextEn: string;
  ready: boolean;
}

export interface TagDiscovery {
  tag: DailyLifestyleTag;
  labelZh: string;
  labelEn: string;
  count: number;
  avgSolDeltaMin: number | null;
  avgDelayDeltaMin: number | null;
  insightZh: string;
  insightEn: string;
}

export interface SymptomRadarAlert {
  level: "steady" | "watch" | "gentle_rest";
  titleZh: string;
  titleEn: string;
  triggersZh: string[];
  triggersEn: string[];
  recommendationZh: string;
  recommendationEn: string;
}

export interface SocialJetlagSummary {
  weekdayMidSleepHHmm: string | null;
  weekendMidSleepHHmm: string | null;
  jetlagMin: number | null;
  status: "steady" | "mild_drift" | "high_drift";
  sundayTipZh: string;
  sundayTipEn: string;
  weekendAnchorRuleZh: string;
  weekendAnchorRuleEn: string;
}

export interface WeeklyStorySummary {
  periodLabelZh: string;
  periodLabelEn: string;
  daysLogged: number;
  totalProtectedHours: number;
  avgBedtimeHHmm: string | null;
  bedtimeShiftMin: number;
  meTimeNights: number;
  parkedTasksCount: number;
  bestHabitZh: string;
  bestHabitEn: string;
  dominantCauseLabelZh: string;
  dominantCauseLabelEn: string;
  headlineZh: string;
  headlineEn: string;
  nextWeekFocusZh: string;
  nextWeekFocusEn: string;
}

export interface FinalsAnchorSummary {
  enabled: boolean;
  anchorHours: 4.5 | 6.0;
  latestLightsOutHHmm: string;
  wakeTargetHHmm: string;
  noteZh: string;
  noteEn: string;
}

export interface ZeitgeberStatus {
  morningDaylightDoneToday: boolean;
  morningDaylightStreak: number;
  dimLightCueHHmm: string;
  dimLightWindowActive: boolean;
  cueTextZh: string;
  cueTextEn: string;
}

export interface CircadianLifestyleWindows {
  chronotypeLabelZh: string;
  chronotypeLabelEn: string;
  shiftMin: number;
  bestWorkoutWindow: string;
  lateWorkoutCutoff: string;
  heavyMealCutoff: string;
  workoutTipZh: string;
  workoutTipEn: string;
  mealTipZh: string;
  mealTipEn: string;
}

export type HeatmapRiskLevel = "calm" | "busy" | "crunch_ahead";

export interface FourteenDayRiskCell {
  date: string; // YYYY-MM-DD in Asia/Shanghai
  dayLabelZh: string;
  dayLabelEn: string;
  ddlCount: number;
  has8amClass: boolean;
  loadScore: number; // 0..100
  riskLevel: HeatmapRiskLevel;
  taskTitles: string[];
}

export interface SleepBankingPlan {
  active: boolean;
  upcomingCrunchDate: string | null;
  upcomingCrunchCount: number;
  daysUntilCrunch: number | null;
  recommendedExtraMin: number; // 0 | 30 | 45
  headlineZh: string;
  headlineEn: string;
  detailZh: string;
  detailEn: string;
}

export interface ProgressDeltaSummary {
  windowDays: 7 | 14;
  hasEnoughData: boolean; // true when >= 4 logged nights exist in window
  loggedNights: number;
  earlyPeriodAvgDelayMin: number | null;
  recentPeriodAvgDelayMin: number | null;
  delayImprovementMin: number | null; // positive = sleeping earlier now
  sleepHoursDeltaPerNight: number | null;
  consistencyGainPct: number | null;
  headlineZh: string;
  headlineEn: string;
  subtextZh: string;
  subtextEn: string;
}

export type NapDurationOption = 20 | 26 | 90;

export interface NapLogEntry {
  id: string;
  date: string; // YYYY-MM-DD (Asia/Shanghai)
  durationMin: NapDurationOption;
  coffeeNapUsed: boolean;
  startedAt: string; // ISO-8601
  completedAt: string; // ISO-8601
}

export interface InsightsAnalytics {
  energyCurve: EnergyCurvePoint[];
  energyWindows: EnergyWindowsSummary;
  sleepDebtHours: number;
  debtRecoveryTip: string;
  dailySeries: DailyInsightPoint[];
  causeAttribution: CauseAttributionSummary;
  earlyClassComparison: EarlyClassComparisonSummary;
  wearableInsights: WearableInsightsSummary;
  caffeineImpact: CaffeineImpactSummary;
  napPlan: NapPlanSummary;
  cycleOptions: SleepCycleOption[];
  symptomRadar: SymptomRadarAlert;
  socialJetlag: SocialJetlagSummary;
  experimentEvaluation: ExperimentEvaluation | null;
  tagDiscoveries: TagDiscovery[];
  weeklyStory: WeeklyStorySummary;
  finalsAnchor: FinalsAnchorSummary;
  zeitgeber: ZeitgeberStatus;
  circadianLifestyleWindows: CircadianLifestyleWindows;
  fourteenDayHeatmap: FourteenDayRiskCell[];
  sleepBanking: SleepBankingPlan;
  progressDelta7d: ProgressDeltaSummary;
  progressDelta14d: ProgressDeltaSummary;
  todayNapLogged?: NapLogEntry | null;
}

export type TimeBlockKind =
  | "class"
  | "deep_work"
  | "light_task"
  | "nap"
  | "wind_down";

export interface TimeBlockRecommendation {
  id: string;
  deadlineId?: string;
  kind: TimeBlockKind;
  title: string;
  titleEn?: string;
  courseCode?: string;
  startHHmm: string;
  endHHmm: string;
  date: string; // YYYY-MM-DD in Asia/Shanghai
  energyZone: EnergyZone;
  reasonZh: string;
  reasonEn: string;
  accepted: boolean;
}

export interface SoundMixPreset {
  id: string;
  nameZh: string;
  nameEn: string;
  layers: {
    brownNoise: number;
    rain: number;
    nightLibrary: number;
    softWind: number;
  };
  timerMin: number;
}

export type CoachQuestionId =
  | "can_i_drink_coffee"
  | "early_class_ddl_unfinished"
  | "weekend_sleep_in"
  | "tired_despite_sleep"
  | "cant_fall_asleep_now"
  | "finals_damage_control";

export type CoachSuggestedActionType =
  | "open_nap"
  | "open_ritual"
  | "open_zen"
  | "enable_finals"
  | "open_caffeine"
  | "open_planner";

export interface CoachAnswer {
  intent: CoachQuestionId;
  answerTitleZh: string;
  answerTitleEn: string;
  answerBodyZh: string;
  answerBodyEn: string;
  dataPointsUsed: string[];
  suggestedAction?: {
    type: CoachSuggestedActionType;
    labelZh: string;
    labelEn: string;
  };
}

export interface SleepStoreSnapshot {
  profile: UserProfile;
  deadlines: DeadlineItem[];
  timetableLessons: TimetableLesson[];
  sleepSessions: NormalizedSleepSession[];
  eveningShutdowns: EveningShutdownLog[];
  morningCheckins: MorningCheckinLog[];
  caffeineLogs?: CaffeineLogEntry[];
  napLogs?: NapLogEntry[];
  acceptedPlannerBlocks?: TimeBlockRecommendation[];
  experiments?: SelfExperiment[];
  morningDaylightDates?: string[];
  pilotSurveys?: PilotSurveyEntry[];
}
