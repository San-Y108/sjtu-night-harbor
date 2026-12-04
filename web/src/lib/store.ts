import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_BEDTIME_FLOW_STEPS, normalizeBedtimeFlowSteps } from "./bedtime-flow";
import { buildSjtu7DayShowcase, normalizeDemoPersona } from "./demo-seed";
import { getShanghaiDateStr } from "./sleep-metrics";
import type {
  CaffeineLogEntry,
  DeadlineItem,
  DemoPersonaKey,
  EveningShutdownLog,
  Locale,
  MorningCheckinLog,
  NapLogEntry,
  NormalizedSleepSession,
  PilotSurveyEntry,
  SelfExperiment,
  SleepStoreSnapshot,
  ThemeMode,
  TimeBlockRecommendation,
  TimetableLesson,
  UserProfile,
} from "./types";
import { DEFAULT_USER_ID, isVercelRuntime, sanitizeVisitorId } from "./visitor";

export interface DelaReplaceInput {
  deadlines: DeadlineItem[];
  lessons: TimetableLesson[];
  morning8amDays: number[];
  semester: string | null;
  syncedAt: string;
}

export interface CanvasApiReplaceInput {
  items: DeadlineItem[];
  lessons: TimetableLesson[];
  coursesCount: number;
  morning8amDays: number[];
  syncedAt: string;
}

export interface SleepRepository {
  getSnapshot(): Promise<SleepStoreSnapshot>;
  getProfile(): Promise<UserProfile>;
  updateProfile(patch: Partial<UserProfile>): Promise<UserProfile>;
  listDeadlines(): Promise<DeadlineItem[]>;
  replaceCanvasDeadlines(
    source: "canvas_ics" | "canvas_demo",
    items: DeadlineItem[],
  ): Promise<DeadlineItem[]>;
  replaceCanvasApiData(input: CanvasApiReplaceInput): Promise<{
    deadlines: DeadlineItem[];
    lessons: TimetableLesson[];
    profile: UserProfile;
  }>;
  replaceDelaData(input: DelaReplaceInput): Promise<{
    deadlines: DeadlineItem[];
    lessons: TimetableLesson[];
    profile: UserProfile;
  }>;
  clearDemoData(): Promise<SleepStoreSnapshot>;
  loadDemoData(locale?: Locale, preset?: DemoPersonaKey): Promise<SleepStoreSnapshot>;
  addDeadline(item: DeadlineItem): Promise<DeadlineItem>;
  updateDeadline(id: string, patch: Partial<DeadlineItem>): Promise<DeadlineItem | null>;
  upsertSleepSession(session: NormalizedSleepSession): Promise<NormalizedSleepSession>;
  listSleepSessions(): Promise<NormalizedSleepSession[]>;
  addEveningShutdown(log: EveningShutdownLog): Promise<EveningShutdownLog>;
  listEveningShutdowns(): Promise<EveningShutdownLog[]>;
  upsertMorningCheckin(log: MorningCheckinLog): Promise<MorningCheckinLog>;
  listMorningCheckins(): Promise<MorningCheckinLog[]>;
  listCaffeineLogs(dateStr?: string): Promise<CaffeineLogEntry[]>;
  addCaffeineLog(entry: CaffeineLogEntry): Promise<CaffeineLogEntry>;
  deleteCaffeineLog(id: string): Promise<boolean>;
  addNapLog(
    entry: NapLogEntry,
    options?: { caffeineEntry?: CaffeineLogEntry; nextSleepDate?: string },
  ): Promise<NapLogEntry>;
  savePlannerBlocks(
    dateStr: string,
    blocks: TimeBlockRecommendation[],
    deadlinePatches?: Array<{
      id: string;
      status?: "active" | "parked" | "done";
      parkedSlot?: string;
      sealedAt?: string;
    }>,
  ): Promise<SleepStoreSnapshot>;
  clearPlannerBlocks(dateStr: string): Promise<SleepStoreSnapshot>;
  listExperiments(): Promise<SelfExperiment[]>;
  saveExperiments(experiments: SelfExperiment[]): Promise<SelfExperiment[]>;
  toggleMorningDaylightDate(
    dateStr: string,
    forceValue?: boolean,
  ): Promise<{ morningDaylightDates: string[]; done: boolean }>;
  importBackupSnapshot(
    mode: "merge" | "replace",
    incoming: SleepStoreSnapshot,
  ): Promise<SleepStoreSnapshot>;
  listPilotSurveys(): Promise<PilotSurveyEntry[]>;
  upsertPilotSurvey(entry: PilotSurveyEntry): Promise<PilotSurveyEntry[]>;
}

interface SnapshotPersistenceAdapter {
  load(): Promise<SleepStoreSnapshot | null>;
  save(snapshot: SleepStoreSnapshot): Promise<void>;
}

export function compareDeadlines(a: DeadlineItem, b: DeadlineItem): number {
  if (a.dueAt && b.dueAt) return a.dueAt.localeCompare(b.dueAt);
  if (a.dueAt && !b.dueAt) return -1;
  if (!a.dueAt && b.dueAt) return 1;
  return a.title.localeCompare(b.title);
}

export function createInitialSnapshot(
  userId = DEFAULT_USER_ID,
  now = new Date(),
  locale: Locale = "zh",
  theme: ThemeMode = "dark",
): SleepStoreSnapshot {
  const iso = now.toISOString();
  const todayStr = getShanghaiDateStr(now);
  const shortcutToken =
    userId !== DEFAULT_USER_ID
      ? `nh_tok_${randomBytes(8).toString("hex")}`
      : process.env.SLEEP_SHORTCUT_TOKEN || "sjtu-sleep-dev-token";

  const showcase = buildSjtu7DayShowcase(now, locale, "ddl_sprinter");

  return {
    profile: {
      id: userId,
      displayName: locale === "en" ? "SJTU Student" : "交大同学",
      targetBedtime: showcase.profileOverrides.targetBedtime,
      wakeTimeTarget: showcase.profileOverrides.wakeTimeTarget,
      chronotype: showcase.profileOverrides.chronotype,
      morning8amDays: showcase.morning8amDays,
      chosenHelpers: ["grayscale", "mindful_pause_shortcut"],
      meTimeMinutes: showcase.profileOverrides.meTimeMinutes,
      shortcutToken,
      pilotPhase: "baseline",
      pilotStartDate: todayStr,
      isDemoMode: true,
      demoPersona: showcase.preset,
      locale,
      theme,
      densityMode: "auto",
      bedtimeFlowSteps: [...DEFAULT_BEDTIME_FLOW_STEPS],
      finalsMode: false,
      finalsAnchorHours: 6.0,
      dormQuietMode: false,
      createdAt: iso,
      updatedAt: iso,
    },
    deadlines: showcase.deadlines,
    timetableLessons: showcase.timetableLessons,
    sleepSessions: showcase.sleepSessions,
    eveningShutdowns: showcase.eveningShutdowns,
    morningCheckins: showcase.morningCheckins,
    caffeineLogs: showcase.caffeineLogs,
    napLogs: [],
    acceptedPlannerBlocks: [],
    experiments: showcase.experiments,
    morningDaylightDates: showcase.morningDaylightDates,
    pilotSurveys: [],
  };
}

function stripDemoRecords(snap: SleepStoreSnapshot): SleepStoreSnapshot {
  const remainingLessons = snap.timetableLessons.filter((l) => !l.id.startsWith("demo_lesson_"));
  const hasRealLessons = remainingLessons.length > 0;
  const remainingCheckins = snap.morningCheckins.filter((c) => !c.id.startsWith("demo_chk_"));
  return {
    ...snap,
    deadlines: snap.deadlines.filter((d) => d.source !== "canvas_demo"),
    timetableLessons: remainingLessons,
    sleepSessions: snap.sleepSessions.filter((s) => !s.id.startsWith("demo_slp_")),
    eveningShutdowns: snap.eveningShutdowns.filter((s) => !s.id.startsWith("demo_shd_")),
    morningCheckins: remainingCheckins,
    caffeineLogs: (snap.caffeineLogs ?? []).filter((c) => !c.id.startsWith("demo_")),
    napLogs: (snap.napLogs ?? []).filter((n) => !n.id.startsWith("demo_")),
    acceptedPlannerBlocks: (snap.acceptedPlannerBlocks ?? []).filter(
      (b) =>
        !b.id.startsWith("demo_") &&
        !b.deadlineId?.startsWith("demo_") &&
        (hasRealLessons || b.kind !== "class"),
    ),
    experiments: (snap.experiments ?? []).filter((e) => !e.id.startsWith("demo_exp_")),
    morningDaylightDates:
      remainingCheckins.length === 0 && snap.profile.isDemoMode
        ? []
        : (snap.morningDaylightDates ?? []),
    pilotSurveys: (snap.pilotSurveys ?? []).filter((s) => !s.id.startsWith("demo_")),
  };
}

function mergeShowcaseIntoSnapshot(
  baseSnap: SleepStoreSnapshot,
  locale: Locale,
  now = new Date(),
  options?: {
    restoreDemoCaffeine?: boolean;
    preset?: DemoPersonaKey;
    applyPresetOverrides?: boolean;
  },
): SleepStoreSnapshot {
  const prevDemoById = new Map<string, DeadlineItem>();
  for (const d of baseSnap.deadlines) {
    if (d.source === "canvas_demo") prevDemoById.set(d.id, d);
  }
  const existingDemoCaffeine = (baseSnap.caffeineLogs ?? []).filter((c) =>
    c.id.startsWith("demo_"),
  );
  const existingDemoExperiments = (baseSnap.experiments ?? []).filter((e) =>
    e.id.startsWith("demo_exp_"),
  );

  const preset = normalizeDemoPersona(options?.preset ?? baseSnap.profile.demoPersona);
  const cleaned = stripDemoRecords(baseSnap);
  const showcase = buildSjtu7DayShowcase(now, locale, preset);

  const realCheckinDates = new Set(cleaned.morningCheckins.map((c) => c.sleepDate));
  const realSessionDates = new Set(cleaned.sleepSessions.map((s) => s.sleepDate));
  const realShutdownDates = new Set(cleaned.eveningShutdowns.map((s) => s.sleepDate));
  const realDeadlineUids = new Set(cleaned.deadlines.map((d) => d.uid).filter(Boolean));

  const localizedDemoDeadlines = showcase.deadlines
    .filter((d) => !d.uid || !realDeadlineUids.has(d.uid))
    .map((d) => {
      const prev = prevDemoById.get(d.id);
      if (!prev) return d;
      return {
        ...d,
        status: prev.status,
        concreteNextStep: prev.concreteNextStep ?? d.concreteNextStep,
        parkedSlot: prev.parkedSlot ?? d.parkedSlot,
        sealedAt: prev.sealedAt ?? d.sealedAt,
        completedAt: prev.completedAt ?? d.completedAt,
      };
    });

  const mergedDeadlines = [...cleaned.deadlines, ...localizedDemoDeadlines].sort(compareDeadlines);

  const mergedSessions = [
    ...cleaned.sleepSessions,
    ...showcase.sleepSessions.filter((s) => !realSessionDates.has(s.sleepDate)),
  ].sort((a, b) => b.sleepDate.localeCompare(a.sleepDate));

  const mergedShutdowns = [
    ...cleaned.eveningShutdowns,
    ...showcase.eveningShutdowns.filter((s) => !realShutdownDates.has(s.sleepDate)),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const mergedCheckins = [
    ...cleaned.morningCheckins,
    ...showcase.morningCheckins.filter((c) => !realCheckinDates.has(c.sleepDate)),
  ].sort((a, b) => b.sleepDate.localeCompare(a.sleepDate));

  const realCaffeine = cleaned.caffeineLogs ?? [];
  const demoCaffeineToKeep =
    options?.restoreDemoCaffeine || options?.applyPresetOverrides
      ? showcase.caffeineLogs
      : existingDemoCaffeine;
  const mergedCaffeine = [...realCaffeine, ...demoCaffeineToKeep].sort((a, b) =>
    a.date === b.date ? a.timeHHmm.localeCompare(b.timeHHmm) : b.date.localeCompare(a.date),
  );

  const realExperiments = cleaned.experiments ?? [];
  const demoExperimentsToKeep = options?.applyPresetOverrides
    ? showcase.experiments
    : existingDemoExperiments;
  const mergedExperiments = [...demoExperimentsToKeep, ...realExperiments];

  const hasRealLessons = cleaned.timetableLessons.length > 0;
  const mergedLessons = hasRealLessons ? cleaned.timetableLessons : showcase.timetableLessons;

  const nextProfile: UserProfile = options?.applyPresetOverrides
    ? {
        ...cleaned.profile,
        isDemoMode: true,
        demoPersona: showcase.preset,
        targetBedtime: showcase.profileOverrides.targetBedtime,
        wakeTimeTarget: showcase.profileOverrides.wakeTimeTarget,
        chronotype: showcase.profileOverrides.chronotype,
        meTimeMinutes: showcase.profileOverrides.meTimeMinutes,
        morning8amDays: hasRealLessons ? cleaned.profile.morning8amDays : showcase.morning8amDays,
        updatedAt: now.toISOString(),
      }
    : {
        ...cleaned.profile,
        isDemoMode: true,
        demoPersona: showcase.preset,
        morning8amDays: hasRealLessons ? cleaned.profile.morning8amDays : showcase.morning8amDays,
        updatedAt: now.toISOString(),
      };

  return {
    profile: nextProfile,
    deadlines: mergedDeadlines,
    timetableLessons: mergedLessons,
    sleepSessions: mergedSessions,
    eveningShutdowns: mergedShutdowns,
    morningCheckins: mergedCheckins,
    caffeineLogs: mergedCaffeine,
    napLogs: options?.applyPresetOverrides
      ? (cleaned.napLogs ?? [])
      : (baseSnap.napLogs ?? []),
    acceptedPlannerBlocks: options?.applyPresetOverrides
      ? (cleaned.acceptedPlannerBlocks ?? [])
      : (baseSnap.acceptedPlannerBlocks ?? []),
    experiments: mergedExperiments,
    morningDaylightDates: options?.applyPresetOverrides
      ? Array.from(
          new Set([...(cleaned.morningDaylightDates ?? []), ...showcase.morningDaylightDates]),
        ).sort()
      : (baseSnap.morningDaylightDates ?? []),
    pilotSurveys: baseSnap.pilotSurveys ?? [],
  };
}

export function localizeSnapshotForLocale(
  snap: SleepStoreSnapshot,
  locale: Locale,
  now = new Date(),
): SleepStoreSnapshot {
  const withLocale: SleepStoreSnapshot = {
    ...snap,
    profile: {
      ...snap.profile,
      locale,
    },
  };
  if (!snap.profile.isDemoMode) {
    return withLocale;
  }
  return mergeShowcaseIntoSnapshot(withLocale, locale, now);
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function hasOversizedString(val: unknown, depth = 0): boolean {
  if (depth > 8) return true;
  if (typeof val === "string") return val.length > 10000;
  if (Array.isArray(val)) {
    if (val.length > 2000) return true;
    return val.some((item) => hasOversizedString(item, depth + 1));
  }
  if (isPlainObject(val)) {
    return Object.values(val).some((v) => hasOversizedString(v, depth + 1));
  }
  return false;
}

function mergeByKey<T>(
  existing: T[],
  incoming: T[],
  keyFn: (item: T) => string,
): T[] {
  const map = new Map<string, T>();
  for (const item of existing) {
    map.set(keyFn(item), item);
  }
  for (const item of incoming) {
    map.set(keyFn(item), item);
  }
  return Array.from(map.values());
}

/**
 * Strictly validate an imported Night Harbor JSON backup envelope before merging or replacing state.
 */
export function validateAndNormalizeBackupPayload(
  raw: unknown,
): { ok: true; snapshot: SleepStoreSnapshot } | { ok: false; error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "备份文件必须是有效的 JSON 对象 / Backup must be a JSON object." };
  }
  if (hasOversizedString(raw)) {
    return { ok: false, error: "备份包含超长字段或异常嵌套 / Oversized field or excessive nesting." };
  }
  const snapRaw = raw.snapshot;
  if (!isPlainObject(snapRaw)) {
    return { ok: false, error: "缺少 snapshot 对象 / Missing snapshot object." };
  }
  const profRaw = snapRaw.profile;
  if (!isPlainObject(profRaw)) {
    return { ok: false, error: "缺少 snapshot.profile / Missing snapshot.profile." };
  }
  if (
    typeof profRaw.targetBedtime !== "string" ||
    !/^\d{2}:\d{2}$/.test(profRaw.targetBedtime) ||
    typeof profRaw.wakeTimeTarget !== "string" ||
    !/^\d{2}:\d{2}$/.test(profRaw.wakeTimeTarget)
  ) {
    return {
      ok: false,
      error: "profile.targetBedtime 与 wakeTimeTarget 必须为 HH:mm 格式 / Invalid bedtime or wake time.",
    };
  }

  const objectArrayKeys = [
    "deadlines",
    "timetableLessons",
    "sleepSessions",
    "eveningShutdowns",
    "morningCheckins",
    "caffeineLogs",
    "napLogs",
    "acceptedPlannerBlocks",
    "experiments",
    "pilotSurveys",
  ] as const;

  for (const key of objectArrayKeys) {
    const val = snapRaw[key];
    if (val !== undefined) {
      if (!Array.isArray(val) || val.some((item) => !isPlainObject(item))) {
        return {
          ok: false,
          error: `snapshot.${key} 必须是对象数组 / snapshot.${key} must be an array of objects.`,
        };
      }
    }
  }

  if (snapRaw.morningDaylightDates !== undefined) {
    if (
      !Array.isArray(snapRaw.morningDaylightDates) ||
      snapRaw.morningDaylightDates.some(
        (d) => typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d),
      )
    ) {
      return {
        ok: false,
        error: "snapshot.morningDaylightDates 必须是 YYYY-MM-DD 数组",
      };
    }
  }

  const safeProfileObj: Record<string, unknown> = { ...profRaw };
  delete safeProfileObj.canvasToken;
  delete safeProfileObj.shortcutToken;

  const normalized = normalizeLoadedSnapshot(
    {
      profile: safeProfileObj as unknown as UserProfile,
      deadlines: (snapRaw.deadlines as DeadlineItem[] | undefined) ?? [],
      timetableLessons: (snapRaw.timetableLessons as TimetableLesson[] | undefined) ?? [],
      sleepSessions: (snapRaw.sleepSessions as NormalizedSleepSession[] | undefined) ?? [],
      eveningShutdowns: (snapRaw.eveningShutdowns as EveningShutdownLog[] | undefined) ?? [],
      morningCheckins: (snapRaw.morningCheckins as MorningCheckinLog[] | undefined) ?? [],
      caffeineLogs: (snapRaw.caffeineLogs as CaffeineLogEntry[] | undefined) ?? [],
      napLogs: (snapRaw.napLogs as NapLogEntry[] | undefined) ?? [],
      acceptedPlannerBlocks:
        (snapRaw.acceptedPlannerBlocks as TimeBlockRecommendation[] | undefined) ?? [],
      experiments: (snapRaw.experiments as SelfExperiment[] | undefined) ?? [],
      morningDaylightDates: (snapRaw.morningDaylightDates as string[] | undefined) ?? [],
      pilotSurveys: (snapRaw.pilotSurveys as PilotSurveyEntry[] | undefined) ?? [],
    },
    typeof profRaw.id === "string" && profRaw.id ? profRaw.id : DEFAULT_USER_ID,
  );

  return { ok: true, snapshot: normalized };
}

function normalizeLoadedSnapshot(
  parsed: SleepStoreSnapshot,
  userId: string,
): SleepStoreSnapshot {
  return {
    profile: {
      ...parsed.profile,
      id: parsed.profile.id || userId,
      chronotype: parsed.profile.chronotype || "intermediate",
      chronotypeQuizAnswers: Array.isArray(parsed.profile.chronotypeQuizAnswers)
        ? parsed.profile.chronotypeQuizAnswers
        : undefined,
      chronotypeScore:
        typeof parsed.profile.chronotypeScore === "number"
          ? parsed.profile.chronotypeScore
          : undefined,
      chronotypeShiftMin:
        typeof parsed.profile.chronotypeShiftMin === "number"
          ? parsed.profile.chronotypeShiftMin
          : undefined,
      densityMode: parsed.profile.densityMode ?? "auto",
      bedtimeFlowSteps: normalizeBedtimeFlowSteps(parsed.profile.bedtimeFlowSteps),
      finalsMode: parsed.profile.finalsMode ?? false,
      finalsAnchorHours: parsed.profile.finalsAnchorHours === 4.5 ? 4.5 : 6.0,
      dormQuietMode: parsed.profile.dormQuietMode ?? false,
    },
    deadlines: parsed.deadlines ?? [],
    timetableLessons: parsed.timetableLessons ?? [],
    sleepSessions: parsed.sleepSessions ?? [],
    eveningShutdowns: parsed.eveningShutdowns ?? [],
    morningCheckins: parsed.morningCheckins ?? [],
    caffeineLogs: parsed.caffeineLogs ?? [],
    napLogs: parsed.napLogs ?? [],
    acceptedPlannerBlocks: parsed.acceptedPlannerBlocks ?? [],
    experiments: parsed.experiments ?? [],
    morningDaylightDates: parsed.morningDaylightDates ?? [],
    pilotSurveys: parsed.pilotSurveys ?? [],
  };
}

class FileSnapshotAdapter implements SnapshotPersistenceAdapter {
  constructor(private readonly filePath: string) {}

  async load(): Promise<SleepStoreSnapshot | null> {
    try {
      const raw = await readFile(this.filePath, "utf-8");
      const parsed = JSON.parse(raw) as SleepStoreSnapshot;
      if (!parsed || !parsed.profile) {
        return null;
      }
      return parsed;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "ENOENT" || err instanceof SyntaxError) {
        return null;
      }
      throw err;
    }
  }

  async save(snapshot: SleepStoreSnapshot): Promise<void> {
    const dir = path.dirname(this.filePath);
    await mkdir(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmpPath, JSON.stringify(snapshot, null, 2), "utf-8");
    await rename(tmpPath, this.filePath);
  }
}

class UpstashRestAdapter implements SnapshotPersistenceAdapter {
  constructor(
    private readonly restUrl: string,
    private readonly restToken: string,
    private readonly key: string,
  ) {}

  private async runCommand<T>(command: unknown[]): Promise<T> {
    const res = await fetch(this.restUrl.replace(/\/$/, ""), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`Upstash REST error (${res.status})`);
    }
    const data = (await res.json()) as { result?: T; error?: string };
    if (data.error) {
      throw new Error(`Upstash REST command error: ${data.error}`);
    }
    return data.result as T;
  }

  async load(): Promise<SleepStoreSnapshot | null> {
    const raw = await this.runCommand<string | null>(["GET", this.key]);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as SleepStoreSnapshot;
      return parsed && parsed.profile ? parsed : null;
    } catch {
      return null;
    }
  }

  async save(snapshot: SleepStoreSnapshot): Promise<void> {
    await this.runCommand<string>(["SET", this.key, JSON.stringify(snapshot)]);
  }
}

class AdapterSleepRepository implements SleepRepository {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly userId: string,
    private readonly adapter: SnapshotPersistenceAdapter,
  ) {}

  private async ensureLoaded(): Promise<SleepStoreSnapshot> {
    const existing = await this.adapter.load();
    if (existing) {
      return normalizeLoadedSnapshot(existing, this.userId);
    }
    const seed = createInitialSnapshot(this.userId);
    await this.adapter.save(seed);
    return seed;
  }

  private runSerialized<T>(
    fn: (snapshot: SleepStoreSnapshot) => Promise<{ next?: SleepStoreSnapshot; result: T }>,
  ): Promise<T> {
    const task = this.writeQueue.then(async () => {
      const current = await this.ensureLoaded();
      const { next, result } = await fn(current);
      if (next) {
        await this.adapter.save(next);
      }
      return result;
    });
    this.writeQueue = task.then(
      () => undefined,
      () => undefined,
    );
    return task;
  }

  async getSnapshot(): Promise<SleepStoreSnapshot> {
    return this.ensureLoaded();
  }

  async getProfile(): Promise<UserProfile> {
    const snap = await this.ensureLoaded();
    return snap.profile;
  }

  async updateProfile(patch: Partial<UserProfile>): Promise<UserProfile> {
    return this.runSerialized(async (snap) => {
      const updated: UserProfile = {
        ...snap.profile,
        ...patch,
        id: snap.profile.id,
        updatedAt: new Date().toISOString(),
      };
      const nextSnap =
        patch.locale && updated.isDemoMode
          ? mergeShowcaseIntoSnapshot({ ...snap, profile: updated }, patch.locale)
          : { ...snap, profile: updated };
      return {
        next: nextSnap,
        result: nextSnap.profile,
      };
    });
  }

  async listDeadlines(): Promise<DeadlineItem[]> {
    const snap = await this.ensureLoaded();
    return [...snap.deadlines].sort(compareDeadlines);
  }

  async replaceCanvasDeadlines(
    source: "canvas_ics" | "canvas_demo",
    incoming: DeadlineItem[],
  ): Promise<DeadlineItem[]> {
    return this.runSerialized(async (rawSnap) => {
      const snap = source === "canvas_ics" && rawSnap.profile.isDemoMode
        ? stripDemoRecords(rawSnap)
        : rawSnap;

      const existingByUid = new Map<string, DeadlineItem>();
      for (const d of snap.deadlines) {
        if (d.uid) existingByUid.set(d.uid, d);
      }

      const preservedOthers = snap.deadlines.filter(
        (d) => d.source === "manual" || d.source === "dela_canvas" || d.source === "dela_todo",
      );
      const mergedCanvas = incoming.map((item) => {
        const prev = item.uid ? existingByUid.get(item.uid) : undefined;
        if (!prev) return item;
        return {
          ...item,
          id: prev.id,
          status: prev.status,
          concreteNextStep: prev.concreteNextStep,
          parkedSlot: prev.parkedSlot,
          sealedAt: prev.sealedAt,
          completedAt: prev.completedAt,
          createdAt: prev.createdAt,
        };
      });

      const nextDeadlines = [...preservedOthers, ...mergedCanvas].sort(compareDeadlines);
      const nextProfile: UserProfile =
        source === "canvas_ics"
          ? {
              ...snap.profile,
              isDemoMode: false,
              canvasSyncMode: "ics",
              updatedAt: new Date().toISOString(),
            }
          : {
              ...snap.profile,
              canvasSyncMode: "demo",
              updatedAt: new Date().toISOString(),
            };

      return {
        next: { ...snap, profile: nextProfile, deadlines: nextDeadlines },
        result: nextDeadlines,
      };
    });
  }

  async replaceCanvasApiData(input: CanvasApiReplaceInput): Promise<{
    deadlines: DeadlineItem[];
    lessons: TimetableLesson[];
    profile: UserProfile;
  }> {
    return this.runSerialized(async (rawSnap) => {
      const snap = rawSnap.profile.isDemoMode ? stripDemoRecords(rawSnap) : rawSnap;
      const existingById = new Map<string, DeadlineItem>();
      const existingByUid = new Map<string, DeadlineItem>();
      for (const d of snap.deadlines) {
        existingById.set(d.id, d);
        if (d.uid) existingByUid.set(d.uid, d);
      }

      const preservedOthers = snap.deadlines.filter(
        (d) => d.source === "manual" || d.source === "dela_canvas" || d.source === "dela_todo",
      );

      const mergedCanvas = input.items.map((item) => {
        const prev = existingById.get(item.id) ?? (item.uid ? existingByUid.get(item.uid) : undefined);
        if (!prev) return item;
        const resolvedStatus = item.status === "done" ? "done" : prev.status;
        return {
          ...item,
          id: prev.id,
          status: resolvedStatus,
          concreteNextStep: prev.concreteNextStep,
          parkedSlot: prev.parkedSlot,
          sealedAt: prev.sealedAt,
          completedAt:
            resolvedStatus === "done"
              ? item.completedAt || prev.completedAt || input.syncedAt
              : undefined,
          createdAt: prev.createdAt,
        };
      });

      const nextDeadlines = [...preservedOthers, ...mergedCanvas].sort(compareDeadlines);
      const preservedLessons = snap.timetableLessons.filter(
        (l) => !l.id.startsWith("canvas_lesson_"),
      );
      const nextLessons = [...preservedLessons, ...input.lessons];
      const mergedMorning8amDays =
        input.morning8amDays.length > 0
          ? Array.from(
              new Set([
                ...(preservedLessons.length > 0 ? snap.profile.morning8amDays : []),
                ...input.morning8amDays,
              ]),
            ).sort((a, b) => a - b)
          : snap.profile.morning8amDays;

      const nextProfile: UserProfile = {
        ...snap.profile,
        morning8amDays: mergedMorning8amDays,
        canvasLastSyncedAt: input.syncedAt,
        canvasCoursesCount: input.coursesCount,
        canvasSyncMode: "canvas_api",
        isDemoMode: false,
        updatedAt: input.syncedAt,
      };

      const nextSnap: SleepStoreSnapshot = {
        ...snap,
        profile: nextProfile,
        deadlines: nextDeadlines,
        timetableLessons: nextLessons,
      };

      return {
        next: nextSnap,
        result: {
          deadlines: nextDeadlines,
          lessons: nextLessons,
          profile: nextProfile,
        },
      };
    });
  }

  async replaceDelaData(input: DelaReplaceInput): Promise<{
    deadlines: DeadlineItem[];
    lessons: TimetableLesson[];
    profile: UserProfile;
  }> {
    return this.runSerialized(async (rawSnap) => {
      const snap = rawSnap.profile.isDemoMode ? stripDemoRecords(rawSnap) : rawSnap;
      const existingByUid = new Map<string, DeadlineItem>();
      for (const d of snap.deadlines) {
        if (d.uid) existingByUid.set(d.uid, d);
      }

      const preserved = snap.deadlines.filter(
        (d) => d.source === "manual" || d.source === "canvas_ics" || d.source === "canvas_api",
      );

      const mergedDela = input.deadlines.map((item) => {
        const prev = item.uid ? existingByUid.get(item.uid) : undefined;
        if (!prev) return item;

        const resolvedStatus = item.status === "done" ? "done" : prev.status;
        return {
          ...item,
          id: prev.id,
          status: resolvedStatus,
          concreteNextStep: prev.concreteNextStep,
          parkedSlot: prev.parkedSlot,
          sealedAt: prev.sealedAt,
          completedAt:
            resolvedStatus === "done"
              ? item.completedAt || prev.completedAt || input.syncedAt
              : undefined,
          createdAt: prev.createdAt,
        };
      });

      const nextDeadlines = [...preserved, ...mergedDela].sort(compareDeadlines);
      const nextLessons = input.lessons.length > 0 ? input.lessons : snap.timetableLessons;
      const nextProfile: UserProfile = {
        ...snap.profile,
        morning8amDays:
          input.lessons.length > 0 ? input.morning8amDays : snap.profile.morning8amDays,
        delaLastSyncedAt: input.syncedAt,
        delaSemester: input.semester ?? snap.profile.delaSemester,
        isDemoMode: false,
        updatedAt: input.syncedAt,
      };

      const nextSnap: SleepStoreSnapshot = {
        ...snap,
        profile: nextProfile,
        deadlines: nextDeadlines,
        timetableLessons: nextLessons,
      };

      return {
        next: nextSnap,
        result: {
          deadlines: nextDeadlines,
          lessons: nextLessons,
          profile: nextProfile,
        },
      };
    });
  }

  async clearDemoData(): Promise<SleepStoreSnapshot> {
    return this.runSerialized(async (snap) => {
      const cleaned = stripDemoRecords(snap);
      const hasRealLessons = cleaned.timetableLessons.length > 0;
      const nextProfile: UserProfile = {
        ...cleaned.profile,
        isDemoMode: false,
        morning8amDays: hasRealLessons ? cleaned.profile.morning8amDays : [],
        updatedAt: new Date().toISOString(),
      };
      const nextSnap: SleepStoreSnapshot = {
        ...cleaned,
        profile: nextProfile,
      };
      return { next: nextSnap, result: nextSnap };
    });
  }

  async loadDemoData(locale?: Locale, preset?: DemoPersonaKey): Promise<SleepStoreSnapshot> {
    return this.runSerialized(async (snap) => {
      const effectiveLocale: Locale =
        locale ?? (snap.profile.locale === "en" ? "en" : "zh");
      const targetPreset = normalizeDemoPersona(preset ?? snap.profile.demoPersona);
      const nextSnap = mergeShowcaseIntoSnapshot(snap, effectiveLocale, new Date(), {
        restoreDemoCaffeine: true,
        preset: targetPreset,
        applyPresetOverrides: true,
      });
      return { next: nextSnap, result: nextSnap };
    });
  }

  async addDeadline(item: DeadlineItem): Promise<DeadlineItem> {
    return this.runSerialized(async (snap) => {
      const nextDeadlines = [...snap.deadlines, item].sort(compareDeadlines);
      return {
        next: { ...snap, deadlines: nextDeadlines },
        result: item,
      };
    });
  }

  async updateDeadline(id: string, patch: Partial<DeadlineItem>): Promise<DeadlineItem | null> {
    return this.runSerialized(async (snap) => {
      const idx = snap.deadlines.findIndex((d) => d.id === id);
      if (idx === -1) return { result: null };
      const updated: DeadlineItem = {
        ...snap.deadlines[idx],
        ...patch,
        id,
        updatedAt: new Date().toISOString(),
      };
      const nextDeadlines = [...snap.deadlines];
      nextDeadlines[idx] = updated;
      return {
        next: { ...snap, deadlines: nextDeadlines },
        result: updated,
      };
    });
  }

  async upsertSleepSession(session: NormalizedSleepSession): Promise<NormalizedSleepSession> {
    return this.runSerialized(async (snap) => {
      const filtered = snap.sleepSessions.filter((s) => s.sleepDate !== session.sleepDate);
      const nextSessions = [session, ...filtered].sort((a, b) =>
        b.sleepDate.localeCompare(a.sleepDate),
      );
      return {
        next: { ...snap, sleepSessions: nextSessions },
        result: session,
      };
    });
  }

  async listSleepSessions(): Promise<NormalizedSleepSession[]> {
    const snap = await this.ensureLoaded();
    return [...snap.sleepSessions].sort((a, b) => b.sleepDate.localeCompare(a.sleepDate));
  }

  async addEveningShutdown(log: EveningShutdownLog): Promise<EveningShutdownLog> {
    return this.runSerialized(async (snap) => {
      const nextShutdowns = [log, ...snap.eveningShutdowns].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
      return {
        next: { ...snap, eveningShutdowns: nextShutdowns },
        result: log,
      };
    });
  }

  async listEveningShutdowns(): Promise<EveningShutdownLog[]> {
    const snap = await this.ensureLoaded();
    return [...snap.eveningShutdowns].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async upsertMorningCheckin(log: MorningCheckinLog): Promise<MorningCheckinLog> {
    return this.runSerialized(async (snap) => {
      const filtered = snap.morningCheckins.filter((c) => c.sleepDate !== log.sleepDate);
      const nextCheckins = [log, ...filtered].sort((a, b) =>
        b.sleepDate.localeCompare(a.sleepDate),
      );
      return {
        next: { ...snap, morningCheckins: nextCheckins },
        result: log,
      };
    });
  }

  async listMorningCheckins(): Promise<MorningCheckinLog[]> {
    const snap = await this.ensureLoaded();
    return [...snap.morningCheckins].sort((a, b) => b.sleepDate.localeCompare(a.sleepDate));
  }

  async listCaffeineLogs(dateStr?: string): Promise<CaffeineLogEntry[]> {
    const snap = await this.ensureLoaded();
    const list = snap.caffeineLogs ?? [];
    const filtered = dateStr ? list.filter((c) => c.date === dateStr) : list;
    return [...filtered].sort((a, b) =>
      a.date === b.date ? a.timeHHmm.localeCompare(b.timeHHmm) : b.date.localeCompare(a.date),
    );
  }

  async addCaffeineLog(entry: CaffeineLogEntry): Promise<CaffeineLogEntry> {
    return this.runSerialized(async (snap) => {
      const current = snap.caffeineLogs ?? [];
      const nextLogs = [...current, entry].sort((a, b) =>
        a.date === b.date ? a.timeHHmm.localeCompare(b.timeHHmm) : b.date.localeCompare(a.date),
      );
      return {
        next: { ...snap, caffeineLogs: nextLogs },
        result: entry,
      };
    });
  }

  async deleteCaffeineLog(id: string): Promise<boolean> {
    return this.runSerialized(async (snap) => {
      const current = snap.caffeineLogs ?? [];
      const nextLogs = current.filter((c) => c.id !== id);
      if (nextLogs.length === current.length) {
        return { result: false };
      }
      return {
        next: { ...snap, caffeineLogs: nextLogs },
        result: true,
      };
    });
  }

  async addNapLog(
    entry: NapLogEntry,
    options?: { caffeineEntry?: CaffeineLogEntry; nextSleepDate?: string },
  ): Promise<NapLogEntry> {
    return this.runSerialized(async (snap) => {
      const nextNapLogs = [entry, ...(snap.napLogs ?? []).filter((n) => n.id !== entry.id)].sort(
        (a, b) => b.completedAt.localeCompare(a.completedAt),
      );

      let nextCaffeineLogs = snap.caffeineLogs ?? [];
      if (options?.caffeineEntry) {
        nextCaffeineLogs = [...nextCaffeineLogs, options.caffeineEntry].sort((a, b) =>
          a.date === b.date ? a.timeHHmm.localeCompare(b.timeHHmm) : b.date.localeCompare(a.date),
        );
      }

      const nextMorningCheckins = snap.morningCheckins.map((c) => {
        if (c.sleepDate !== entry.date) return c;
        const tags = new Set(c.tags ?? []);
        if (tags.has("afternoon_nap")) return c;
        tags.add("afternoon_nap");
        return { ...c, tags: Array.from(tags) };
      });

      const targetShutdownDates = new Set<string>([entry.date]);
      if (options?.nextSleepDate) {
        targetShutdownDates.add(options.nextSleepDate);
      }
      const nextEveningShutdowns = snap.eveningShutdowns.map((s) => {
        if (!targetShutdownDates.has(s.sleepDate)) return s;
        const tags = new Set(s.tags ?? []);
        if (tags.has("afternoon_nap")) return s;
        tags.add("afternoon_nap");
        return { ...s, tags: Array.from(tags) };
      });

      return {
        next: {
          ...snap,
          napLogs: nextNapLogs,
          caffeineLogs: nextCaffeineLogs,
          morningCheckins: nextMorningCheckins,
          eveningShutdowns: nextEveningShutdowns,
        },
        result: entry,
      };
    });
  }

  async savePlannerBlocks(
    dateStr: string,
    blocks: TimeBlockRecommendation[],
    deadlinePatches: Array<{
      id: string;
      status?: "active" | "parked" | "done";
      parkedSlot?: string;
      sealedAt?: string;
    }> = [],
  ): Promise<SleepStoreSnapshot> {
    return this.runSerialized(async (snap) => {
      const otherDates = (snap.acceptedPlannerBlocks ?? []).filter((b) => b.date !== dateStr);
      const nextBlocks = [...otherDates, ...blocks];

      const patchMap = new Map(deadlinePatches.map((p) => [p.id, p]));
      const nowIso = new Date().toISOString();
      const nextDeadlines =
        patchMap.size === 0
          ? snap.deadlines
          : snap.deadlines.map((d) => {
              const p = patchMap.get(d.id);
              if (!p) return d;
              return {
                ...d,
                status: p.status ?? d.status,
                parkedSlot: p.parkedSlot !== undefined ? p.parkedSlot : d.parkedSlot,
                sealedAt: p.sealedAt ?? d.sealedAt,
                updatedAt: nowIso,
              };
            });

      const nextSnap: SleepStoreSnapshot = {
        ...snap,
        acceptedPlannerBlocks: nextBlocks,
        deadlines: nextDeadlines,
      };
      return { next: nextSnap, result: nextSnap };
    });
  }

  async clearPlannerBlocks(dateStr: string): Promise<SleepStoreSnapshot> {
    return this.runSerialized(async (snap) => {
      const nextBlocks = (snap.acceptedPlannerBlocks ?? []).filter((b) => b.date !== dateStr);
      const nextSnap: SleepStoreSnapshot = {
        ...snap,
        acceptedPlannerBlocks: nextBlocks,
      };
      return { next: nextSnap, result: nextSnap };
    });
  }

  async listExperiments(): Promise<SelfExperiment[]> {
    const snap = await this.ensureLoaded();
    return snap.experiments ?? [];
  }

  async saveExperiments(experiments: SelfExperiment[]): Promise<SelfExperiment[]> {
    return this.runSerialized(async (snap) => {
      return {
        next: { ...snap, experiments },
        result: experiments,
      };
    });
  }

  async toggleMorningDaylightDate(
    dateStr: string,
    forceValue?: boolean,
  ): Promise<{ morningDaylightDates: string[]; done: boolean }> {
    return this.runSerialized(async (snap) => {
      const set = new Set<string>(snap.morningDaylightDates ?? []);
      const currentlyDone = set.has(dateStr);
      const nextDone = forceValue !== undefined ? forceValue : !currentlyDone;
      if (nextDone) {
        set.add(dateStr);
      } else {
        set.delete(dateStr);
      }
      const nextDates = Array.from(set).sort();
      return {
        next: { ...snap, morningDaylightDates: nextDates },
        result: { morningDaylightDates: nextDates, done: nextDone },
      };
    });
  }

  async importBackupSnapshot(
    mode: "merge" | "replace",
    incoming: SleepStoreSnapshot,
  ): Promise<SleepStoreSnapshot> {
    return this.runSerialized(async (snap) => {
      const nowIso = new Date().toISOString();
      const preservedSessionProfile: UserProfile = {
        ...snap.profile,
        displayName: incoming.profile.displayName || snap.profile.displayName,
        targetBedtime: incoming.profile.targetBedtime || snap.profile.targetBedtime,
        wakeTimeTarget: incoming.profile.wakeTimeTarget || snap.profile.wakeTimeTarget,
        chronotype: incoming.profile.chronotype || snap.profile.chronotype,
        chronotypeQuizAnswers:
          incoming.profile.chronotypeQuizAnswers ?? snap.profile.chronotypeQuizAnswers,
        chronotypeScore: incoming.profile.chronotypeScore ?? snap.profile.chronotypeScore,
        chronotypeShiftMin:
          incoming.profile.chronotypeShiftMin ?? snap.profile.chronotypeShiftMin,
        morning8amDays: Array.isArray(incoming.profile.morning8amDays)
          ? incoming.profile.morning8amDays
          : snap.profile.morning8amDays,
        chosenHelpers: Array.isArray(incoming.profile.chosenHelpers)
          ? incoming.profile.chosenHelpers
          : snap.profile.chosenHelpers,
        meTimeMinutes:
          typeof incoming.profile.meTimeMinutes === "number"
            ? incoming.profile.meTimeMinutes
            : snap.profile.meTimeMinutes,
        finalsMode: incoming.profile.finalsMode ?? snap.profile.finalsMode,
        finalsAnchorHours: incoming.profile.finalsAnchorHours ?? snap.profile.finalsAnchorHours,
        dormQuietMode: incoming.profile.dormQuietMode ?? snap.profile.dormQuietMode,
        locale: incoming.profile.locale ?? snap.profile.locale,
        theme: incoming.profile.theme ?? snap.profile.theme,
        densityMode: incoming.profile.densityMode ?? snap.profile.densityMode,
        bedtimeFlowSteps: incoming.profile.bedtimeFlowSteps
          ? normalizeBedtimeFlowSteps(incoming.profile.bedtimeFlowSteps)
          : snap.profile.bedtimeFlowSteps,
        id: snap.profile.id,
        shortcutToken: snap.profile.shortcutToken,
        createdAt: snap.profile.createdAt,
        updatedAt: nowIso,
      };

      if (mode === "replace") {
        const replaced: SleepStoreSnapshot = {
          profile: {
            ...preservedSessionProfile,
            isDemoMode: Boolean(incoming.profile.isDemoMode),
          },
          deadlines: [...incoming.deadlines].sort(compareDeadlines),
          timetableLessons: [...incoming.timetableLessons],
          sleepSessions: [...incoming.sleepSessions].sort((a, b) =>
            b.sleepDate.localeCompare(a.sleepDate),
          ),
          eveningShutdowns: [...incoming.eveningShutdowns].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          ),
          morningCheckins: [...incoming.morningCheckins].sort((a, b) =>
            b.sleepDate.localeCompare(a.sleepDate),
          ),
          caffeineLogs: [...(incoming.caffeineLogs ?? [])].sort((a, b) =>
            a.date === b.date ? a.timeHHmm.localeCompare(b.timeHHmm) : b.date.localeCompare(a.date),
          ),
          napLogs: [...(incoming.napLogs ?? [])].sort((a, b) =>
            b.completedAt.localeCompare(a.completedAt),
          ),
          acceptedPlannerBlocks: [...(incoming.acceptedPlannerBlocks ?? [])],
          experiments: [...(incoming.experiments ?? [])],
          morningDaylightDates: Array.from(new Set(incoming.morningDaylightDates ?? [])).sort(),
          pilotSurveys: [...(incoming.pilotSurveys ?? [])],
        };
        return { next: replaced, result: replaced };
      }

      // mode === "merge"
      const merged: SleepStoreSnapshot = {
        profile: {
          ...preservedSessionProfile,
          isDemoMode: snap.profile.isDemoMode && Boolean(incoming.profile.isDemoMode),
        },
        deadlines: mergeByKey(
          snap.deadlines,
          incoming.deadlines,
          (d) => d.uid || d.id,
        ).sort(compareDeadlines),
        timetableLessons: mergeByKey(
          snap.timetableLessons,
          incoming.timetableLessons,
          (l) => l.id,
        ),
        sleepSessions: mergeByKey(
          snap.sleepSessions,
          incoming.sleepSessions,
          (s) => s.sleepDate,
        ).sort((a, b) => b.sleepDate.localeCompare(a.sleepDate)),
        eveningShutdowns: mergeByKey(
          snap.eveningShutdowns,
          incoming.eveningShutdowns,
          (s) => s.id,
        ).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        morningCheckins: mergeByKey(
          snap.morningCheckins,
          incoming.morningCheckins,
          (c) => c.sleepDate,
        ).sort((a, b) => b.sleepDate.localeCompare(a.sleepDate)),
        caffeineLogs: mergeByKey(
          snap.caffeineLogs ?? [],
          incoming.caffeineLogs ?? [],
          (c) => c.id,
        ).sort((a, b) =>
          a.date === b.date ? a.timeHHmm.localeCompare(b.timeHHmm) : b.date.localeCompare(a.date),
        ),
        napLogs: mergeByKey(
          snap.napLogs ?? [],
          incoming.napLogs ?? [],
          (n) => n.id,
        ).sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
        acceptedPlannerBlocks: mergeByKey(
          snap.acceptedPlannerBlocks ?? [],
          incoming.acceptedPlannerBlocks ?? [],
          (b) => b.id,
        ),
        experiments: mergeByKey(
          snap.experiments ?? [],
          incoming.experiments ?? [],
          (e) => e.id,
        ),
        morningDaylightDates: Array.from(
          new Set([
            ...(snap.morningDaylightDates ?? []),
            ...(incoming.morningDaylightDates ?? []),
          ]),
        ).sort(),
        pilotSurveys: mergeByKey(
          snap.pilotSurveys ?? [],
          incoming.pilotSurveys ?? [],
          (s) => s.checkpoint,
        ),
      };
      return { next: merged, result: merged };
    });
  }

  async listPilotSurveys(): Promise<PilotSurveyEntry[]> {
    const snap = await this.ensureLoaded();
    return snap.pilotSurveys ?? [];
  }

  async upsertPilotSurvey(entry: PilotSurveyEntry): Promise<PilotSurveyEntry[]> {
    return this.runSerialized(async (snap) => {
      const order: Record<string, number> = { day0: 0, day18: 1, day28: 2 };
      const filtered = (snap.pilotSurveys ?? []).filter((s) => s.checkpoint !== entry.checkpoint);
      const nextSurveys = [...filtered, entry].sort(
        (a, b) => (order[a.checkpoint] ?? 9) - (order[b.checkpoint] ?? 9),
      );
      return {
        next: { ...snap, pilotSurveys: nextSurveys },
        result: nextSurveys,
      };
    });
  }
}

declare global {
  var __sleepRepoMap: Map<string, SleepRepository> | undefined;
}

function resolveKvConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    return { url, token };
  }
  return null;
}

export function getSleepRepository(userId?: string): SleepRepository {
  const safeUserId = sanitizeVisitorId(userId) || DEFAULT_USER_ID;
  if (!globalThis.__sleepRepoMap) {
    globalThis.__sleepRepoMap = new Map<string, SleepRepository>();
  }

  const kv = resolveKvConfig();
  if (kv) {
    const cacheKey = `kv:${kv.url}:${safeUserId}`;
    let repo = globalThis.__sleepRepoMap.get(cacheKey);
    if (!repo) {
      repo = new AdapterSleepRepository(
        safeUserId,
        new UpstashRestAdapter(kv.url, kv.token, `nightharbor:v1:${safeUserId}`),
      );
      globalThis.__sleepRepoMap.set(cacheKey, repo);
    }
    return repo;
  }

  const filePath = process.env.SLEEP_STORE_PATH
    ? safeUserId === DEFAULT_USER_ID
      ? process.env.SLEEP_STORE_PATH
      : path.join(path.dirname(process.env.SLEEP_STORE_PATH), `${safeUserId}.json`)
    : isVercelRuntime()
      ? path.join("/tmp", "night-harbor-store", `${safeUserId}.json`)
      : safeUserId === DEFAULT_USER_ID
        ? path.join(process.cwd(), "data", "store.json")
        : path.join(process.cwd(), "data", `${safeUserId}.json`);

  const cacheKey = `file:${filePath}:${safeUserId}`;
  let repo = globalThis.__sleepRepoMap.get(cacheKey);
  if (!repo) {
    repo = new AdapterSleepRepository(safeUserId, new FileSnapshotAdapter(filePath));
    globalThis.__sleepRepoMap.set(cacheKey, repo);
  }
  return repo;
}

export { AdapterSleepRepository as JsonFileSleepRepository };
