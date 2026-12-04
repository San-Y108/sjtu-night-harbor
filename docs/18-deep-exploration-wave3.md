# Deep Exploration Wave 3: Finals Survival Mode, Zeitgeber Light Anchors, Dorm Co-Living Pact, Deterministic Sleep Coach & Full Data Portability (`v1.0.0` → `v1.2.0`)

**Author:** `product-strategist`  
**Builds Upon:** [16-deep-exploration-roadmap.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/16-deep-exploration-roadmap.md) (`v0.6.0–v1.0.0`) & [17-deep-exploration-wave2.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/17-deep-exploration-wave2.md)  
**Scope:** Research & build-ready engineering specifications for `v1.0.0`–`v1.2.0` (`web/` untouched).

---

## 1. Exam / Finals Week Survival Mode (`finalsMode` — `v1.0.0`)

### 1.1 Scientific Grounding: Anchor Sleep & Prophylactic Napping
Research on university finals week shows that pulling all-nighters severely impairs hippocampal-to-neocortical memory consolidation and retrieval under exam stress—two extra hours of sleep outperform two extra hours of drowsy 3 AM cramming (Baylor "8-Hour Challenge"; Sleep Foundation). When 7.5–8h nights are temporarily impossible during SJTU finals (`东下院` 3 AM reality), two chronobiological protocols protect cognition:
1. **Anchor Sleep:** Guaranteeing a **fixed, consistent core block** every night (e.g., `4.5h` = 3 cycles or `6.0h` = 4 cycles at a stable anchor time) prevents circadian phase collapse and keeps neurobehavioral performance far higher than erratic `0h -> 10h` swings.
2. **Prophylactic Napping:** Taking a planned nap *before* intense late-evening study or an afternoon exam lowers homeostatic adenosine pressure proactively (`15–20m` for alert recall without inertia; `90m` full cycle for declarative memory consolidation).

### 1.2 Concrete Product & Engineering Spec
- **Data Model (`web/src/lib/types.ts`):**
  - Add to `UserProfile`: `finalsMode?: boolean` (default `false`), `finalsAnchorHours?: 4.5 | 6.0` (default `6.0`).
- **Behavior When `finalsMode === true`:**
  1. **Anchor Sleep Guardrail:** `TodayView` replaces the normal `targetBedtime` pressure badge with **"期末锚定保护 · 保底 4.5h / 稳妥 6.0h 核心睡眠"** (`Finals Anchor · Protect 4.5h / 6.0h Core`), highlighting exact `Latest Safe Lights-Out` before tomorrow's exam/class.
  2. **Prophylactic Nap Shift (`sleep-metrics.ts`):** `computeNapPlan()` switches into **Prophylactic Mode**—recommending either a `20–26m` power nap before afternoon exams or a `90m` memory-consolidation cycle in free midday gaps even if `sleepDebtHours` is moderate.
  3. **Zero-Guilt Copy:** Suppresses high-debt warning framing; displays *"通宵不会帮你记住，先保住连续 3–4 个完整睡眠周期，明早考场提取速度更稳"*.

---

## 2. Morning Daylight & Evening Screen-Dim Zeitgeber Check (`v1.0.0`)

### 2.1 Scientific Grounding: ipRGC & Phase-Response Curve
Morning outdoor daylight (`10–15 min` unfiltered, even overcast, thousands of lux vs. `< 500 lux` indoors behind dorm glass) activates retinal **ipRGCs** (melanopsin), suppresses residual melatonin, triggers a healthy cortisol awakening response, and **phase-advances evening melatonin onset (DLMO)**. Conversely, bright overhead dorm/screen light after `22:30` delays DLMO.

### 2.2 Concrete Product & Engineering Spec
- **Data Model (`web/src/lib/types.ts`):**
  - Add `morningDaylight10m?: boolean` (or include `"morning_daylight"` inside `DailyLifestyleTag`) and `eveningDimActive?: boolean` to `MorningCheckinLog` / `EveningShutdownLog`.
- **UI & Loop Integration:**
  1. **1-Tap Daylight Anchor (`TodayView` / `MorningSheet`):** One cheerful optional chip (`"☀️ 早起见到 10 分钟自然光"` / `"Got 10m outdoor daylight"`). Zero extra screen!
  2. **Evening Dim-Light Cue (`EnergyCurveHero`):** Automatically triggers a subtle warm-amber cue `90 min` before the user's `melatoninWindow` (*"再过 90 分钟进入入眠窗 · 现在调低屏幕亮度，褪黑素不会迟到"*).
  3. **Personal Discovery Link (`experiments.ts`):** Evaluates `morning_daylight` days vs. indoor-only days in `TagDiscoveries` (*"早上晒到自然光的日子，你晚上平均提前 16 分钟入睡"*).

---

## 3. SJTU Dorm Co-Living Quiet Mode & Shareable Dorm Pact (`v1.0.0`)

### 3.1 Campus Problem (`02` §1.1–1.3 + Dorm Research)
Dyadic actigraphy studies confirm dormitory roommates experience correlated sleep fragmentation from overhead lights, mechanical keyboards, and late-night gaming—yet students avoid direct confrontation, resorting to silent resentment or scrolling under blankets. Research shows **proactive structured roommate sleep agreements** paired with task lighting/earplugs significantly cut nocturnal friction.

### 3.2 Concrete Product & Engineering Spec
- **1. Dorm Quiet Mode (`UserProfile.dormQuietMode?: boolean`):**
  - When enabled (`Bedtime Zen` / `RecoverySheet`): dims screen luminosity further, disables speaker-required audio prompts unless headphones confirmed (displays `"已切换静音护眠 · 推荐戴上耳塞与眼罩"`), and swaps audible chimes for visual breathing pulses.
- **2. Shareable Non-Confrontational Dorm Pact (`DormPactSheet` inside `ConnectView` / `Today`):**
  - Interactive 4-toggle builder generating a warm, polite, non-preachy Chinese/English **"寝室温和熄灯公约"** card ready for 1-tap copy into the dorm WeChat group:
    - `主灯关闭时间` (`23:30` / `00:00`, late workers switch to directional desk lamp)
    - `语音/开黑静音线` (`00:00 后不开麦、切换薄膜/静音键或戴耳机`)
    - `早八静音承诺` (`明早有早八的室友出门前 30 分钟轻手轻脚`)
    - `互不内耗声明` (*"各自按自己的 DDL 节奏来，用桌灯+耳塞+眼罩互相兜底，不互相打扰也不互相卷"*)

---

## 4. Deterministic Personal Sleep Coach (`v1.1.0` — Zero LLM API Key)

### 4.1 Why Deterministic Local Intelligence Beats Generic Cloud Chatbots
1. **Zero API Cost & Zero Latency:** Runs 100% locally in TypeScript (`web/src/lib/sleep-coach.ts` + `POST /api/coach/ask`), works offline/on Vercel without OpenAI/Gemini API keys, and never hallucinates medical claims or violates `privacy-policy`.
2. **Deeply Grounded in Live User State:** Every reply cites the user's actual numbers (`sleepDebtHours`, `caffeineImpact.bedtimeResidualMg`, `wearableInsights.hrvTrendDeltaMs`, `socialJetlag.jetlagMin`, `tomorrowClassAdvice`, `deadlines`, `finalsMode`).

### 4.2 Supported Question Intents & Output Schema
- **API Contract (`POST /api/coach/ask`):**
  - Request: `{ questionId?: CoachQuestionId; customText?: string }`
  - Response: `{ answerTitleZh, answerTitleEn, answerBodyZh, answerBodyEn, dataPointsUsed: string[], suggestedAction?: { type: "open_nap" | "open_ritual" | "open_zen" | "enable_finals" | "open_caffeine"; labelZh: string; labelEn: string } }`
- **6 Built-In Student Questions (+ Bilingual Keyword Classifier for `customText`):**
  1. **`can_i_drink_coffee` (*"我现在还能喝咖啡/奶茶吗？"*)**: Simulates adding `140mg` (coffee) or `65mg` (milk tea) at `now` using the 5h half-life formula (`0.5^((targetBedtime - now)/5)`) on top of existing `todayLogs` -> tells user exact projected `23:30` residual mg (`< 25mg` green, `25–50mg` switch to low-caf/half-sugar tea, `> 50mg` warm warning + decaf suggestion).
  2. **`early_class_ddl_unfinished` (*"明早八点有课但作业还没写完怎么办？"*)**: Reads `tomorrowClassAdvice` + open `deadlines` -> computes exact hard cutoff (`wakeTime - 4.5h` or `- 6.0h`), tells user which single top DDL to park into tomorrow's first free `TimetableLesson` gap, and offers 1-tap `open_ritual`.
  3. **`weekend_sleep_in` (*"周末想补觉到十二点行吗？"*)**: Reads `socialJetlag.jetlagMin` + `sleepDebtHours` -> explains DLMO shift honestly and gives exact `09:00` wake + `13:30` nap recovery recipe.
  4. **`tired_despite_sleep` (*"为什么昨晚睡够了今天还是很累？"*)**: Inspects `sleepDebtHours`, `wearableInsights.hrvTrendDeltaMs`, `deepPct`, and `socialJetlag` -> pinpoints cumulative debt or circadian jetlag rather than blaming the user.
  5. **`cant_fall_asleep_now` (*"现在躺下脑子一直转睡不着怎么办？"*)**: Offers immediate `Cognitive Shuffle` + `60s Physiological Sigh` + `15s Voice Offload` launch button.
  6. **`finals_damage_control` (*"期末周连续熬夜怎么把伤害降到最低？"*)**: Explains `Anchor Sleep + Prophylactic Nap` and offers 1-tap `enable_finals`.

---

## 5. Full Data Portability & `ios-kit` Shortcuts v2 (`v1.1.0` / `v1.2.0`)

### 5.1 Schema-Validated Full Backup Export & Restore
- **Why Needed:** Campus beta students switching phones, clearing browser cookies (`nh_uid`), or moving from local Mac to cloud need lossless backup/restore beyond read-only pilot CSV.
- **API Spec:**
  - `GET /api/export/backup`: Downloads `night-harbor-backup-YYYY-MM-DD.json` containing `{ schemaVersion: "1.1.0", exportedAt, snapshot }` (redacting `shortcutToken` unless `?includeSecrets=1`).
  - `POST /api/import/backup`: Body `{ mode: "merge" | "replace", backup: unknown }`. Validates structure strictly (rejects malformed payloads with HTTP `400`, sanitizes IDs, strips unexpected keys, preserves user's current `profile.id` and `nh_uid` session, and merges deduplicated `morningCheckins`, `eveningShutdowns`, `sleepSessions`, `caffeineLogs`, `experiments`, and `deadlines`).

### 5.2 `ios-kit` Shortcuts v2 Expansion (Beyond Sleep Sync & Mindful Pause)
Expand `/Users/yanshuo/Desktop/syl睡眠项目/ios-kit/` & `docs/08` in `v1.1.0` with two zero-friction campus automations:
1. **Shortcut #3 (`Bedtime Auto-Dim & Zen Launch`):** Triggered at `22:45` or via Focus Mode (`Sleep`) → sets iPhone **Color Filters (Grayscale) ON**, reduces **White Point**, optionally posts `bedtimeProxyAt` to `POST /api/evening/shutdown`, and opens `Bedtime Zen` URL (`/?density=zen`).
2. **Shortcut #4 (`1-Tap Caffeine Quick Log`):** Lock-screen / Action-button Shortcut (*"美式 140mg / 奶茶 65mg / 抹茶 50mg"*) → calls `POST /api/caffeine?uid=<id>` with `x-sleep-token` at the current timestamp so logging an afternoon coffee takes **2 seconds** without opening the web app!

---

## 6. Consolidated `v0.9.0` → `v1.2.0` Release Sequence

| Release | Core Scope | Key Verification Target |
|---|---|---|
| **`v0.9.0`** | **Adaptive Dual-Density UX (`Full Studio` ↔ `Bedtime Zen`)** + **Weekly Sleep Story Card** | Auto-switch after `22:30` (`nh_density` cookie), `<= 3` controls in Zen mode, bilingual Weekly Story card, `pnpm lint && pnpm build`, `verify-api.mjs` Suite 15. |
| **`v1.0.0`** | **Finals Survival Mode (`finalsMode`)** + **Morning Daylight Anchor** + **Dorm Quiet Mode & Shareable Dorm Pact** | Anchor 4.5h/6.0h calculations, prophylactic nap shift, Dorm Pact copyable output, `verify-api.mjs` Suite 16, live Vercel deploy + `v1.0.0` tag. |
| **`v1.1.0`** | **Deterministic Personal Sleep Coach (`/api/coach/ask`)** + **Schema-Validated JSON Backup/Restore** + **`ios-kit` Shortcuts v2** | All 6 coach intents return personalized bilingual numbers, backup round-trip merge/replace tests, `ios-kit` curl smoke tests. |
| **`v1.2.0`** | **Campus Beta Polish** (In-app `?pilot=1` Consent & Day 18/28 `BPS-9 / WSPS-6 / ISI-3` Battery from `06-pilot-validation-kit.md`) | End-to-end pilot survey scoring + CSV export parity with `06` §(e) formulas. |
