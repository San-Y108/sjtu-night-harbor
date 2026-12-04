# Deep Exploration Wave 2: Social Jetlag, Cognitive Shuffle, 3 SJTU Persona Presets & Dual-Density UX Craft

**Author:** `product-strategist`  
**Complements:** [16-deep-exploration-roadmap.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/16-deep-exploration-roadmap.md) (`v0.6.0` → `v1.0.0`)  
**Code Reference Baseline:** `web/src/lib/demo-seed.ts`, `web/src/lib/types.ts`, `web/src/lib/sleep-metrics.ts` (`v0.5.0`)  
**Scope:** Research & design specification only (`web/` untouched).

---

## 1. Circadian Social Jetlag & The "Weekend Catch-Up Trap" (`v0.8.0` / `v0.9.0`)

### 1.1 Scientific Mechanism in College Students
- **The Trap:** Students accumulate weekday sleep debt under 08:00 AM class alarms, then "catch up" on Saturday/Sunday by waking 2–4 hours later (`11:00–12:30`).
- **Physiological Cost (DLMO Shift):** Sleeping past `09:30–10:00` blocks morning bright-light zeitgeber exposure and shifts **Dim Light Melatonin Onset (DLMO)** 1.5–2.5 hours later by Sunday night. When Monday's 08:00 class forces an early wake-up, the brain's melatonin hasn't risen yet on Sunday at `23:30`, producing acute Sunday-night sleep-onset insomnia and Monday morning cognitive fog.
- **Standard Formula (`Wittmann et al.` / `Roenneberg`):**
  Let $\text{MSW}$ be average weekday mid-sleep time and $\text{MSF}$ be average weekend (Fri/Sat nights → Sat/Sun mornings) mid-sleep time (in minutes from `18:00`):
  $$\text{SocialJetlagMin} = |\text{MSF} - \text{MSW}|$$
  - `< 45 min`: Aligned circadian anchor (`steady`)
  - `45–89 min`: Mild weekend drift (`mild_drift`)
  - `>= 90 min`: High Sunday-night insomnia risk (`high_drift`)

### 1.2 Gentle "Weekend Drift Guard" Product Design (Non-Punitive)
Never scold a student for sleeping in on Saturday! Instead, give them a **math-backed recovery alternative**:
1. **Saturday/Sunday Morning Anchor Rule ("1-Hour Anchor + Afternoon Nap Bridge"):**
   - When `sleepDebtHours >= 2.5` on Friday night, instead of letting the user sleep until `12:00` (which breaks Sunday DLMO), show a gentle **Weekend Recovery Card**:
     - *ZH:* `"周末想补觉很正常：建议最晚 09:00 起床晒 10 分钟光，把剩下的疲惫留给下午 13:30 的 90 分钟完整周期回血，这样周日晚不会失眠。"`
     - *EN:* `"Need weekend catch-up? Wake by 09:00 for 10m daylight, then take a 90-min afternoon recovery cycle at 13:30 so Sunday night stays effortless."`
2. **Sunday Evening "DLMO Pre-Shift" Cue:**
   - If `SocialJetlagMin >= 60 min` on Sunday, shift `Today`'s recommended wind-down cue **30 min earlier** with warm amber dim-light reminder (*"昨晚睡得偏晚，今晚褪黑素可能会迟到 30 分钟——先提前把屏幕调暗、放轻声景，不急着硬躺"*).
3. **Data Schema Addition (`InsightsAnalytics`):**
   - `socialJetlag: { weekdayMidSleepHHmm: string | null; weekendMidSleepHHmm: string | null; jetlagMin: number | null; status: "steady" | "mild_drift" | "high_drift"; sundayTipZh: string; sundayTipEn: string }`

---

## 2. Beyond White Noise: Cognitive Shuffle (SDI), Cyclic Sighing & 15-Sec Voice Offload (`v0.7.0` / `v0.8.0`)

### 2.1 Why Passive White Noise Fails During DDL Rumination
Passive rain/brown noise masks external dorm chatter, **but leaves internal working memory free to replay unfinished lab bugs or exam anxiety**. Research highlights three fast, eyes-closed interventions that actively disrupt executive rumination:

| Modality | Scientific Basis | How It Works Inside `Night Harbor` (Zero Server Cost) | Best Trigger |
|---|---|---|---|
| **1. Cognitive Shuffle ("思维随机洗牌")** | **Luc Beaudoin** *Somnolent Information Processing / Serial Diverse Imagining (SDI)*: rapidly imagining disconnected, neutral concrete objects mimics pre-sleep micro-dreams and blocks coherent worry loops. | **6-Second Paced Bilingual Deck** (screen near-black, optional Web Speech gentle voice or soft bell chime every 6s): cycles through 30+ curated neutral imagery prompts (`"木质楼梯"` → `"刚剥开的橘子"` → `"空荡的乒乓球台"` → `"远处的绿皮火车"` / `"wooden staircase"` → `"peeling a tangerine"` → `"empty ping-pong table"`). Zero interaction required after tapping **Start**. | Student is in bed (`Bedtime Zen` / `RecoverySheet`), brain won't stop spinning. |
| **2. Cyclic Physiological Sigh ("双吸慢呼生理叹息")** | **Balban et al. (2023, *Cell Reports Medicine*):** Double nasal inhale + long slow exhale lowers resting respiratory rate and activates vagal tone faster than standard mindfulness in 5 min/day. | **60-Second Guided Orb (`2s 吸气` + `1s 补吸一小口` + `6s 慢呼`) × 6 rounds**: upgrades `BreathingOrb.tsx` with a selectable mode pill (`生理叹息 60s` vs `慢节奏 4-2-6`). | Heart racing after closing laptop at `01:30 AM` or right before putting phone down. |
| **3. 15-Second Voice-to-Offload ("熄灯语音备忘")** | Combines `Scullin et al. (2018)` concrete task offloading with zero-typing friction in the dark. | Inside `RecoverySheet` / `Bedtime Zen`: optional microphone button using browser **Web Speech API (`SpeechRecognition`, `zh-CN` / `en-US`)** with instant fallback to quick text box (never breaks if browser denies mic). Speaks 1 sentence (*"明天记得把并发实验第三步跑完"*) → saves directly into tomorrow's `concreteNextSteps` & `DeadlineItem.parkedSlot`. | Lights are already off; typing on a bright keyboard would wake the student back up. |

---

## 3. Three Switchable SJTU Student Persona Presets (`v0.8.0` Exploration Switcher)

To make `Full Studio` immediately demonstrable across totally different student lifestyles (mirroring `web/src/lib/demo-seed.ts`), define **3 selectable 7-day showcase presets** accessible via `POST /api/demo { action: "load", preset: "ddl_sprinter" | "rbp_night_owl" | "steady_recovery" }` and a clean segmented pill in `ConnectView` / Demo Banner:

### Preset 1: `ddl_sprinter` — "赶 DDL 工科肝帝" / "STEM DDL Sprinter" *(Default Showcase Upgrade)*
- **Profile:** `chronotype: "intermediate"`, `targetBedtime: "23:30"`, `wakeTimeTarget: "07:30"`, `morning8amDays: [1, 3, 4, 5]` (Mon/Wed/Thu/Fri 8 AM classes).
- **7-Day Trajectory (`offset -6..0`):**
  - `-6`: `ddl`, delay `+68m`, `330m` (5.5h), SOL `34m`, SQS `4.5`, energy `2`, Watch (`deep 52 / core 198 / rem 60 / awake 20`, `hrv 48`, `rhr 61`)
  - `-5`: `ddl`, delay `+82m`, `312m` (5.2h), SOL `38m`, SQS `4.0`, energy `1`, **Caffeine `16:15` 140mg (Iced Americano)**
  - `-4`: `phone`, delay `+55m`, `354m` (5.9h), SOL `28m`, SQS `5.5`, energy `2`
  - `-3`: `ddl`, delay `+70m`, `336m` (5.6h), SOL `30m`, SQS `5.0`, energy `2`, Watch (`hrv 42`, `rhr 64`), shutdown `true`
  - `-2`: `ddl`, delay `+42m`, `384m` (6.4h), SOL `22m`, SQS `6.5`, energy `3`, shutdown `true`
  - `-1` *(Sat)*: `rbp`, delay `+30m`, `420m` (7.0h), SOL `18m`, SQS `7.0`, energy `3`
  - `0` *(Today)*: `ddl`, delay `+25m`, `396m` (6.6h), SOL `16m`, SQS `7.2`, energy `3`, Watch (`deep 70 / core 226 / rem 82 / awake 18`, **`hrv 38`**, **`rhr 66`**)
- **System Signals Triggered:** High `sleepDebtHours (~8.5h)`, HRV drop (`48 -> 38ms`) + RHR jump (`61 -> 66 bpm`) → **`SymptomRadar = "gentle_rest"`** (*"身体压力偏高，今天只保最核心 1 个 DDL + 安排 26 分钟午休"*), **3 urgent Canvas DDLs** (`CS2309`, `ECE3102`, `MATH2104`) ready for Tiimo energy-matched day blocking.

### Preset 2: `rbp_night_owl` — "报复性熬夜夜猫子" / "Revenge Night-Owl"
- **Profile:** `chronotype: "evening"`, `targetBedtime: "00:15"`, `wakeTimeTarget: "08:15"`, `morning8amDays: [1, 4]`.
- **7-Day Trajectory (`offset -6..0`):**
  - `-6`: `rbp`, delay `+75m` (`01:30`), `384m` (6.4h), SOL `24m`, SQS `6.0`, energy `2`, **Caffeine `15:30` 65mg (Milk Tea)**
  - `-5`: `phone`, delay `+85m` (`01:40`), `372m` (6.2h), SOL `32m`, SQS `5.5`, energy `2`
  - `-4`: `rbp`, delay `+65m` (`01:20`), `396m` (6.6h), SOL `22m`, SQS `6.5`, energy `3`, Watch (`hrv 51`, `rhr 58`)
  - `-3`: `phone`, delay `+60m` (`01:15`), `408m` (6.8h), SOL `25m`, SQS `6.5`, energy `3`, shutdown `true`
  - `-2` *(Fri night → Sat 11:45 wake)*: `rbp`, delay `+105m` (`02:00` → `11:45`), `525m` (8.75h), SOL `20m`, SQS `7.5`, energy `4`
  - `-1` *(Sat night → Sun 11:30 wake)*: `phone`, delay `+95m` (`01:50` → `11:30`), `510m` (8.5h), SOL `28m`, SQS `7.0`, energy `3`
  - `0` *(Sun night)*: `rbp`, delay `+30m` (`00:45`), `414m` (6.9h), SOL `34m`, SQS `6.5`, energy `3`, Watch (`hrv 53`, `rhr 58`)
- **System Signals Triggered:** Dominant causes `rbp` + `phone` (~86%), **Social Jetlag `>= 135 min`** from Sat/Sun late wake-ups → triggers **Weekend Drift Guard** + **Protected 20-min Guilt-Free Me-Time** + **Cognitive Shuffle** suggestion for Sunday-night DLMO lag.

### Preset 3: `steady_recovery` — "稳态恢复示范" / "Steady Recovery Model"
- **Profile:** `chronotype: "intermediate"`, `targetBedtime: "23:30"`, `wakeTimeTarget: "07:30"`, `morning8amDays: [1, 2, 4]`.
- **7-Day Trajectory (`offset -6..0`):**
  - `-6`: `rbp`, delay `+28m`, `420m` (7.0h), SOL `18m`, SQS `7.0`, energy `3`, **Caffeine `13:00` 110mg**
  - `-5`: `ddl`, delay `+18m`, `438m` (7.3h), SOL `15m`, SQS `7.5`, energy `4`, shutdown `true`
  - `-4`: `phone`, delay `+12m`, `450m` (7.5h), SOL `13m`, SQS `8.0`, energy `4`, Watch (`hrv 54`, `rhr 57`), shutdown `true`
  - `-3`: `rbp`, delay `+8m`, `462m` (7.7h), SOL `11m`, SQS `8.2`, energy `4`, shutdown `true`
  - `-2`: `ddl`, delay `0m`, `474m` (7.9h), SOL `10m`, SQS `8.5`, energy `5`, Watch (`hrv 58`, `rhr 55`), shutdown `true`
  - `-1`: `rbp`, delay `-10m`, `486m` (8.1h), SOL `9m`, SQS `8.8`, energy `5`, shutdown `true`
  - `0`: `phone`, delay `-5m`, `474m` (7.9h), SOL `10m`, SQS `9.0`, energy `5`, Watch (`deep 108 / core 238 / rem 114 / awake 14`, `hrv 61`, `rhr 54`)
- **System Signals Triggered:** `sleepDebtHours <= 0.8h`, `SRI >= 88`, `SocialJetlag < 30 min`, `SymptomRadar = "steady"`, active **N-of-1 Experiment** (*"14:00 后无咖啡因 + 充电放书桌"*) showing `-22 min` Delay Gap improvement!

---

## 4. Simplicity vs. Depth UX Craft (`Full Studio` ↔ `Bedtime Zen`)

To allow `v0.6.0`–`v1.0.0` to become *both* deeply analytical during the day and radically simple at night without layout bloat:

1. **Strict Surface Budget per Density Mode:**
   - **`Full Studio` (`07:00–22:29` or toggled):**
     - Keep `Today` scannable in 3 bands: (1) **24h Borbély Energy Curve** (with optional dashed Caffeine overlay + 1-tap `+ 咖啡/奶茶` pill); (2) **Today's Context Strip** (`Sleep Debt` · `Nap Window` · `Open DDLs`); (3) **Action Launchers** (`Day Planner`, `Me-Time + Mixer`, `DDL Safe Harbor`, `Morning Calibration`). Complex tools (What-If simulator, Tiimo Day Planner, N-of-1 Experiment Lab) open inside **clean dedicated Sheets or `Insights` cards**—never dumped inline on `Today`.
   - **`Bedtime Zen` (`22:30–05:00` auto or toggled):**
     - **Hides** all charts, debt counters, caffeine simulators, N-of-1 tables, and bottom navigation noise.
     - Displays **1 soothing visual** (soft horizon/breathing ring) + **1 warm line** (`"今晚不用再追进度了，选一个最轻的方式收尾"`) + **3 large pill actions max**:
       1. `放下一件事 / 语音备忘` (1-card Seal or 15s Voice Offload)
       2. `15 分钟专属时光 + 声景` (opens Soundscape Mixer + timer)
       3. `思维洗牌 / 60 秒叹息呼吸` (eyes-closed sleep onset aid)
2. **One-Tap Persona & Density Bar (Zero Visual Clutter):**
   - Put the `探索版 Studio` / `极简 Zen` toggle right alongside `夜/暖` and `中/EN` in the top pill bar (as a compact single icon/text pill), and keep the 3-Persona Showcase Switcher inside the top Demo Banner + `Insights` header (`仅在示例模式下显示`).
3. **Zero-Jargon Rule Maintained Across All New Capabilities:**
   - Never display `Process S`, `Process C`, `DLMO`, `SDI`, `N-of-1`, or `HRV SDNN` raw acronyms on primary action buttons—translate them into human student language (`"睡眠蓄水池"`, `"褪黑素入眠窗"`, `"思维洗牌"`, `"7 天小实验"`, `"恢复指数"`), while optionally showing concise plain-language explanations inside `Insights` info tooltips (`ⓘ`).
