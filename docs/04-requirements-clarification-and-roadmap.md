# Integrated Requirements Clarification, Product Strategy & 4-Week Roadmap
**Project:** SJTU College Student Sleep Support Product  
**Stage:** Stage B — Fully Integrated Strategy & Execution Blueprint  
**Synthesized Evidence Base:**
- **Academic & Clinical Evidence:** [docs/01-academic-research.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/01-academic-research.md) (`lit-researcher`, board **#11** — 50 verified citations across OpenAlex/PubMed)
- **Social Listening, Competitor Teardown & JTBD:** [docs/02-social-competitor-research.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/02-social-competitor-research.md) (`social-researcher`, board **#8** — SJTU/CN/global student voices + 10-app churn analysis)
- **Technical Feasibility & MVP Architecture:** [docs/03-tech-feasibility-canvas-wearables.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/03-tech-feasibility-canvas-wearables.md) (`tech-architect`, board **#7** & URL fix **#10** — SJTU Canvas `oc.sjtu.edu.cn`, wearables, and PWA stack)

---

## 1. Structured Requirements Clarification Checklist (User Decision Gate)

Before locking the Week 1 PRD (`create-prd`), the product owner should confirm the **6 decisions** below. Each default is pre-validated against `#7`, `#8`, and `#11` so engineering can proceed immediately if no overrides are requested.

| # | Decision Topic | Options | Recommended Default (Evidence-Backed) | Decision Rationale from `01`–`03` |
|---|---|---|---|---|
| **Q1** | **MVP Delivery Platform (Weeks 2–4)** | **A.** Mobile-first PWA (Next.js/React + Postgres/Supabase) + iOS Shortcuts + `.ics` calendar bridge<br>**B.** WeChat Mini Program (微信小程序)<br>**C.** Native React Native (Expo) / Swift via TestFlight | **Option A: Mobile-first PWA + iOS Shortcuts** | `03` (#7) proves Mini Program ICP filing (`备案`) takes 7–20 working days and `wx.getWeRunData` exposes steps only; native Expo/TestFlight adds $99 + App/Play Health review delays. PWA ships via instant QR/URL in SJTU dorm/Shuiyuan groups, with Safari A2HS + iOS Shortcuts + `.ics` alerts mitigating iOS Web Push limits. |
| **Q2** | **MVP Hero Wedge** | **A.** Unified **"Safe Harbor Shutdown + Guilt-Free Me-Time"** loop (covers DDL offloading, RBP autonomy buffer, and phone pause)<br>**B.** DDL-only task planner<br>**C.** Strict phone blocker / sleep tracker | **Option A: Unified Evening Shutdown Loop** | `01` (#11) & `02` (#8) show the 3 causes reinforce each other nightly (DDL stress drives phone escape; autonomy deficit triggers RBP). Hard blockers fail via willpower paradox (Opal/One Sec), while strict trackers trigger 3–7 day shame/churn (SleepTown). A single 30–180s evening loop with a 1-tap cause tagger handles all three. |
| **Q3** | **SJTU Canvas & Wearable Integration Scope** | **A.** Tiered: Canvas `.ics` feed + 1-tap "Mark Done/Park" (P0), optional encrypted/local PAT (P1); Wearables via 10s check-in baseline (P0) + iOS Shortcuts HealthKit webhook (P0/P1); direct Huawei/Xiaomi/Garmin APIs deferred (P2)<br>**B.** Require direct Huawei/Xiaomi/Garmin cloud sync in Week 3<br>**C.** Manual DDL & sleep entry only | **Option A: Tiered P0/P1** | `03` (#7) verifies `oc.sjtu.edu.cn` `.ics` feeds require zero IT approval (~1 day build) and SJTU PATs work for `/planner/items` (P1). Huawei HMS (~10-day corporate review), Xiaomi (no open sleep REST API), Android Health Connect (blocked on domestic ROMs), and $300–$499/mo aggregators are unviable in 4 weeks. |
| **Q4** | **Pilot Study Design & Sample Size** | **A.** Within-subject Pre-Post Pilot: **3–4 day Baseline + 7–10 day Intervention** (`N = 15–30` SJTU students, launched Day 18)<br>**B.** 2-arm RCT (`N = 50+`, 14d intervention)<br>**C.** Internal team dogfooding (`N = 3–5`) | **Option A: `N = 15–30`, 3–4d Baseline + 7–10d Intervention** | `01` (#11) cites 14-day RCTs (`Chen et al., 2026`; `Kok et al., 2026`; `Mairs & Mullan, 2015`) showing measurable deltas in 7–14 days. Launching Day 18 gives 10–11 nights of real data inside Week 4 without starving build time. |
| **Q5** | **Existing SJTU Survey Data vs. Week-1 Micro-Survey** | Do you already have SJTU student questionnaire/interview data on sleep habits, Canvas usage, and watch ownership? | **If yes, ingest into PRD; if no, run a 48h `N >= 30` SJTU micro-survey in Week 1** (spec in §6.4) | Grounded in `survey-design`: prevents coverage error on % Apple Watch vs. Xiaomi/Huawei vs. no wearable, % Android vs. iOS, and top self-reported trigger (RBP vs. DDL vs. phone). |
| **Q6** | **Campus Beta Identity & Privacy Boundary** | **A.** Pseudonymous user ID + explicit informed consent + read-only `.ics`/optional local PAT<br>**B.** Mandatory SJTU jAccount OAuth (`api.sjtu.edu.cn`) in MVP | **Option A: Pseudonymous ID + Consent** | `03` (#7) clarifies jAccount OAuth (`my.sjtu.edu.cn`) requires app registration and does **not** grant access to `oc.sjtu.edu.cn` Canvas DDLs anyway. Defer jAccount OAuth to Phase 2 (for 8:00 AM timetable `lessons` auto-import). |

---

## 2. Grounded Product Mechanism, JTBD Segments & Psychological-Safety UI Principles

### 2.1 Evidence-to-Product Mechanism Matrix (Synthesizing `01` #11 & `02` #8)

Rather than building a generic sleep tracker or punitive alarm, the product treats late-night delay as **three distinct causal loops** governed by a shared **COM-B + JITAI + Self-Compassion** backbone:

| Root Cause | Scientific Mechanism (`01`) & SJTU Reality (`02`) | MVP Product Intervention | Psychological-Safety UI Rule (`02` §6.2 + `01`) |
|---|---|---|---|
| **1. Revenge Bedtime Procrastination (RBP)** | Daytime autonomy deprivation (`Wang et al., 2026`, `N=717`), daily stress (`Schmidt et al., 2023`, $b=2.32$), end-of-day depletion (`Kamphorst et al., 2018`), evening chronotype (`Zhu et al., 2022`). Students feel *"early sleep = fast-forwarding to tomorrow's 8 AM alarm"* (`02` §1.2, §2.1). | **Protected 15–30 min "Guilt-Free Me-Time" Window** scheduled *before* lights-out + **1-Tap Low-Energy Shutdown Mode** on high-stress/DDL days + **Dynamic Chronotype-Calibrated Target Bedtime** anchored to next-day 8 AM class. | **Zero Broken-Streak Punishment & Anytime Entry:** Never destroy virtual houses/streaks (SleepTown failure mode). Even at 02:30 AM, show an empathetic **"Late-Night Safe Harbor / Recovery Mode"** (`Sirois et al., 2018`; Finch model) without ads or streak-pressure screens. |
| **2. DDL Crunch & Unable to Wrap Up** | Unfinished tasks trigger Zeigarnik affective rumination (`Syrek et al., 2017`). `Scullin et al. (2018)` PSG RCT (`N=57`) proved a **5-min specific bedtime to-do list** cut Sleep Onset Latency by **~9 min** (~16 vs. ~25 min). SJTU students hit 3 AM 东下院 crunches & dorm light guilt (`02` §1.1). | **Canvas `.ics` DDL Triage + 3-Min "Safe Harbor" Shutdown Ritual:** Prompts 1–3 concrete next-morning first steps (e.g., *"Open Lab 3 report, write Methods paragraph at 09:30"*), assigns tomorrow's slot, and visually **seals/parks** the task card. | **Never Dump Raw Overdue DDLs at Midnight:** Midnight raw checklists heighten affective rumination. Only surface a calming **1-screen Shutdown & Park** view showing tomorrow's guaranteed recovery/work block. |
| **3. Bedtime Phone Scrolling** | Smartphone dependency impairs sleep via BP + FoMO (`Huang et al., 2023`, Shanghai `N=881`; `Zhang & Wu, 2020`). Prefrontal dopamine deficit makes willpower fail at 2 AM (`02` §2.1). *PNAS* `Grüning et al. (2023)` showed **pause + explicit exit button** cut app opens by **57%**. `Olson et al. (2022)` & `Chen et al. (2026)` proved user-chosen autonomy-preserving nudges work in 14 days (`|d|=0.55`). | **"Pick Your 2 Friction Helpers"** onboarding (grayscale, charger across room, DND batching) + **iOS Shortcuts 10-Sec Mindful Pause Gate** on Bilibili/XHS/Douyin with prominent **"Put Down & Park Until Morning"** exit + breakpoint bookmark & narrative audio fade-out. | **Autonomy Over Hostile Lockouts:** No Opal-style hard lockouts that cause rage-uninstalls, and no One Sec silent habituation. Keep night surfaces **dark, calm, zero-feed, zero-ad** (avoiding 小睡眠/蜗牛睡眠 bloat). |
| **Cross-Cutting Closed Loop** | `Jeoung et al. (2023)` BED-PRO (`-46.29` min BP, $d=1.22$); `Valshtein et al. (2019)` & `Mairs & Mullan (2015)` MCII **If-Then plans**; `Nahum-Shani et al. (2018)` **JITAI** (max 1–2 cues/night). | **1-Tap Root-Cause Tagger** (*Me-Time / DDL / Phone*) + **If-Then Obstacle Builder** + **State-Adaptive Evening Cue (<= 2/night)** + **10-Sec Morning Body Calibration & Energy Pacing** (instead of judgmental sleep scores). | **Ally, Not Warden:** Morning view avoids AutoSleep/蜗牛睡眠 orthosomnia anxiety; translates short sleep into compassionate daytime pacing (e.g., *"5.5h logged — protect a 20m midday nap & schedule heavy coding before noon"*). |

### 2.2 Target Market Segments & 6-Part JTBD Value Proposition Spine (`create-prd` + `02` §4–5)

- **Primary Segments (from `02` §5):**
  1. **Depleted Night-Owl ("被白天掏空"):** Full daytime schedule/internship → seeks autonomous decompression before surrendering to tomorrow's alarm.
  2. **Paralyzed DDL Perfectionist ("被 DDL 悬顶"):** SJTU STEM/lab/paper crunch → cannot mentally close work due to Zeigarnik fear of forgetting or failing tomorrow.
  3. **Overstimulated Scroller ("停不下指尖"):** Physically exhausted but neurologically under-stimulated or anxious in silence → stuck in passive short-video/social loops.
  4. **Dorm Rhythm Drifter ("宿舍节律摇摆者"):** Influenced by roommate lighting/gaming schedules and alternating 8 AM vs. no-8 AM mornings → needs a personal, non-wearable-dependent anchor.
- **6-Part Value Proposition (Spine for Week 1 PRD):**
  - **Who:** SJTU undergraduate and graduate students losing sleep to evening autonomy hunger, Canvas DDLs, or bedtime phone loops.
  - **Why:** Safely end the day without guilt, quiet unfinished-task anxiety, and transition off screens before midnight/target window.
  - **What before:** Punitive streak trackers (SleepTown) break on the first DDL night; white-noise apps (小睡眠/潮汐) only work *after* putting the phone down; blockers (Opal/One Sec) get uninstalled or tapped through; watch apps (AutoSleep) exclude non-Apple Watch owners and spark morning score anxiety.
  - **How:** Connects SJTU Canvas `.ics` DDLs and optional iOS Apple Health data to run a **3-minute Safe Harbor shutdown (concrete next-step parking + guilt-free 15-min Me-Time + If-Then phone friction)** and a **10-second morning energy calibration**.
  - **What after:** Students close laptops earlier, cut bedtime delay and sleep onset latency within 7–14 days, and wake up with realistic next-day pacing rather than shame.
  - **Alternatives:** SleepTown, 小睡眠, 潮汐, Finch, Opal, One Sec — chosen over them because it understands **real SJTU Canvas DDLs**, requires **no smartwatch**, and **never punishes late nights**.

---

## 3. Prioritized Feature Scope (P0 / P1 / P2) & Technical Integration Plan

Following `prioritize-features` (Impact × Effort × Risk × 4-Week Strategic Alignment) and `03-tech-feasibility-canvas-wearables.md` (#7, #10):

### 3.1 Feature Prioritization Matrix

| Tier | Feature | Root Cause / Goal | Impact / Effort / Risk | Concrete Implementation (`03`) |
|---|---|---|---|---|
| **P0** *(Must Ship by Day 18)* | **1. Guided Onboarding & "Pick 2" Plan Setup (< 90s)** | All 3 + Goal (a)(b) | High Impact / Low Effort / Low Risk | Detect WeChat WebView → guide to Safari/Chrome + 15s iOS "Add to Home Screen"; capture typical 8 AM schedule, chronotype, and let user pick 2 friction nudges (`Olson et al., 2022`). |
| **P0** *(Must Ship by Day 18)* | **2. SJTU Canvas `.ics` DDL Import + 1-Tap "Mark Done / Park"** | DDL Crunch + Goal (c) | Very High Impact / 1–1.5d Effort / Low Risk | Paste `oc.sjtu.edu.cn` (or JI Canvas) Calendar `.ics` URL; backend polls every 30–60m (`ETag`); manual quick-add for undated/WeChat tasks; 1-tap closure toggle solves `.ics` lack of submission status. |
| **P0** *(Must Ship by Day 18)* | **3. Evening "Safe Harbor" Shutdown & Me-Time Loop (<= 3 min)** | RBP + DDL + Goal (a)(b) | Very High Impact / Medium Effort / Low Risk | Budgeted 15–30m guilt-free Me-Time timer + 3-min `Scullin et al.` concrete next-step offload + **If-Then** plan selector + Anytime Late-Night Recovery entry + bedtime proxy timestamp. |
| **P0** *(Must Ship by Day 18)* | **4. 10-Sec Morning Check-In + Energy Pacing + Soft Reset** | Goals (a)(b)(d)(e) | High Impact / Low Effort / Low Risk | 4-tap Consensus Sleep Diary + **SQS (0–10)** + optional 1-tap cause tagger + optional manual watch duration entry; zero broken-streak penalties (`Finch` rule). |
| **P0/P1** *(Ship Week 2–3 for iOS)* | **5. iOS Shortcuts → Apple Health Webhook + 10s Mindful Pause** | Phone + Goal (d) | High Impact / Low-Med Effort / Low Risk | Pre-built iCloud Shortcuts: (1) Morning `Find Health Samples` (`Sleep Analysis` + `SDNN HRV`) → `POST` JSON webhook; (2) Nighttime 10s *PNAS* Mindful Pause gate with **"Put Down & Park"** button. Backend handles Tier A (Apple Watch full stages/HRV) & Tier B (Huawei/Xiaomi/Garmin→Apple Health duration-only). |
| **P1** *(Week 3 Stretch / High-Value)* | **6. Optional SJTU Canvas PAT Mode + `.ics` Wind-Down Alert Bridge** | DDL + Push Reliability | Med-High Impact / 2–3d Effort / Medium Risk | Read-only `GET` `/api/v1/planner/items` & `/users/self/todo` (encrypted/local-first opt-in with 30–60d expiry + 1-click revoke) for auto-clearing submitted DDLs; subscribable `.ics` wind-down calendar feed for native OS alarms. |
| **P1** *(Week 3 Stretch)* | **7. Breakpoint Bookmark & Low-Arousal Audio Fade-Out** | Phone + RBP | Medium Impact / Low Effort / Low Risk | Save exact video/article breakpoint for tomorrow's lunch break (`02` §1.3) + smooth 15-min timer into quiet ambient soundscape. |
| **P2 / Non-Goals** *(Defer to Phase 2)* | **Explicit Cuts for 4-Week Timeline** | Scope Guardrail | — | **NO** WeChat Mini Program (7–20d ICP block); **NO** React Native/Expo TestFlight build; **NO** Android Health Connect / Huawei HMS / Xiaomi / Garmin direct cloud APIs; **NO** Terra/Vital/ROOK ($300–$499/mo); **NO** Canvas OAuth2 Developer Key or jAccount OAuth; **NO** social leaderboards, ads, or paywalls. |

### 3.2 Three-Layer PWA Push & Wearable Fallback Guarantee (`03` §2.4, §3.2)
Because iOS Web Push requires Safari "Add to Home Screen" and fails inside WeChat's in-app browser:
1. **Layer 1 (PWA Web Push):** WeChat UA interstitial ("Tap `···` → Open in Safari") + 15s Safari A2HS visual guide → VAPID Web Push (max 1–2 JITAI cues/night).
2. **Layer 2 (Zero-Push OS Triggers):** iOS Bedtime Wind-Down Shortcut (Focus/Time trigger) + subscribable `.ics` Wind-Down Calendar Alert (fires native iOS/Android alarms offline).
3. **Layer 3 (Wearable Fallback):** Morning check-in pre-fills automatically if iOS Shortcut webhook arrived; otherwise takes **< 15 seconds** manually for all Android/non-watch users, guaranteeing **100% pilot data completeness**.

---

## 4. Skill & Tooling Execution Map (Weeks 1–4)

| Week & Phase | Core Activities & Outputs | Local Skills (`migrated-settings` / `.agents`) | Configured MCP & Tools | Optional Marketplace Plugins |
|---|---|---|---|---|
| **Week 1:** Discovery, Clarification & PRD Lock | Synthesize `01`–`03`; resolve Q1–Q6; optional 48h SJTU micro-survey; lock lean PRD & P0 backlog; red-team & pre-mortem | • `nature-academic-search` *(done in `01`)*<br>• `agent-reach` & `dbs-jtbd` *(done in `02`)*<br>• `survey-design` *(Week 1 micro-survey)*<br>• `user-personas` & `value-proposition`<br>• `create-prd` & `prioritize-features`<br>• `source-command-red-team-prd` & `pre-mortem` | • `openalex`, `scholar-search`, `exa`, `serpapi`, `github`, `search_web` | *(None needed)* |
| **Week 2:** UX Prototype & Core Architecture | Dark/warm calm UI prototype; non-punitive copy; 3–5 SJTU hallway tests; Postgres/Supabase + Next.js PWA + Canvas `.ics` & iOS Shortcut spike | • `frontend-design`<br>• `game-ui-ux` *(low-friction HUD, no guilt cues)*<br>• `privacy-policy` *(student health/Canvas consent notice)* | • `github` MCP<br>• `vercel-plugin_vercel` MCP | • **Supabase** (`antigravity-plugins-partners/plugin/supabase`) *if using Supabase Postgres/Auth*<br>• **Figma** (`antigravity-plugins-partners/plugin/figma`) *if doing visual wireframe iteration* |
| **Week 3:** Closed-Loop MVP & Pilot Launch (Day 18) | Build Safe Harbor ritual, Me-Time timer, 10s check-in, Canvas `.ics` + optional PAT, Shortcut webhook + interval merger; QA & recruit `N=15–30` | • `code-review`<br>• `test-scenarios` *(midnight boundary, `.ics` edge cases, null REM/HRV Tier B payloads)*<br>• `release-notes` | • `github` MCP<br>• `vercel-plugin_vercel` MCP | • **Google Health Developer** (`antigravity-plugins-official/plugin/google-health-developer`) *Phase 2 only* |
| **Week 4:** Pilot Execution, Efficacy Analysis & Beta Gate | Run 7–10d intervention; post-pilot scales + CES/CSAT; 5 exit interviews; cohort retention & pre-post sleep delta readout; Campus Beta Go/No-Go | • `survey-design` *(post-pilot battery)*<br>• `interview-script` *(5 exit interviews)*<br>• `ab-test-analysis` & `cohort-analysis`<br>• `north-star-metric` & `outcome-roadmap` | • Local Python analysis scripts (`run_command`) | *(None needed)* |

---

## 5. Locked 4-Week Milestone Plan (Aligned with `03` §3.3 & Pilot Window)

> **Critical Path Rule:** Working software must reach pilot students on **Day 18** (with Baseline logging Days 18–21 and Active Intervention Days 21–28, yielding **3–4 baseline nights + 7+ intervention nights** within the 4-week window—or 10–14 days if extended slightly into campus beta).

- **Week 1 (Days 1–7) — Evidence Synthesis, Clarification & Scope Freeze**
  - **Days 1–2:** Complete `01` (#11), `02` (#8), `03` (#7/#10), and `04` (Stage B).
  - **Days 3–4:** User signs off Q1–Q6; run optional 48h `N >= 30` SJTU micro-survey (`survey-design`); test real `oc.sjtu.edu.cn` `.ics` feed parsing + iOS Shortcut JSON payload on 2 student devices.
  - **Days 5–6:** Lock lean PRD (`create-prd`), P0/P1/P2 scope (`prioritize-features`), and consent text (`privacy-policy`).
  - **Day 7 (Gate 1 — Scope Freeze):** Run `source-command-red-team-prd` + `pre-mortem` to cut any risk to Day 18 pilot launch.
- **Week 2 (Days 8–14) — Calm UX Prototype & Core Infrastructure**
  - **Days 8–10:** Build Next.js + Tailwind mobile-first PWA UI (`frontend-design`, `game-ui-ux`): WeChat-to-Safari gate, A2HS guide, Canvas `.ics` wizard, 3-min Safe Harbor shutdown, and 10s morning check-in. Conduct 3–5 SJTU student usability tests.
  - **Days 11–13:** Implement Postgres/Supabase schema (`users`, `canvas_sources`, `deadlines`, `sleep_sessions`, `checkins`, `winddown_events`), `.ics` 30-min `ETag` poller, Apple Health interval merger (Tier A/B), and iOS Mindful Pause Shortcut template.
  - **Day 14 (Gate 2 — Staging Sign-Off):** End-to-end Canvas `.ics` import + iOS Shortcut webhook + manual fallback verified on iOS & Android test phones.
- **Week 3 (Days 15–21) — Closed-Loop MVP Completion & Pilot Baseline Start**
  - **Days 15–17:** Complete Me-Time timer, If-Then builder, 1-tap cause tagger, compassionate morning energy pacing, and P1 stretch (optional PAT mode + `.ics` bedtime alert feed) if ahead of schedule. Run `code-review` & `test-scenarios` (midnight/DST/empty-state edge cases).
  - **Day 18 (Gate 3 — Pilot Launch Readiness):** Recruit & onboard `N = 15–30` SJTU students via QR code into **Baseline Mode** (Day 0 Pre-Survey + 10s morning check-in / Shortcut auto-sync, *without* active nudges yet).
  - **Days 19–21:** Collect 3–4 nights of clean baseline data while fixing any onboarding friction; flip cohort into **Active Intervention Mode** on evening of Day 21.
- **Week 4 (Days 22–28) — Active Intervention, Preliminary Efficacy Readout & Beta Gate**
  - **Days 22–27:** Cohort runs 7 nights of active intervention; monitor D1/D3/D7 completion & night-time drop-off (`cohort-analysis`), shipping hotfixes directly to PWA without store delays.
  - **Day 27:** Administer Post-Pilot Validated Battery + Psychological Safety / CES / CSAT survey; conduct 5 brief exit interviews (`interview-script`).
  - **Day 28 (Gate 4 — Campus Beta Go/No-Go):** Deliver statistical pre-post readout (`ab-test-analysis`) and `outcome-roadmap` for SJTU public beta (e.g., deciding whether Phase 2 requires Expo native wrapper or jAccount timetable sync).

---

## 6. Grounded 4-Week Pilot Validation Protocol & Week-1 Micro-Survey Spec

### 6.1 Pilot Study Design (`01` §5)
- **Design:** Single-arm within-subject **Pre-Post Pilot** (**Days 18–21 Baseline Observation [3–4 nights] → Days 21–28 Active Intervention [7 nights]**), yielding paired baseline vs. intervention nights plus Day 18 vs. Day 28 psychometric pre/post deltas.
- **Cohort Target:** `N = 15–30` SJTU students (aiming for `>= 15` completers with `>= 3` baseline nights and `>= 5` intervention nights), stratified by primary trigger (RBP / DDL / Phone) and device tier (iOS + Watch / iOS no Watch / Android).
- **Zero-Attrition Guardrail:** Daily capture requires **< 20 seconds/day**; missing a night never resets a streak or locks features.

### 6.2 Validated Outcome Battery (`01` §5.2 — Avoiding 1-Month PSQI Insensitivity)

> **Critical Methodological Rule (`01` §5.2):** Standard 19-item PSQI uses a 1-month retrospective window and is insensitive to a 7–14 day intervention. Use the validated ultra-brief battery below instead.

| Layer | Instrument / Metric (Verified in `01`) | Burden & Timing | What It Proves (Success Signal) |
|---|---|---|---|
| **Pre/Post Scale #1 (RBP / Delay)** | **Chinese Bedtime Procrastination Scale (BPS, 9 items)** (`Fang et al., 2022`; `Zhang et al., 2025`) | ~1 min (Day 18 & Day 28) | Reduction in bedtime procrastination score (directional improvement benchmarked against `Chen et al., 2026` `\|d\|=0.55`). |
| **Pre/Post Scale #2 (Bedtime Phone)** | **While-in-Bed Smartphone-Use-Induced Sleep Procrastination Scale (WSPS, 6 items)** (`Tu et al., 2023`, Chinese undergrads `N=910`) | ~45 sec (Day 18 & Day 28) | Reduction in in-bed phone procrastination specifically (Problem #3). |
| **Pre/Post Scale #3 (Insomnia Distress)** | **Insomnia Severity Index — 3-Item (ISI-3)** (`Thakral et al., 2021`, items 4, 6, 7) | ~30 sec (Day 18 & Day 28) | Reduced sleep dissatisfaction, worry/distress, and daytime interference. |
| **Daily Morning Diary (< 15s)** | **Abbreviated Consensus Sleep Diary** (`Carney et al., 2012`) + **Single-Item Sleep Quality Scale (SQS 0–10)** (`Snyder et al., 2018`, $r=-0.92$ vs. PSQI) | 4–5 taps/day (~10–15s; auto-filled if Apple Health Shortcut synced) | **Primary behavioral delta:** Shorter **Bedtime Delay Gap** (`actual lights-out − intended bedtime`, target `-20 to -30 min`), shorter **SOL (min)**, and higher **SQS (0–10)** & morning energy (`1–5`). |
| **Computed Regularity (0 Burden)** | **Bedtime Regularity / Sleep Regularity Index (SRI)** (`Phillips et al., 2017`) | Auto-computed from timestamps / wearable | Lower night-to-night bedtime SD and higher Baseline-vs-Intervention SRI stability. |
| **Daily Evening Mechanism Check (Optional)** | **1-Tap Root-Cause Tag + Offload Completion** (`Jeoung et al., 2023`; `Scullin et al., 2018`) | 1–2 taps (~10s) | Links Canvas DDL density to delay; verifies Safe Harbor offloading reduces pre-sleep worry. |
| **Retention & Psychological Safety** | **D3 / D7 Active Retention + CES + Non-Punitive Check** (`survey-design` + `02`) | Telemetry + 3 exit items (Day 28) | `D7 retention >= 50%`; CES <= Moderate effort; `>= 80%` report app felt *supportive rather than guilt-inducing*. |

### 6.3 Campus Public Beta Go / No-Go Criteria (Day 28 Gate)
- **GO to Campus Beta:** `>= 15` active completers; `D7 retention >= 50%`; positive mean improvement in Bedtime Delay Gap (`>= 15 min` reduction) or SQS/BPS/WSPS; `< 10%` reporting app-induced guilt/stress; Canvas `.ics` sync reliability `>= 95%`.
- **ITERATE (1–2 week polish before Beta):** Good retention/safety (`>= 50%` D7) but weak behavioral delta (e.g., push/reminder delivery failure on Android/iOS or low Safe Harbor completion) → refine triggers/onboarding before wider campus promotion.
- **PIVOT:** High abandonment (`< 30%` D7) or negative psychological safety feedback → pause rollout and run qualitative interviews before scaling.

### 6.4 Ready-to-Run Week-1 SJTU Micro-Survey Spec (If Q5 Has No Existing Dataset)
Designed per `survey-design` (every question maps to a Week-1 decision, asks factual past-7-day behavior, includes distinct opt-outs, takes `< 2 minutes`):
- **Decision Informed:** Lock Q1 (platform/push), Q2 (primary wedge), and Q3 (wearable priority) for SJTU students.
- **Target Sample & Channel:** `N >= 30` SJTU students across Shuiyuan/dorm/course groups (disclosing convenience-sample bias & non-response).
- **Core Questions (6 items):**
  1. *Primary Phone OS & Browser Habit:* iOS vs. Android brand (Xiaomi/Huawei/OPPO/vivo/other) → informs PWA A2HS & Shortcuts reach.
  2. *Wearable Ownership & Night Wear (last 7 nights):* Device owned + how many nights worn to sleep (`0 / 1–2 / 3–4 / 5–7`) → informs Tier A/B vs. Zero-Wearable baseline weight.
  3. *SJTU Canvas (`oc.sjtu.edu.cn`) DDL Reliance:* How often did you check Canvas for assignment deadlines in the last 7 days (`0 / 1–2 / 3–5 / 6+`)?
  4. *Factual Late-Night Frequency (last 7 nights):* On how many nights did you go to sleep later than you intended (`0 / 1–2 / 3–4 / 5–7`)?
  5. *Dominant Cause Breakdown (multi-select max 2 + primary):* (a) Needed personal/me-time after busy day; (b) Stuck finishing/worrying about DDL; (c) Couldn't stop scrolling phone in bed; (d) Roommate/dorm schedule; (e) Other / Prefer not to answer.
  6. *Past Sleep App Abandonment Reason (for prior users):* Strict punishment/streak loss, too tedious to log, ignored real DDLs, paywall/ads, or didn't stop phone scrolling.
- **Pilot Check:** Test on 3 SJTU students first to verify `< 90s` completion and zero ambiguous terms before full send.
