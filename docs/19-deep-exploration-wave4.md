# Deep Exploration Wave 4: Chronotype Calibration, 14-Day DDL Heatmap & Sleep Banking, 3-Step Bedtime Flow Builder, and Progress Lens (`v1.4.0` → `v1.7.0`)

**Author:** `product-strategist`  
**Builds Upon:** `v1.2.0` (`CoachSheet`, `Canvas Token`, `Bedtime Zen`, `Finals Mode`, `Habit Lab`, Backup/Restore) & `v1.3.0` (`?pilot=1` battery)  
**Scope:** Research & build-ready engineering specifications for `v1.4.0`–`v1.7.0` (`web/` untouched).  
**Guardrail Check:** Zero `#EF4444`, dual-theme `var(--*)` safe (`dark` & `warm-light`), full bilingual `zh`/`en`, and **zero banned academic jargon in any user-facing UI strings** (no `DLMO`, `SQS`, `SRI`, `SOL`, `SDI`, `N-of-1`, `Tier A/B`, `Scullin`, `If-Then`, `基线观察期`, `rMEQ`, or `MCTQ` on buttons/labels).

---

## 1. `v1.4.0` — Interactive 5-Question Chronotype Quiz & Circadian Meal/Exercise Windows

### 1.1 Scientific Basis
- **Adan & Almirall (1991) 5-Item Reduced MEQ:** Five high-discrimination items (preferred wake time, morning alertness in first 30 min, evening tiredness onset, feeling-best peak hour, self-assessed morning/evening type) yield a total score of `4–25` (`<= 11` night owl / evening type, `12–17` intermediate, `>= 18` morning lark), strongly correlating with Roenneberg's sleep-corrected free-day midpoint (`MSFsc`).
- **Circadian Exercise & Meal Phase-Response Curves (PRCs):**
  - Morning (`07:00–10:30`) or mid-afternoon (`13:30–16:30`) exercise reinforces circadian amplitude and phase-advances evening sleep onset; intense workouts within `2.5–3h` of bedtime delay core temperature drop.
  - Heavy meals act as peripheral metabolic zeitgebers; eating within `3h` of bedtime elevates nocturnal heart rate and core temperature, lengthening sleep latency.

### 1.2 Engineering & Data Model Spec
- **Extend `UserProfile` (`web/src/lib/types.ts`):**
  - `chronotypeQuizAnswers?: number[]` (5 integer scores matching the 5 items)
  - `chronotypeScore?: number` (`4..25`)
  - `chronotypeShiftMin?: number` (clamped `-60..+75` min relative to intermediate `23:30` midpoint, dynamically shifting the 24h Borbély Energy Curve & melatonin sleep window!)
- **Extend `InsightsAnalytics`:**
  ```ts
  export interface CircadianLifestyleWindows {
    bestWorkoutWindow: string;      // e.g. "15:00–17:30" (or "08:30–10:30")
    lateWorkoutCutoff: string;      // e.g. "21:00"
    heavyMealCutoff: string;        // e.g. "20:30"
    workoutTipZh: string;           // plain student language, zero jargon
    workoutTipEn: string;
    mealTipZh: string;
    mealTipEn: string;
  }
  ```
- **API Support (`POST /api/profile`):**
  - Accepts `chronotypeQuizAnswers?: number[]` -> computes `chronotypeScore`, maps to `chronotype` (`"early" | "intermediate" | "evening"`), sets `chronotypeShiftMin` (e.g., `(14.5 - score) * 5`, clamped `-60..+75`), optionally updates `targetBedtime`/`wakeTimeTarget` if user checks *"同步更新我的目标入睡时间"*, and recalculates `energyCurve`, `energyWindows`, and `circadianLifestyleWindows`.

### 1.3 Bilingual, Dual-Theme UI Spec
- **45-Second Quiz Modal (`ChronotypeQuizSheet.tsx` launched from `ConnectView` or `TodayView` setup pill):**
  - Title: `"5 题测出你的真实生物钟"` / `"45-Second Body Clock Check"` (no `rMEQ` / `MCTQ` acronym!).
  - 5 clean single-choice questions (one step or smooth vertical list) -> outputs personalized badge (`"偏早型百灵鸟"` / `"均衡中间型"` / `"偏晚型夜猫子"`) + curve shift preview (`"你的自然入眠窗比均值偏晚约 35 分钟，已同步微调曲线"`).
- **Two Quiet Timing Pills under `EnergyCurveHero`:**
  - `🏃 运动黄金窗 15:00–17:30` (`21:00 前结束剧烈运动`)
  - `🍜 晚餐轻食线 20:30 前` (`睡前 3 小时留给胃休息`)

---

## 2. `v1.5.0` — 14-Day Semester Exam & DDL Sleep Risk Heatmap + Sleep Banking Planner

### 2.1 Scientific Basis: Walter Reed Sleep Banking (`Rupp et al., 2009`)
In a landmark *SLEEP* trial at Walter Reed (`N=24`), extending time-in-bed prior to a period of severe sleep restriction preserved objective psychomotor vigilance (fewer attentional lapses) and significantly accelerated cognitive recovery afterward. Instead of reacting on the night a DDL explodes, students can **bank +30–45 minutes of sleep 2–4 nights ahead** of a high-load campus cluster.

### 2.2 Engineering & Algorithm Spec
- **New Types (`web/src/lib/types.ts`):**
  ```ts
  export type HeatmapRiskLevel = "calm" | "busy" | "crunch_ahead";

  export interface FourteenDayRiskCell {
    date: string;                 // YYYY-MM-DD (today .. today+13)
    dayLabelZh: string;           // "今天", "明", "12/07"...
    dayLabelEn: string;           // "Today", "Tomorrow", "Dec 7"...
    ddlCount: number;
    has8amClass: boolean;
    loadScore: number;            // 0..100
    riskLevel: HeatmapRiskLevel;
    topTaskTitle?: string;
  }

  export interface SleepBankingPlan {
    active: boolean;
    upcomingCrunchDate: string | null;
    upcomingCrunchCount: number;
    recommendedExtraMin: number;  // 0 | 30 | 45
    headlineZh: string;
    headlineEn: string;
    detailZh: string;
    detailEn: string;
  }
  ```
- **Algorithm (`computeFourteenDayRiskHeatmap(snapshot, now, locale)`):**
  1. Iterates `offset = 0..13` in `Asia/Shanghai`.
  2. Counts open `DeadlineItem`s (`status !== "done"`) due on day `offset` (or within 24h prior to morning), adding `+30` pts per DDL due that day (`+15` pts if due next day) + `+20` pts if `has8amClass` (`timetableLessons` or `morning8amDays`). Clamps `0..100`: `0–29 = calm`, `30–59 = busy`, `>= 60 = crunch_ahead`.
  3. **Sleep Banking Trigger:** If any day in `offset = 2..7` has `riskLevel === "crunch_ahead"` (or `>= 2` open DDLs clustered within 48h) AND `today` (`offset = 0`) is `calm` or `busy`:
     - Set `active: true`, `recommendedExtraMin: 30` (or `45` if `sleepDebtHours >= 3`).
     - *ZH:* `"未来第 4 天有 2 项 DDL 扎堆：今晚先多储蓄 30 分钟睡眠，届时脑力更抗压"`
     - *EN:* `"2 DDLs cluster in 4 days: bank +30m sleep tonight to buffer your focus"`
- **Extend `InsightsAnalytics`:** `fourteenDayHeatmap: FourteenDayRiskCell[]` and `sleepBanking: SleepBankingPlan`.

### 2.3 Bilingual, Dual-Theme UI Spec
- **`InsightsView` Card (`SemesterHeatmapCard.tsx`):** Clean `2 × 7` rounded tile grid using soft `var(--bg-subtle)` (`calm`), `var(--accent-amber-soft)` (`busy`), and `var(--accent-dusk)` soft wash (`crunch_ahead`)—zero `#EF4444`! Tapping any tile displays that day's open DDLs & 8 AM indicator.
- **`TodayView` Quiet Nudge:** Only renders a compact 1-line Sleep Banking banner when `sleepBanking.active === true`.

---

## 3. `v1.6.0` — Customizable 3-Step Bedtime Flow Builder (`Bedtime Zen`) & 1-Tap Canvas Refresh

### 3.1 Scientific Basis: Implementation Chaining Without Decision Fatigue
Habit stacking (`after X, immediately do Y`) removes midnight executive friction. However, forcing every student into the exact same sequence fails when one student needs DDL offloading while another needs acoustic wind-down. Letting students **pre-choose 3 sequential micro-steps** during daytime and running them **one step at a time** at night preserves both personalization and `Bedtime Zen` simplicity (`<= 3` primary interactive elements).

### 3.2 Engineering & Data Model Spec
- **New Types (`web/src/lib/types.ts`):**
  ```ts
  export type BedtimeStepKey =
    | "park_ddl"
    | "me_time"
    | "sound_mixer"
    | "sigh_breath"
    | "mind_shuffle"
    | "dim_lights";
  ```
- **Extend `UserProfile`:**
  - `bedtimeFlowSteps?: BedtimeStepKey[]` (default `["park_ddl", "me_time", "sigh_breath"]`; strictly validated to `1..3` unique valid keys on `POST /api/profile`).
- **Wind-Down Calendar Sync (`GET /api/calendar/winddown.ics`):**
  - Reads `profile.bedtimeFlowSteps` and injects the personalized 3-step checklist into the RFC 5545 `VEVENT` `DESCRIPTION` (bilingual per `profile.locale`), so native iOS/Android calendar alerts show the exact 3 steps!

### 3.3 Bilingual, Dual-Theme UI Spec
- **`BedtimeZenView` Sequential Flow:**
  - Shows a serene step dot indicator (`1 · 2 · 3`), **1 focused active card** for the current step (e.g., Step 1: 1-card DDL Park → tap `"下一步"` → Step 2: 15m Me-Time / Sound Mixer → Step 3: 60s Sigh Breath / Mind Shuffle → `"安心去睡"`), plus a single discreet `"跳过"` (`Skip`) and `"调整这 3 步"` (`Customize Steps`) pill.
  - Strictly `<= 3` interactive controls on screen at any moment!
- **1-Tap Canvas Refresh Strip (`TodayView.tsx`):**
  - When `profile.canvasIcsUrl` is configured, display a tiny `↻ 同步日历` button right beside the open DDL count (`POST /api/canvas/sync { icsUrl: profile.canvasIcsUrl }`) so students never need to navigate into `Connect` just to pull a newly posted homework.

---

## 4. `v1.7.0` — Baseline-vs-Now Progress Delta (7d vs 14d Lens) & Campus Beta Readiness

### 4.1 Design Philosophy: Honest Momentum Without Streak Shame
Students want proof that their effort is paying off (*"Am I actually sleeping earlier than last week?"*), without getting punished if Wednesday had a lab crunch. Comparing **Early Window vs. Recent Window** (over a 7d or 14d toggle) turns raw logs into encouraging tangible proof.

### 4.2 Engineering & Algorithm Spec
- **New Types (`web/src/lib/types.ts`):**
  ```ts
  export interface ProgressDeltaSummary {
    windowDays: 7 | 14;
    hasEnoughData: boolean;       // true when >= 4 logged nights exist in window
    loggedNights: number;
    earlyPeriodAvgDelayMin: number | null;
    recentPeriodAvgDelayMin: number | null;
    delayImprovementMin: number | null; // positive = sleeping earlier now!
    sleepHoursDeltaPerNight: number | null;
    consistencyGainPct: number | null;
    headlineZh: string;
    headlineEn: string;
    subtextZh: string;
    subtextEn: string;
  }
  ```
- **Computation (`sleep-metrics.ts`):**
  - Takes the last `7` or `14` days of `morningCheckins` sorted chronologically.
  - Splits into first half (`floor(n/2)`) vs. second half (`ceil(n/2)`), or uses `day0/day18` baseline phase vs. `intervention` phase when `?pilot=1` data exists.
  - Computes `delayImprovementMin = Math.round(earlyAvgDelay - recentAvgDelay)` (positive means earlier bedtime!), `sleepHoursDeltaPerNight`, and `consistencyGainPct` (reduction in bedtime SD).
- **API Support:** Return `progressDelta7d` and `progressDelta14d` inside `InsightsAnalytics` (or `GET /api/profile?window=7|14`).

### 4.3 UI & Campus Beta Readiness Spec
- **`ProgressDeltaCard.tsx` inside `InsightsView`:**
  - Clean `近 7 天 | 近 14 天` (`7D | 14D`) pill toggle.
  - Highlights 3 warm, positive metrics: **入睡提前** (`+24 分钟/晚`), **夜间多睡** (`+0.6 小时/晚`), **节律更稳** (`+18%`). If `delayImprovementMin < 0` (e.g., sudden finals week), uses compassionate framing: *"最近处于赶工高压周，规律度仍在可控范围，先稳住今晚核心睡眠"* (never red failure!).
- **Campus Beta Pre-Flight Checklist (Ready to Execute After `v1.7.0`):**
  1. Attach free **Upstash Redis** (`UPSTASH_REDIS_REST_URL` + `TOKEN`) on Vercel so multi-day `14d` progress & `?pilot=1` surveys survive serverless cold starts.
  2. Bind custom domain / mainland-accessible edge mirror (`EdgeOne` / `Zeabur` / custom domain) so SJTU campus Wi-Fi & WeChat-to-Safari opens in `< 2s` without VPN.
  3. Distribute `docs/08` + QR code with `?pilot=1` enabled for the `N = 15–30` SJTU cohort (`Day 18` Pre-Battery → `Nights 21–27` → `Day 28 Morning` Post-Battery).
