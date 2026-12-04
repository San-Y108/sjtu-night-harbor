# PRD-v1-Locked: SJTU Student Sleep Support Product ("夜泊 / NightHarbor" MVP)
**Status:** Locked Week-1 PRD (Phase 2 Execution Ready)  
**Target Platform:** Mobile-First PWA (Next.js App Router + TypeScript + Tailwind CSS, Mac + iPhone primary setup)  
**Evidence & Grounding:** [01-academic-research.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/01-academic-research.md) (`#11`), [02-social-competitor-research.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/02-social-competitor-research.md) (`#8`), [03-tech-feasibility-canvas-wearables.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/03-tech-feasibility-canvas-wearables.md) (`#7`, `#10`), [04-requirements-clarification-and-roadmap.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/04-requirements-clarification-and-roadmap.md) (`#12`), [00-verification-report.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/00-verification-report.md) (`#13`)

---

## 1. Summary
A mobile-first Progressive Web App (PWA) for Shanghai Jiao Tong University (SJTU) students that cuts late-night sleep delay by resolving its three real campus triggers—**revenge bedtime procrastination (RBP)**, **Canvas DDL crunch / inability to wrap up**, and **bedtime phone scrolling**—through a 3-minute **"Safe Harbor" evening shutdown loop**, optional **iPhone Apple Health Shortcuts**, and a **10-second compassionate morning calibration**. It replaces punitive sleep trackers and rigid locks that students abandon in 3–7 days with an autonomy-preserving, non-judgmental ally validated over a 4-week pilot.

---

## 2. Locked Requirements Decisions (Q1–Q6)

| Gate | Locked Decision | Operational Constraint for Engineering & Pilot |
|---|---|---|
| **Q1: Delivery Platform** | **Mobile-First PWA** (Next.js + Tailwind + Postgres/Supabase schema; local atomic JSON store for immediate Mac/iPhone testing) | Instant QR/URL campus distribution; includes WeChat-WebView detector → Safari "Add to Home Screen" (A2HS) onboarding + iOS Shortcuts + `.ics` alert bridge. |
| **Q2: MVP Hero Wedge** | **Unified "Safe Harbor Shutdown + Guilt-Free Me-Time" Evening Loop** | One 30–180s evening flow handles DDL offloading, RBP autonomy budget, and phone pause, tagged by a 1-tap root-cause selector (`rbp \| ddl \| phone`). |
| **Q3: Canvas & Wearable Tiering** | **SJTU Canvas `.ics` feed (P0)** + 1-tap Mark Done/Park; **Optional Canvas PAT (P1)**. **Zero-wearable 10s check-in (P0)** + **iOS Shortcuts HealthKit webhook (P0/P1)** | Handles Tier A (Apple Watch `Core/Deep/REM + SDNN HRV`) and Tier B (Huawei/Xiaomi/Garmin→Apple Health duration-only). No Android Health Connect, Huawei HMS, Xiaomi cloud, or paid aggregators in v1. |
| **Q4: Pilot Design & Timeline** | **Within-Subject Pre-Post Pilot (`N = 15–30` SJTU students)** | **Days 18–21 Morning:** Baseline Observation (**3–4 nights**, Nights 18–20). **Evening of Day 21 → Night of Day 27:** Active Intervention (**7 full nights**, Nights 21–27). **Day 28 Morning:** Post-Pilot Battery + Exit Interviews *(incorporating Verifier fix in `00-verification-report.md`)*. |
| **Q5: Baseline Survey** | **90-second Week-1 SJTU Micro-Survey** ready in `docs/06-pilot-validation-kit.md` | Run immediately (`N >= 30`) unless founder supplies prior dataset; validates iOS/Android & watch distribution before Day 14 staging lock. |
| **Q6: Identity & Privacy** | **Pseudonymous Student ID + Explicit Informed Consent** (no jAccount password/OAuth in v1) | Read-only Canvas `.ics` URLs; optional PAT stored strictly client-side/encrypted with 1-click revoke. Zero social feeds, ads, or paywalls. |

---

## 3. Background & Objective

- **Why Now / Campus Reality:** In large-scale Chinese college cohorts, **39.42%** report poor sleep quality (`Ma et al., 2020`) and **10.5%** suffer severe bedtime procrastination (`Zhang et al., 2025`, `N=20,704`); in Shanghai specifically, mobile dependency degrades sleep via bedtime procrastination and FoMO (`Huang et al., 2023`, `N=881`). SJTU students face intense DDL cycles (e.g., 东下院 at 3 AM, 8 AM morning classes, dorm lighting spillover) where existing apps fail within 3–7 days due to broken-streak shame (SleepTown), ad/paywall bloat (小睡眠/蜗牛睡眠), willpower-paradox lockouts (Opal/One Sec), or orthosomnia data anxiety (AutoSleep).
- **Objective:** Prove within 4 weeks that a Canvas-aware, psychologically supportive behavioral closed-loop PWA reduces bedtime delay and pre-sleep arousal with high student retention and zero app-induced guilt.

### Key Results (Day 28 Campus Beta Gate)
1. **Behavioral Efficacy:** Among pilot completers (`N >= 15` with `>= 3` baseline nights and `>= 5` intervention nights), achieve a mean **Bedtime Delay Gap** (`actual_lights_out − intended_bedtime`) reduction of **`>= 15–20 minutes`** and directional improvement in **Bedtime Regularity (SD / SRI)** from Baseline (Nights 18–20) to Intervention (Nights 21–27).
2. **Psychometric Shift:** Directional improvement from Day 18 Pre to Day 28 Morning Post on **Chinese BPS-9**, **WSPS-6**, **ISI-3**, and daily **Single-Item SQS (0–10)**.
3. **Retention & Psychological Safety:** Achieve **`>= 50%` Day-7 active retention** with **`< 10%` of participants** reporting app-induced guilt/anxiety and **`>= 95%` Canvas `.ics` sync reliability**.

---

## 4. Market Segments (JTBD) & Value Propositions

### 4.1 Target Segments (Prioritized for MVP)
1. **Paralyzed DDL Perfectionist ("被 DDL 悬顶"):** SJTU STEM/research students trapped by Zeigarnik rumination around `oc.sjtu.edu.cn` deadlines and afraid to stop working before tomorrow's 8 AM class.
2. **Depleted Night-Owl ("被白天掏空"):** Students with packed daytime schedules who stay up past midnight to reclaim autonomous "Me-Time" because sleeping feels like *"fast-forwarding to tomorrow's alarm."*
3. **Overstimulated Scroller ("停不下指尖"):** Exhausted students whose prefrontal control is depleted in bed, trapped in low-friction short-video/social loops to avoid silence or FoMO.
*(Secondary segment covered naturally via non-wearable + flexible anchor design: **Dorm Rhythm Drifter**).*

### 4.2 Six-Part Value Proposition Spine
- **Who:** SJTU students losing sleep to unfinished Canvas DDLs, daytime autonomy deprivation, or bedtime phone loops.
- **Why:** Safely close the workday, reclaim guilt-free personal time, and put the phone down without self-attack.
- **What before:** SleepTown collapses buildings on late DDL nights; 小睡眠/潮汐 only play audio *after* you put the phone down; Opal/One Sec rely on depleted midnight willpower; AutoSleep requires an Apple Watch and triggers morning score anxiety.
- **How:** Pulls real SJTU Canvas `.ics` DDLs into a **3-minute Safe Harbor shutdown** (writes tomorrow's concrete first step per `Scullin et al., 2018` + reserves a **15-min Guilt-Free Me-Time** window + triggers optional **10-sec Mindful Pause** Shortcut per `Grüning et al., 2023`), followed by a **10-second morning energy calibration**.
- **What after:** Students close laptops earlier with peace of mind, fall asleep faster, and start the next day with realistic energy pacing instead of shame.
- **Alternatives:** SleepTown, 小睡眠, 潮汐, Finch, Opal, One Sec — chosen because it understands **real SJTU Canvas DDLs**, requires **no smartwatch**, and **never punishes a late night**.

---

## 5. Solution: User Flows, State Machine & P0/P1/P2 Specs

### 5.1 Core User Flow & Evening State Machine

```text
[First Visit in WeChat?] --Yes--> [Interstitial: "Tap ··· -> Open in Safari/Browser"]
         | No
         v
[Onboarding (<90s)]: Target wake/8AM class days + Chronotype + Pick 2 Friction Helpers + Paste Canvas .ics (or Load SJTU Demo)
         |
         +--> [Optional iPhone Setup]: Safari A2HS (Web Push) + Morning Health Shortcut + 23:00 Mindful Pause Shortcut + winddown.ics
         |
         v
=== DAILY CLOSED LOOP ===
  (1) Evening Window (Before Target Bedtime, OR Anytime Late-Night Recovery e.g. 02:30 AM)
      |-- State A (Normal / High-Energy): 15-30m Guilt-Free Me-Time Timer -> 3-min Safe Harbor DDL Triage (Write tomorrow's 1st step & Seal/Park card) -> Optional If-Then Plan -> "Ready for Lights-Out" (logs bedtime proxy)
      |-- State B (High-Strain / Past Target Bedtime >= 23:30 / 02:30 AM): Auto-offer 1-Tap "Low-Energy / Late-Night Recovery Mode" -> 30s single-card Park + instant calm switch (ZERO streak loss)
         |
         v
  (2) Overnight Capture (Passive)
      |-- iOS Shortcuts Wake-Up Webhook (Tier A: Apple Watch stages + SDNN HRV; Tier B: Huawei/Xiaomi/Garmin duration)
      |-- OR Zero-Wearable Fallback (passive evening proxy + morning 10s check-in)
         |
         v
  (3) Morning Window (<15s Calibration)
      |-- Pre-filled Lights-Out / Wake Time (editable) + SOL (min) + SQS (0-10) + Energy (1-5) + Optional 1-Tap Cause Tag (rbp | ddl | phone)
      |-- Output: Compassionate Daytime Energy Pacing Card (e.g., 20m midday nap suggestion, heavy-work timing) — NO red warnings or score judgment
```

### 5.2 Functional Requirements (Aligned with `web/` API Contract)

#### P0 — Must-Have for Day 18 Pilot Launch
1. **Onboarding & WeChat/A2HS Guard (`GET/POST /api/profile`):**
   - Detect `MicroMessenger` User-Agent and show a visual guide to open in Safari/Chrome.
   - Guide iOS Safari users through 15-second "Add to Home Screen" for Web Push (`iOS 16.4+`).
   - Capture chronotype, weekly 8 AM class days, target bedtime, user-selected **2 friction helpers** (from `Olson et al., 2022`: grayscale after 23:30, charger away from bed, DND batching, narrative audio fade), and pilot phase (`baseline` vs. `intervention`).
2. **SJTU Canvas `.ics` DDL Sync & Closure (`GET/POST /api/canvas/deadlines`, `PATCH /api/canvas/deadlines/[id]`, `POST /api/canvas/sync`):**
   - Parse RFC 5545 `.ics` feeds from `oc.sjtu.edu.cn` and JI Canvas (folded lines, `TZID=Asia/Shanghai`, UTC `Z`, `ETag` caching).
   - Provide **1-click SJTU Demo DDL Seeder** (`useDemo: true`) for instant evaluation before pasting a personal `.ics` link.
   - Support **1-tap "Mark Done / Park to Tomorrow"** + Scullin concrete next-step text field (solves `.ics` omission of submission status) + manual quick-add for undated/WeChat tasks.
   - **Guardrail:** After 23:00 (or in Late-Night Recovery), *never* show an unedited wall of overdue DDLs—only show at most the top 1–2 items inside the calming **Safe Harbor Park** card.
3. **Evening Safe Harbor Shutdown & Recovery (`GET/POST /api/evening/shutdown`):**
   - **Guilt-Free Me-Time Budget:** Interactive 15–30 min countdown timer before sleep transition.
   - **Scullin Offload & Card Seal:** Write 1–3 concrete next-morning first steps → animated "Seal & Park until Tomorrow 09:00" transition.
   - **MCII If-Then Selector:** Pre-built campus obstacle templates (*"If it's 23:30 and my lab code still bugs out → I write the failing test name and close the lid"*).
   - **Anytime Late-Night Recovery Mode:** Always accessible regardless of hour (01:00–05:00 AM), logging `recoveryMode: true` and `bedtimeProxyAt` without penalty.
   - **1-Tap Root-Cause Tagger:** `rbp` (想保留自己的时间) | `ddl` (作业/DDL 没收尾) | `phone` (刷手机停不下来).
4. **10-Second Morning Check-In & Energy Pacing (`GET/POST /api/morning/checkin`):**
   - Abbreviated Consensus Sleep Diary: `intendedBedtime`, `actualLightsOut`, `sleepOnsetLatencyMin`, `wakeTime`, `sqs` (0–10), `morningEnergy` (1–5), optional `manualWatchDurationMin`, and `causeTag`.
   - Auto-prefill from latest Apple Health session if available.
   - Compute **Bedtime Delay Gap** (`min`) and **7-day SRI / Bedtime SD**; display a **Daytime Energy Pacing Card** (light vs. deep work blocks + optional 20-min afternoon power-nap window).
5. **iOS Shortcuts Apple Health Ingestion (`GET/POST /api/health/apple-shortcut`):**
   - Authenticated via `x-sleep-token` header or token query parameter.
   - Merge overlapping `inBed` / `asleep*` intervals across midnight (`<45 min` gap merge); output Tier A (`Core/Deep/REM/Awake` + `SDNN HRV`) and gracefully null-handle Tier B (duration-only from Huawei/Xiaomi/Garmin synced to Apple Health).
6. **Pilot Telemetry Export (`GET /api/export/pilot-data`):**
   - Export anonymized JSON/CSV of daily check-ins, evening shutdown events, Bedtime Delay Gap, SOL, SQS, and SRI for Week-4 analysis.

#### P1 — Week 3 Stretch (Only After P0 Passes Day 14 Staging)
- **Layer-2 `.ics` Wind-Down Alert Bridge (`GET /api/calendar/winddown.ics`):** Subscribable calendar feed so native iOS/Android calendars fire offline bedtime reminders. *(Scaffolded in backend; expose cleanly in UI setup drawer).*
- **iOS Shortcut #2 (10-Sec Mindful Pause Gate):** Pre-built iPhone Personal Automation triggered on opening Xiaohongshu/Bilibili/Douyin after 23:00 (`Grüning et al., 2023` pattern with explicit **"放下手机，明早再看"** exit).
- **Optional Read-Only Canvas PAT Mode:** Client-encrypted/local-first opt-in (`/api/v1/planner/items`, `/users/self/todo`) to auto-clear submitted assignments, with 30–60d expiry prompt & 1-click revoke.
- **Breakpoint Bookmark:** Save exact video/episode timestamp before sleep transition.

#### P2 / Explicit Non-Goals (Strictly Excluded from Weeks 1–4)
- WeChat Mini Program (`备案` 7–20 working days; `wx.getWeRunData` steps-only).
- Native React Native / Expo / TestFlight / Play Store Health Connect declarations.
- Direct Huawei HMS, Xiaomi/Zepp, Garmin, or paid $300–$499/mo aggregators (Terra/Vital/ROOK).
- Canvas OAuth2 Developer Key or SJTU jAccount OAuth login.
- Social feeds, public leaderboards, intrusive notifications (>2/night), ads, or paywalls.

---

## 6. Non-Punitive Psychological Copy Guardrails ("Ally, Not Warden")

| Moment | Forbidden Pattern (Causes Shame/Churn) | Required Copy Standard (Self-Compassion + Autonomy) |
|---|---|---|
| **Missed Target Bedtime (02:15 AM)** | ❌ *"你已晚睡 2 小时 15 分，连续早睡记录已清零！"* / 房子倒塌动画 | ✅ *"已经很晚了，辛苦了。现在进入「深夜安全停靠」：用 30 秒把没写完的断点存好，今晚剩下的睡眠我们帮你守住。"* |
| **Unfinished Canvas DDL at Night** | ❌ 标红倒计时 *"逾期警告：3 项任务未完成"* | ✅ *"先把「明日第一行动作」写下来锁进明早 09:30 的空档，大脑不用再替你扛着它入睡。"* |
| **Short Sleep Morning (5.2h)** | ❌ *"睡眠评分 48（不及格），严重睡眠负债！"* | ✅ *"昨晚睡了 5 小时 12 分——身体依然完成了一次修复。今天 14:00 精力会略低，建议把机械整理放下午，中午留 20 分钟闭目小憩。"* |
| **Phone Friction Gate** | ❌ *"禁止打开小红书！已锁定"* | ✅ *"先深呼吸 10 秒：现在刷手机是为了放松，还是已经困了？"* + 醒目按钮 **「放下手机，明早再看」** |
| **Returned After 3 Days Off** | ❌ *"你已中断打卡 3 天"* | ✅ *"欢迎回来。生活总有赶工周，不需要补卡，今晚按你现在的节奏重新开始就好。"* |

---

## 7. Red-Team PRD Attack (`source-command-red-team-prd`)

### Top Ranked Kill-Assumptions

1. **Claim:** *SJTU students will install/open a PWA in Safari (via A2HS) and consistently complete a 30s–3m evening ritual + 10s morning check-in for 10+ days without dropping off at Day 3–7.*
   - **Fails if:** Students open the QR link inside WeChat, ignore the "Open in Safari" step, never see reminders, and drop below 30% retention by Day 4.
   - **Evidence to get this week:** Measure how many of 5 pilot-test SJTU students successfully complete WeChat → Safari → A2HS + 1 Canvas `.ics` paste unassisted in hallway usability tests.
   - **Kill criterion:** `< 3/5` students finish onboarding in `< 3 minutes` OR `> 2/5` refuse Safari A2HS.
   - **Cheapest test:** 15-minute 5-student hallway prototype walkthrough on Day 9–10 before writing full backend cron logic.

2. **Claim:** *Canvas `.ics` feed alone (plus 1-tap Mark Done) is sufficient for DDL crunch without live Canvas submission status (PAT).*
   - **Fails if:** Students have 15+ recurring/already-submitted `.ics` events cluttering Safe Harbor every night and abandon the app because toggling them manually feels tedious.
   - **Evidence to get this week:** Inspect 3 real `oc.sjtu.edu.cn` `.ics` exports from SJTU students across different majors (CS/SE, Math, Humanities).
   - **Kill criterion:** Average student `.ics` feed contains `> 10` noisy non-DDL events per week that obscure real assignments.
   - **Cheapest test:** Parse 3 real student `.ics` files with `ics-parser.ts` on Day 4–5 and verify filtering rules (`SUMMARY`/keyword/time-of-day heuristics).

3. **Claim:** *A 15-minute "Guilt-Free Me-Time" + 3-minute Safe Harbor offload meaningfully reduces bedtime delay in a 7-night intervention window.*
   - **Fails if:** During high-pressure SJTU weeks, students simply skip the evening loop on DDL nights and only log on easy nights (healthy-night bias, zero real behavior change).
   - **Evidence to get this week:** Compare self-reported willingness to use "Late-Night Recovery Mode" at 01:30 AM during exit/concept interviews.
   - **Kill criterion:** Students treat the app as "only for normal nights" (`0%` usage on DDL nights).
   - **Cheapest test:** Run a 3-night personal dogfood + 5-student micro-diary test in Week 2 using the clickable prototype + manual Safe Harbor form.

4. **Claim:** *Students will configure the iPhone Apple Health & Mindful Pause Shortcuts.*
   - **Fails if:** Shortcuts personal automation setup (>4 steps) fails for non-technical students, leaving wearable & phone-pause adherence near zero.
   - **Evidence to get this week:** Time 3 non-CS SJTU students importing the iCloud Shortcut link and triggering 1 test POST.
   - **Kill criterion:** `< 2/3` succeed within 3 minutes using `docs/08-iphone-shortcuts-and-canvas-guide.md`.
   - **Cheapest test:** Live 1-on-1 screen-share test of `ios-kit/` Shortcut flow in Week 2.

### What's Well-Reasoned
- Avoiding WeChat Mini Program (`备案` delay) and native Expo/HealthKit (review gates) protects the 4-week timeline.
- Decoupling scientific outcome capture (`10s` zero-wearable diary + pre/post `BPS-9/WSPS-6/ISI-3`) from Apple Watch ownership ensures 100% cohort inclusion across iOS and Chinese Android devices.
- Grounding evening design in `Scullin et al. (2018)` offloading + `Grüning et al. (2023)` pause-with-exit + `Finch`-style zero-punishment directly attacks the exact failure modes of all 10 competitors.

### What Couldn't Be Assessed Yet
- Exact baseline prevalence of iOS vs. HarmonyOS/HyperOS and smartwatch ownership in our specific SJTU recruitment pool (to be answered by the Week-1 Micro-Survey in `06-pilot-validation-kit.md`).
- Whether `oc.sjtu.edu.cn` WAF rate-limits frequent polling from a single cloud IP (mitigated via staggered `ETag` polling).

---

## 8. Pre-Mortem Risk Analysis (`pre-mortem`)

*Scenario: It is Day 28, and the SJTU 4-week pilot failed—either fewer than 8 students completed 7 days, or there was no measurable bedtime improvement.*

### Tigers (Real Risks)
1. **[Launch-Blocking] iOS WebView & Push Friction Kills Day-2 Return:** Students scan QR in WeChat, stay inside WeChat WebView, never install PWA to Home Screen, receive zero evening cues, and forget the app by Day 2.
2. **[Launch-Blocking] Noisy Canvas `.ics` Feeds Overwhelm Safe Harbor:** Real `oc.sjtu.edu.cn` `.ics` feeds mix lectures/quizzes/submitted labs; seeing clutter at 23:30 spikes anxiety instead of calming it.
3. **[Launch-Blocking] Compressed Intervention Window (< 7 Nights):** Engineering slips past Day 18, leaving only 3–4 intervention nights before Day 28 and rendering pre-post data noisy.
4. **[Fast-Follow] Shortcut Fatigue Among Non-Tech Students:** Apple Health Shortcut import works for CS peers but confuses humanities/bio students, reducing wearable auto-sync.
5. **[Track] Shared-Dormitory Environmental Override:** Roommates keeping overhead lights on or voice-chatting at 01:00 AM limits sleep onset improvements even when the user closes their phone.

### Paper Tigers (Overblown Concerns)
- **Lack of Direct Xiaomi/Huawei Cloud Sync:** Unnecessary for 4-week efficacy; `02` & `03` show students gladly tap 10s check-in or type watch duration if the app relieves evening stress, and direct vendor approvals cannot finish in 4 weeks anyway.
- **No Gamified Badges / Social Feed:** `02` proves streak pressure & social comparison actively *cause* abandonment and fake check-ins; cutting them strengthens retention.

### Elephants (Unspoken Team Worries)
- **Pilot Selection Bias ("Only Light Sleepers Join"):** Recruiting via friendly dorm circles may yield students without severe DDL/RBP issues, causing floor effects on BPS/WSPS. *Investigation:* Stratify Day 18 recruitment across STEM DDL-heavy labs/courses and screen baseline BPS score.
- **Observer/Hawthorne Fatigue:** Even 10s/day feels nagging if morning & evening prompts feel clinical. *Investigation:* Test micro-copy warmth in Week 2 hallway checks.

### Action Plans for Launch-Blocking Tigers

| Launch-Blocking Tiger | Concrete Mitigation Action | Owner | Due Date |
|---|---|---|---|
| **1. WeChat WebView & Push Drop-Off** | Ship mandatory `MicroMessenger` → Safari redirect screen + 15s A2HS visual guide + Layer-2 `.ics` Wind-Down Calendar Alert subscription + optional email/WeChat reminder ping if silent >36h. | `ui-designer` & `tech-architect` | **Day 14** (Gate 2) |
| **2. Noisy Canvas `.ics` Clutter** | Collect 3 real SJTU `.ics` samples in Week 1; add smart midnight cap (max 2 active items in Safe Harbor) + 1-tap **"已完成 / 暂存明天 / 隐藏此项"** actions + Demo DDL fallback. | `tech-architect` & `ui-designer` | **Day 14** (Gate 2) |
| **3. Slipped Day 18 Pilot Launch** | Enforce strict Day 7 Scope Freeze; treat all P1 items (PAT mode, audio fade, breakpoint bookmark) as post-P0 stretch; pre-recruit `N=20–30` SJTU students on Days 14–17 so Baseline starts cleanly on Day 18 and Post-Survey runs Day 28 morning (full 7 intervention nights). | `product-strategist` & `coordinator` | **Day 7 / Day 18** |
