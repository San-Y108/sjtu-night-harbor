# Deep Product Exploration & Iterative Evolution Roadmap (`v0.6.0` → `v1.0.0`)

**Author:** `product-strategist`  
**Base Release:** `v0.5.0` (Bilingual `zh`/`en` + Night Obsidian `#090B12` & Claude Warm Paper Light `#FAF9F5`, built atop `v0.4.0` UI v4 `Today` / `Insights` / `Connect` architecture in `web/`)  
**Purpose:** Unconstrained competitive, scientific, and UX exploration defining **4 progressive product iterations (`v0.6.0` → `v1.0.0`)** that unlock deeper student value while resolving the "feature-rich daytime studio vs. ultra-simple bedtime sanctuary" tension.

---

## Part 1: Best-in-Class Product Research Synthesis (10 Benchmarks)

Targeted research across sleep, circadian, energy, neurodivergent planning, and N-of-1 health tools yields concrete mechanisms we can adapt—and anti-patterns we must avoid—for college students:

| Benchmark Product | Core Signature Mechanism (What Makes It Great) | Key Insight for SJTU College Students | Anti-Pattern to Avoid |
|---|---|---|---|
| **Rise Science** | **Sleep Debt + Melatonin Window + 24h Energy Schedule ("2-Second Read")**: Replaces confusing sleep scores with biological *when to work* vs *when to wind down* forecasts. | Students care less about "78 points" than *"Can I survive my 14:00 lab and when will I naturally fall asleep?"* | Rigid 9.5h sleep need assumptions that make 6.5h student weeks feel hopeless. |
| **Oura App v4** | **Symptom Radar + Chronotype + Tags & Discoveries**: Connects daily lifestyle tags (late caffeine, stress, meals) to overnight HRV/RHR outliers and early strain signals. | Catching a 2-day HRV drop + high DDL load early lets the app suggest a gentle recovery day *before* burnout. | Requiring a $349 ring; we must make tags & discoveries work equally well with 10s check-in data. |
| **WHOOP** | **Strain vs. Recovery Equilibrium**: Frames sleep not as a chore, but as the *fuel budget* required to absorb today's cognitive/physical strain. | Reframing a 20-min nap or early night as "protecting tomorrow's exam capacity" beats moralizing about bedtime. | Hyper-athletic hustle tone ("push harder") that spikes anxiety during finals week. |
| **Gentler Streak** | **Compassionate Activity Path**: Explicitly tells exhausted users *"Take a rest day"* rather than punishing broken streaks. | Validates our core "Ally, Not Warden" ethos—especially after unavoidable 02:00 AM DDL nights. | Apple-Watch-only dependency. |
| **Tiimo** | **Visual Neurodivergent Time-Blocking**: Color-coded blocks + dynamic timers combat time blindness & executive paralysis. | Turning abstract Canvas DDLs into *"10:00–11:00 tomorrow morning block"* prevents 23:30 panic. | Heavy calendar setup friction on Day 1. |
| **Bearable** | **Personal N-of-1 Experiments & Correlations**: Run 7–14 day self-experiments (e.g., no caffeine after 15:00) and inspect before/after mood, energy & sleep deltas. | Empowers data-curious STEM students to prove *to themselves* what actually cuts their sleep latency. | Dense 40-symptom tracking grids at night; keep experiments to **1 active habit at a time**. |
| **Moodist / Tide** | **Multi-Layer Ambient Soundscape Mixer**: Independent sliders for rain, brown noise, cafe/library hum, wind + auto-fade timer. | Replaces external ad-filled apps (小睡眠/潮汐) right inside Night Harbor during Me-Time & sleep onset. | Bloated social feeds or paywalled sound packs. |
| **Sleep Cycle** | **Dual-Layer Depth ("Simple Alarm Surface" + "Deep Analytics Tab")**: Effortless bedside surface with rich morning/trend analytics tucked cleanly behind tabs. | Proves one app can be **radically simple at 23:45** yet **deeply analytical at 11:00**. | Relying on bedside microphone sonar in noisy shared dorms. |
| **Finch** | **Self-Compassion Micro-Wins**: Celebrates small boundaries (*"Respected my limit today"*). | Non-judgmental reinforcement sustains multi-month retention for high-anxiety students. | Late-stage streak pressure & commercial bloat. |
| **Apple Vitals** | **Overnight Baseline Banding**: Shows whether metrics stay inside your personal normal band rather than an arbitrary population average. | Personal 7-day rolling bands normalize "chronotype night owls" without shaming them. | Passive-only readouts with zero behavioral action loop. |

---

## Part 2: Deeper Unmet Needs & Scientific Engines

Research into college sleep failure modes highlights **six high-leverage capabilities** beyond "go to bed earlier":

1. **Borbély Two-Process (S + C) & Caffeine Half-Life (~5h) Simulation:**
   - Sleep pressure (**Process S**, driven by adenosine accumulation) and circadian alerting (**Process C**) govern sleep onset latency. Caffeine acts as an adenosine receptor antagonist with a mean **5-hour half-life** (range 3–7h). A 16:00 iced latte or milk tea leaves ~50% active at 21:00 and ~35% at 23:30—silently delaying sleep onset even when a student feels physically exhausted.
   - *Product Opportunity:* An interactive **"What-If" Caffeine & Bedtime Simulator** inside `Insights` / `Today` showing how a 16:00 coffee shifts tonight's effective sleep pressure curve vs. moving it to 13:30.
2. **NASA 26-Minute Power Nap vs. 90-Minute Cycle Recovery:**
   - NASA research (Rosekind et al.) showed a **26-min nap** boosts cognitive performance by **34%** and alertness by **54%** while avoiding Stage-3 slow-wave sleep inertia; anything between 35–75 min risks severe grogginess, whereas a full **90-min cycle** completes NREM+REM safely after extreme sleep deprivation.
   - *Product Opportunity:* **Smart Nap & Cycle Calculator** anchored directly to the student's actual `TimetableLesson` gaps (e.g., *"12:40–13:15 free before 14:00 lab → 20m power nap recommended"*).
3. **Upstream Study-Sleep Bridge (Solving 23:30 Crunch at 10:00 AM):**
   - Bedtime DDL crunch happens because students do unfocused work during their `afternoon_dip` and start deep coding at 21:30.
   - *Product Opportunity:* **Tiimo-style Energy-Matched Day Planner** that automatically slots top Canvas/Dela DDLs into tomorrow's `morning_peak` and `second_wind` free windows between real classes.
4. **Personal N-of-1 Self-Experiments (Bearable-Style):**
   - Generic sleep advice ("don't use phones") triggers reactance. Letting a student run a **7-day self-experiment** (*"No caffeine after 15:00"* or *"Charge phone on desk for 7 days"*) and showing their real **On-Days vs. Off-Days delta** turns behavioral science into personal discovery.
5. **Late-Night Damage-Control Math (When 02:00 AM Is Unavoidable):**
   - On nights when an SJTU lab or paper forces a 01:45 AM finish, telling someone "You missed 23:30!" is useless. Computing **optimal 90-min cycle wake-up windows** (e.g., `01:45 -> fall asleep 02:00 -> wake 06:30 (3 cycles, 4.5h) or 08:00 (4 cycles, 6.0h)`) + reserving tomorrow's 20m recovery nap turns panic into control.
6. **Adaptive Dual-Density UX (`Full Studio` ↔ `Bedtime Zen`):**
   - Solves the user's core request (*"can become very complex, and can also become very simple"*):
     - **`Full Studio` (Daytime / Exploration):** Unlocks What-If Borbély simulator, N-of-1 experiment lab, Study-Sleep schedule matcher, Tag correlations, and deep Apple Watch/wearable trends.
     - **`Bedtime Zen` (Auto after 22:30 or 1-tap toggle):** Collapses the entire UI into a whisper-quiet sanctuary with **1 visual focal point + 1 giant action pill** (`Start Wind-Down` / `Sound Mixer` / `Park 1 Task`) and zero charts or analytical noise.

---

## Part 3: Concrete Version Specs (`v0.6.0` → `v1.0.0`)

All versions must preserve `v0.5.0` invariants: full **bilingual `zh`/`en`**, full **dual-theme (`dark` Night Obsidian & `warm-light` Claude Warm Paper)**, **zero `#EF4444`**, **zero academic jargon**, **zero React `#418` hydration mismatch**, and compatibility with existing `verify-api.mjs` + `VERCEL=1` multi-user `nh_uid` isolation.

---

### Milestone 2 — `v0.6.0`: Borbély What-If Simulator, Caffeine Half-Life & Smart Nap/Cycle Engine

**Theme:** *Actionable Chronobiology — Help students simulate today's energy & tonight's sleep onset before midnight hits.*

1. **Data Model Additions (`web/src/lib/types.ts` & `store.ts`):**
   - `CaffeineLogEntry`: `{ id, date ("YYYY-MM-DD"), timeHHmm ("15:30"), mg (number, e.g. 60/120/180), labelZh, labelEn, createdAt }`
   - `NapPlanSummary`: `{ recommendedType: "power_20" | "nasa_26" | "full_90" | "skip", windowStart: string, windowEnd: string, durationMin: number, reasonZh: string, reasonEn: string }`
   - `SleepCycleOption`: `{ cycles: 3 | 4 | 5 | 6, sleepHours: number, wakeHHmm: string, tagZh: string, tagEn: string }`
   - Add `caffeineLogs?: CaffeineLogEntry[]` to `SleepStoreSnapshot` (and seed 2 realistic caffeine entries in `buildSjtu7DayShowcase()`).
2. **Science & Backend Engine (`web/src/lib/sleep-metrics.ts` & API):**
   - Implement **Borbély Two-Process + Caffeine Decay** helper:
     - `Process S(t)` rises from `wakeTime` with saturating exponential buildup; `caffeineResidualMg(t)` sums `mg * 0.5^((t - t_intake)/5)` across today's intakes; predicted sleep latency & `23:30` residual caffeine warning shift dynamically.
   - Implement **Smart Nap Calculator** (checks today's `TimetableLesson` free gap between `12:00–16:00` + `sleepDebtHours` -> picks 20m power nap, 26m NASA nap, or 90m cycle, avoiding naps after `16:30` when debt is low).
   - Implement **Late-Night Cycle Wake Calculator** (given current/planned sleep onset + 14m average latency -> returns 3/4/5-cycle wake times).
   - **API Route:** `GET/POST/DELETE /api/caffeine` (logs a quick preset like *美式咖啡 140mg / 奶茶茶饮 65mg / 浓缩双份 180mg*, returns recalculated `energyCurve` & `caffeineImpact`).
3. **UI Capabilities (Bilingual + Dual-Theme):**
   - **Today / Energy Curve Upgrade:** Overlay subtle dashed **"Caffeine-Adjusted Curve"** when today has caffeine logged, plus 1-tap **"记一杯咖啡/奶茶"** quick pill & **Smart Nap Card** (showing exact free window between classes!).
   - **Interactive "What-If" Simulator Drawer (inside `Insights` or `Today` sheet):** Sliders for *Tonight's Target Bedtime* and *Last Coffee Time* showing real-time impact on predicted sleep pressure & tomorrow's morning energy peak.
   - **Recovery Sheet Upgrade:** Add **90-Min Sleep Cycle Pills** (*"If you sleep now → wake comfortably at 06:45 (3 cycles) or 08:15 (4 cycles)"*).

---

### Milestone 3 — `v0.7.0`: Study-Sleep Bridge (Energy-Matched Day Planner) & 4-Layer Ambient Soundscape Mixer

**Theme:** *Stop 23:30 DDL crunch at 10:00 AM, and replace external white-noise apps with a built-in calm acoustic studio.*

1. **Data Model Additions (`web/src/lib/types.ts`):**
   - `TimeBlockRecommendation`: `{ id, deadlineId?, title, courseCode?, startHHmm, endHHmm, date, energyZone: EnergyZone, reasonZh, reasonEn, accepted: boolean }`
   - `SoundMixPreset`: `{ id, nameZh, nameEn, layers: { brownNoise: number; rain: number; nightLibrary: number; softWind: number }, timerMin: number }`
2. **Backend Engine (`web/src/lib/day-planner.ts` + API):**
   - **Energy-Matched Day Planner:** Reads open `DeadlineItem`s + tomorrow's `TimetableLesson`s + `energyWindows` (`morningPeak`, `afternoonDip`, `secondWind`). Automatically finds open 45–90 min gaps between classes, assigns hardest/nearest DDLs to `morningPeak` / `secondWind`, and lighter review/admin tasks to `afternoonDip`.
   - **API Route:** `GET/POST /api/planner/blocks` (auto-generates or accepts/customizes tomorrow's visual time-blocks, syncing `parkedSlot` back to `DeadlineItem`s!).
3. **UI Capabilities (Bilingual + Dual-Theme):**
   - **Tiimo-Style Visual Tomorrow Timeline (`Today` / `PlannerSheet`):** Clean color-coded vertical/horizontal block timeline showing `08:00 早八课` + `10:00–11:30 深度攻坚 [OS Lab]` + `13:00–13:26 午后小睡` + `23:15 泊岸窗口`. One tap **"采纳明日安排"** turns tomorrow's anxiety into a visual map.
   - **Moodist-Inspired 4-Channel WebAudio Mixer (`SoundMixer.tsx`):** Pure procedural WebAudio synthesis (zero copyrighted audio files, zero network lag!):
     - 4 tactile sliders: **暖棕噪音 (Warm Brown)** · **宿舍窗雨 (Window Rain)** · **夜读氛围 (Night Hum)** · **微风林间 (Soft Wind)**
     - Presets (*"DDL 专注降噪"*, *"睡前深沉入眠"*, *"晨间轻醒"*) + **15 / 30 / 45m Gentle Fade-Out Timer** + plays smoothly inside `MeTimeSheet` and `RecoverySheet`.

---

### Milestone 4 — `v0.8.0`: Bearable N-of-1 Self-Experiments & Oura Symptom Radar / Tag Discoveries

**Theme:** *Turn every student's sleep week into personal scientific discovery—zero nagging, pure curiosity.*

1. **Data Model Additions (`web/src/lib/types.ts`):**
   - `DailyLifestyleTag`: `"caffeine_late" | "heavy_dinner" | "evening_workout" | "dorm_noise" | "high_stress" | "screen_in_bed" | "afternoon_nap"`
   - `SelfExperiment`: `{ id, titleZh, titleEn, hypothesisZh, hypothesisEn, targetDays: 7, startDate, active: boolean, logs: Array<{ date: string; adhered: boolean }> }`
   - `SymptomRadarAlert`: `{ level: "steady" | "watch" | "gentle_rest", triggersZh: string[], triggersEn: string[], recommendationZh: string, recommendationEn: string }`
   - Add `tags?: DailyLifestyleTag[]` to `MorningCheckinLog` / `EveningShutdownLog`, and `experiments?: SelfExperiment[]` to `SleepStoreSnapshot`.
2. **Backend Engine (`web/src/lib/experiments.ts` + API):**
   - **N-of-1 Experiment Engine:** Computes **Adhered Days vs. Non-Adhered Days** deltas (`avgDelayGapDeltaMin`, `avgSolDeltaMin`, `avgSqsDelta`, `hrvDeltaMs`) with minimum sample notice (`"还差 2 天生成个人对比"`).
   - **Tag Discoveries & Symptom Radar (`Oura v4` + `Gentler Streak` inspired):**
     - Scans last 7 check-ins & wearable sessions: flags `watch` / `gentle_rest` if `sleepDebtHours >= 3.5`, `hrvTrendDeltaMs <= -6`, or `restingHrBpm` jumps `>= +4 bpm` above rolling baseline—switching `Today` hero into a compassionate **"今日宜轻量恢复"** card.
     - Computes per-tag impact across 7+ days (e.g., *"在「夜间运动」的日子里，你的入睡潜伏期平均快了 8 分钟"*).
   - **API Route:** `GET/POST /api/experiments` (start/toggle preset or custom 7-day N-of-1 experiment, log today's adherence, return live N-of-1 stats & Tag Discoveries).
3. **UI Capabilities (Bilingual + Dual-Theme):**
   - **1-Tap Lifestyle Tag Chips** smoothly tucked into `MorningSheet` / `Today` (optional, never mandatory).
   - **N-of-1 Experiment Lab Card & Symptom Radar Banner inside `Insights`:** Clean Bearable-style split bar comparing *"坚持该习惯的日子"* vs *"未坚持的日子"*, plus Oura-inspired personal baseline band pill (`稳态 / 需多休`).

---

### Milestone 5 — `v0.9.0` / `v1.0.0`: Adaptive Dual-Density UX (`Full Studio` ↔ `Bedtime Zen`) & Weekly Sleep Story

**Theme:** *Reconcile "deeply powerful" with "effortlessly simple"—complex during the day, radically serene at bedtime.*

1. **Data Model Additions (`web/src/lib/types.ts`):**
   - `UserProfile.densityMode?: "auto" | "studio" | "zen"` (persisted in profile + `nh_density` cookie for SSR zero-mismatch!)
   - `WeeklyStorySummary`: `{ periodLabel, totalProtectedHours, avgBedtimeShiftMin, bestHabitZh, bestHabitEn, dominantCause, nextWeekIntentionZh, nextWeekIntentionEn }`
2. **Adaptive Dual-Density Logic:**
   - **`auto` (default):** Automatically renders **`Full Studio`** (`07:00–22:29`, showing 24h Borbély curve, Caffeine What-If, Day Planner blocks, N-of-1 Experiments, Insights) and transitions into **`Bedtime Zen`** (`22:30–05:00`, showing **ONLY** a calm breathing/moon horizon + *"今晚想怎么收尾？"* + 1 primary CTA pill + Sound Mixer toggle).
   - **1-Tap Density Pill in Top Bar:** `探索版 Studio` ↔ `极简 Zen` (or `自动`) so users can explore full depth anytime OR lock ultra-minimal calm anytime.
3. **Weekly Sleep Story (`v1.0.0` Polish):**
   - **Gentler Streak-Style Weekly Review Modal/Card:** Summarizes the week's real wins without judgment (*"过去 7 天你提前了 18 分钟泊岸 · 护住了 49.5 小时修复睡眠"*), highlights top N-of-1 discovery, and invites 1 calm intention for next week—ready for SJTU campus beta launch!

---

## Part 4: Cross-Version Execution Guardrails

1. **Incremental Non-Breaking Architecture:** Every milestone extends `SleepStoreSnapshot` with optional backward-compatible fields (`caffeineLogs ?? []`, `experiments ?? []`, `densityMode ?? "auto"`) so existing `store.json` / Upstash records never break.
2. **Strict Anti-Bloat Discipline:** Even as `Full Studio` gains Borbély caffeine simulation, Tiimo day-blocking, Moodist sound mixing, and Bearable N-of-1 experiments, **`Bedtime Zen` MUST keep `<= 3` interactive controls on screen after 22:30**.
3. **Continuous Verification Standard:** Each milestone (`v0.6.0` → `v0.7.0` → `v0.8.0` → `v0.9.0` → `v1.0.0`) must pass `pnpm lint` (0 errors), `pnpm build`, extended `verify-api.mjs`, bilingual (`zh`/`en`) + dual-theme (`dark`/`warm-light`) SSR checks, and Vercel production deployment before moving to the next version.
