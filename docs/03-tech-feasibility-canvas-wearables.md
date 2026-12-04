# Technical Feasibility & 4-Week MVP Architecture: SJTU Canvas DDL & Wearable Sleep Integration

**Author:** `tech-architect`  
**Target Context:** 4-week student sleep support product & campus beta at Shanghai Jiao Tong University (SJTU)  
**Core Technical Questions:**  
1. How can we reliably import SJTU Canvas (`oc.sjtu.edu.cn`) deadlines (DDLs) within a 4-week timeline without institutional IT blockers?  
2. Which wearable sleep/HRV/HR integration paths actually work for SJTU students (Apple Watch, Xiaomi, Huawei, Garmin) without getting stuck in enterprise/App Store review gates?  
3. Which 4-week MVP stack minimizes distribution friction while preserving behavioral intervention reliability and scientific pilot data quality?

---

## Executive Summary & Recommended Decisions

| Area | P0 (Week 1–3 MVP) | P1 (Week 3–4 Optional Power-User) | Phase 2 (Post-Beta / Public Launch) |
| :--- | :--- | :--- | :--- |
| **SJTU Canvas DDL Import** | **Path A: Canvas Calendar `.ics` Feed URL** (1-click paste, zero OAuth approval, read-only) + manual quick-add fallback | **Path B: Canvas Personal Access Token (PAT)** for `submitted` status & Planner/Todo sync (client-encrypted or local-first) | **Path C: Official Canvas OAuth2 Developer Key** (via SJTU IT) + **jAccount OAuth** (`api.sjtu.edu.cn` identity & `lessons` timetable) |
| **Wearable & Sleep Data** | **Zero-Wearable Baseline** (10s morning check-in + bedtime wind-down proxy) + **iOS Shortcuts → HTTPS Webhook** (reads Apple Health sleep & HRV with $0 / zero App Store review) | Server-side interval normalization for Apple Health `Sleep Analysis` blocks (including basic duration synced from Huawei/Xiaomi/Garmin iOS apps) | Native **Expo / Swift HealthKit** (`expo-healthkit`) + **Android Health Connect** (`react-native-health-connect`) |
| **Client & Beta Stack** | **Mobile-First PWA (Next.js / React)** + REST/Postgres backend + Safari "Add to Home Screen" Web Push + iOS Shortcut / Calendar reminder backup | Optional WeChat Service Account / Email nudge fallback for students who skip PWA Home Screen install | Native **React Native (Expo)** wrapper sharing backend & React domain logic (TestFlight + Play/OEM stores) |

---

## 1. SJTU Canvas (`oc.sjtu.edu.cn`) DDL Integration Feasibility

### 1.1 Verification Against Open-Source SJTU Canvas Ecosystem
Public SJTU open-source repositories confirm how `oc.sjtu.edu.cn` behaves in practice:
- **Student-generated PATs are enabled on `oc.sjtu.edu.cn`:** Active projects including [SJTU-Canvas-Helper](https://github.com/Okabe-Rintarou-0/SJTU-Canvas-Helper) (Tauri desktop app, 237 stars), [sjtu-canvas-assistant](https://github.com/Aspirin0000/sjtu-canvas-assistant) (Python CLI + MCP server), [sjtu-canvas](https://github.com/xhh678876/sjtu-canvas) (OpenClaw skill with DDL/calendar sync), [Joint-Teapot](https://github.com/BoYanZh/Joint-Teapot) (JI TA automation), and [kanbasu](https://github.com/untitled-group/kanbasu) (Flutter mobile client) all connect to `https://oc.sjtu.edu.cn/api/v1/...` using student-created Personal Access Tokens (`Account → Settings → Approved Integrations → + New Access Token`).
- **Two Canvas instances exist at SJTU:** `SJTU-Canvas-Helper` explicitly notes support for both main-campus Canvas (`oc.sjtu.edu.cn`) and Joint Institute (密院) Canvas; any URL/token validator should allow configuring `base_url` or detecting the instance domain.
- **Standard Canvas ICS feeds work without login simulation:** SJTU Canvas runs standard Instructure Canvas LMS calendar feed endpoints (`https://oc.sjtu.edu.cn/feeds/calendars/user_<id>.ics`), avoiding fragile jAccount/CAPTCHA scraping.

---

### 1.2 Integration Path Comparison

| Dimension | Path A: Canvas Calendar ICS Feed (Recommended P0) | Path B: Canvas PAT + REST API (Optional P1) | Path C1: Canvas OAuth2 Developer Key | Path C2: SJTU jAccount OAuth (`api.sjtu.edu.cn`) | Path C3: Desktop Browser Extension |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Institutional Approval** | **None** | **None** (student self-generates PAT) | **High hurdle** (requires Canvas Root Admin Developer Key from SJTU IT) | **Medium** (applied via `my.sjtu.edu.cn`, **does NOT access Canvas DDLs!**) | **None** (store review if published) |
| **Engineering Time** | **0.5–1.5 days** | **2–3 days** | 1–2 weeks + multi-week approval wait | 2–4 days (only useful for login/timetable) | 1–2 weeks + store review |
| **User Onboarding Friction** | Low–Medium (copy `.ics` URL from Canvas Calendar once) | Medium (navigate to Settings → generate & copy PAT once) | Very Low (1-click OAuth redirect) | Low (1-click jAccount login) | High for mobile sleep app (desktop-only) |
| **Submission Status Known?** | **No** (shows due dates even if already submitted) | **Yes** (`submission.workflow_state` / `planner_override`) | **Yes** | **No** (no Canvas assignment access) | **Yes** (when desktop browser is open) |
| **Blast Radius if Leaked** | **Low** (read-only calendar titles & times) | **High** (full read/write Canvas account token) | **Scoped** (API scopes + 1h token + refresh token) | **Low/Scoped** (`basic`, `lessons`, etc.) | **Medium–High** (session cookie access) |
| **4-Week Verdict** | **Ship in Week 2 (P0)** | **Optional P1 "Auto-check submitted DDLs"** | **Defer to Phase 2** | **Optional Phase 2 for login/timetable only** | **Defer / Skip** |

---

### 1.3 Path A Deep Dive: Canvas Calendar ICS Feed URL

#### Concrete User & System Flow
1. **User Onboarding (guided 3-step visual card):** Student opens `oc.sjtu.edu.cn` → **Calendar (日历)** → bottom-right **Calendar Feed (日历订阅)** → copies the `.ics` feed URL (or downloads `.ics` file for one-off import).
2. **Backend/Client Ingestion:** Server (or edge cron) fetches the `.ics` URL via HTTPS `GET`, parses RFC 5545 `VEVENT` blocks (using `ical.js` or Python `icalendar`), extracts `UID`, `SUMMARY` (assignment title + course code), `DTSTART`/`DTEND` (deadline timestamp), `DESCRIPTION`, and `URL` (direct link back to the Canvas assignment).
3. **Sync Cadence:** Unlike Google Calendar or Outlook (which Instructure documents as taking **up to 24 hours** to poll Canvas feeds), *our own backend* controls polling — e.g., polling every 30–60 minutes with `ETag` / `If-Modified-Since` plus a manual "Refresh DDLs now" button.

#### Verified Canvas ICS Limitations & Mitigations
Per [Instructure Community Calendar Feed guidelines](https://community.canvaslms.com/t5/Canvas-Question-Forum/google-calendar-support/m-p/578758) and Canvas LMS feed specs:
- **1,000-item cap & rolling window:** Canvas feeds export up to **1,000 items** within a rolling window (~**30 days past** to **366 days future**). Sufficient for 1 semester of active DDLs, though students in many archived courses should be reminded to keep active courses starred.
- **Omitted items:** Personal Canvas "To Do" notes and **undated assignments** do not appear in `.ics` feeds. *Mitigation:* Pair ICS import with a 1-tap manual DDL quick-add for undated tasks, exams, or WeChat-announced lab deadlines.
- **No submission status:** Submitting an assignment in Canvas does **not** remove its `VEVENT` from the `.ics` feed. *Mitigation:* Provide a 1-tap **"Mark Done / Wrap Up"** toggle in our UI (which aligns directly with the psychological "closure / end-of-day wrap-up" intervention!) and optionally let power users connect Path B.

---

### 1.4 Path B Deep Dive: Canvas Personal Access Token (PAT) + REST API

#### Verified Endpoints ([Instructure Developer Docs](https://developerdocs.instructure.com/services/canvas/resources/users))
Using `Authorization: Bearer <CANVAS_PAT>` against `https://oc.sjtu.edu.cn`:
1. **Planner Items (best unified student view):**  
   `GET /api/v1/planner/items?start_date=<ISO>&end_date=<ISO>&per_page=100` ([Planner API](https://developerdocs.instructure.com/services/canvas/openapi-reference/openapi_planner))  
   Returns assignments, quizzes, discussions, and planner notes along with `submissions.submitted` / `planner_override.marked_complete` so the app knows what is already completed.
2. **Active To-Do Items:**  
   `GET /api/v1/users/self/todo?include[]=ungraded_quizzes` ([Users API](https://developerdocs.instructure.com/services/canvas/resources/users))  
   Returns pending unsubmitted work directly.
3. **Course-by-Course Assignments (for full semester lookahead & weights):**  
   `GET /api/v1/courses?enrollment_state=active&per_page=50` followed by `GET /api/v1/courses/:course_id/assignments?include[]=submission&bucket=upcoming` (note: paginate via HTTP `Link` header).
4. **Calendar Events (non-assignment course events):**  
   `GET /api/v1/calendar_events?type=event&start_date=...&end_date=...` ([Calendar Events API](https://developerdocs.instructure.com/services/canvas/resources/calendar_events)).

#### Critical Security & Trust Caveats
- **Over-privileged token:** Manually generated Canvas PATs carry the student's **full Canvas permissions** (reading grades/messages and potentially submitting/modifying data if compromised), unlike scoped OAuth2 tokens.
- **Mitigation if offered in Beta:**
  1. Keep Path A (`.ics`) as the **default** so zero-trust users never hand over an API token.
  2. For Path B opt-in, enforce **read-only `GET` requests only** in our client/proxy, ask students to set a **30–60 day expiration date** when creating the token, encrypt stored tokens at rest with per-record envelope encryption (or keep PAT strictly in device local storage / IndexedDB if client-fetched via a thin CORS proxy that never persists the token), and provide a 1-click **"Revoke & Delete Token"** button.
  3. **Never** ask for or store a student's jAccount username/password.

---

### 1.5 Path C Deep Dive: Why OAuth2 & Browser Extensions Are Phase 2
1. **Official Canvas OAuth2 ([Instructure OAuth2 Docs](https://developerdocs.instructure.com/services/canvas/oauth2/file.oauth)):** Requires `client_id` and `client_secret` from an institutional **Developer Key** created by SJTU Canvas root admins (tokens expire every 1 hour and rotate via `refresh_token`). Getting an official Developer Key approved for a 4-week student beta is a multi-week institutional review risk we cannot put on the critical path.
2. **SJTU jAccount OAuth (`jaccount.sjtu.edu.cn` / `api.sjtu.edu.cn`) — Common Misconception:** SJTU's open platform allows students to apply for `appId`/`appSecret` via `my.sjtu.edu.cn` (with scopes like `basic`, `essential`, `profile`, `lessons`). **However**, jAccount OAuth tokens only authorize calls to `api.sjtu.edu.cn` (user profile, course timetable `lessons`), **not** `oc.sjtu.edu.cn` Canvas assignment/DDL endpoints. It is valuable in Phase 2 for 1-click SJTU student verification and importing class schedules (to warn against 8:00 AM morning classes), not for Canvas DDLs.
3. **Browser Extension:** Works well for desktop-first tools, but sleep wind-down happens in bed on mobile phones. Maintaining a Chrome extension + mobile app doubles surface area for zero bedtime benefit in Week 1–4.

---

## 2. Wearable Device & Sleep Data Integration Feasibility

### 2.1 Campus Hardware Reality & Platform Matrix

| Integration Path | Devices Covered | Dev Account & Approval Lead Time | Sleep / HRV / HR Metrics Available | OS & Architecture Constraints | 4-Week Beta Fit |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. iOS Shortcuts → HTTPS Webhook** | **Apple Watch** (full); **Xiaomi / Huawei / Garmin on iOS** (basic duration if synced to Apple Health) | **$0, zero App Store review** (runs inside Apple's built-in Shortcuts app) | `Sleep Analysis` intervals (`Core`, `Deep`, `REM`, `Awake`, `In Bed`, `Asleep`), `Heart Rate`, `HRV (SDNN)` | **iOS only**; requires 1-time Shortcut import + Personal Automation setup; Health DB locked while screen locked (trigger on Wake Up/unlock) | **Excellent (P0/P1 for iOS wearable users)** |
| **2. Apple HealthKit (Native SDK)** | Same as above (Apple Watch full; 3rd-party iOS partial) | **$99/yr** Apple Developer + **TestFlight External Review (24–48h+)** | [`HKCategoryValueSleepAnalysis`](https://developer.apple.com/documentation/healthkit/hkcategoryvaluesleepanalysis) (`allAsleepValues`), [`heartRateVariabilitySDNN`](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier/heartratevariabilitysdnn) | **iOS native binary only** (Swift, Capacitor, or [`appeeky/expo-healthkit`](https://github.com/appeeky/expo-healthkit)); no cloud API | **Phase 2** (too much native build/review overhead for 4-week MVP) |
| **3. Android Health Connect** | Pixel/WearOS, Samsung, Zepp/Mi Fitness (global/bridge) | **$25** Play Console + **mandatory Health Apps Declaration** (strict review, frequent rejections on HRV/Sleep; **3–14+ days**) | [`SleepSessionRecord`](https://developer.android.com/reference/androidx/health/connect/client/records/SleepSessionRecord) (`LIGHT/DEEP/REM`), [`HeartRateVariabilityRmssdRecord`](https://developer.android.com/reference/androidx/health/connect/client/records/HeartRateVariabilityRmssdRecord) | **Domestic Chinese Android ROMs** (Xiaomi HyperOS, Huawei HarmonyOS) often lack GMS/Health Connect or block sleep/HRV sync from Mi Fitness/Huawei Health | **Not viable for 4-week MVP** |
| **4. Huawei Health Kit (HMS)** | Huawei Band / Watch | Enterprise/verified dev registration + **~10 workdays manual review** + 100-user test cap initially | [Sleep Records](https://developer.huawei.com/consumer/en/doc/HMSCore-Guides/sleep-record-scene-0000001055511884) (`DT_HEALTH_RECORD_SLEEP`), TruSleep stages, HR | Requires corporate/verified entity justification & strict privacy review | **No (Enterprise gate)** |
| **5. Xiaomi / Zepp** | Mi Band, Redmi Watch, Amazfit | **No open self-serve cloud sleep REST API** for 3rd-party web apps (Zepp OS API is for watch mini-apps) | Watch-side `hmSensor` / app-local only; exports via Apple Health (partial) or Health Connect (region-limited) | Closed domestic cloud; third-party bridges (e.g., Health Sync) are unreliable for HRV/stages | **No direct API; use Apple Health bridge or fallback** |
| **6. Garmin Health API** | Garmin watches | [Garmin Developer Program](https://developer.garmin.com/gc-developer-program/overview): *Starter* (push-only, limited users, no backfill) or *Enterprise* (commercial review; [Health API](https://developer.garmin.com/gc-developer-program/enterprise/health-api/)) | Sleep stages/score, stress, Body Battery, HR; beat-to-beat intervals (Enterprise-only) | Approval gate + low campus share vs Apple/Xiaomi/Huawei | **Phase 2 / Optional** |
| **7. Fitbit / Oura API v2** | Fitbit, Oura Ring | Self-serve OAuth2 ([Fitbit Web API](https://dev.fitbit.com/build/reference/web-api/explore/), Oura API v2) | Sleep stages, RMSSD HRV, resting HR (Oura requires paid user membership) | Very low adoption among SJTU undergrads; Fitbit migrating toward Google Health | **Low priority** |
| **8. Aggregators (Terra / Vital / ROOK)** | Multi-vendor wrapper | **$300–$499/mo** (e.g., Vital Launch $300/mo; Terra $399–$499/mo; ROOK Core ~$399/mo) | Unified sleep/HRV webhooks | **Still require native iOS/Android SDKs** for Apple HealthKit / Health Connect; poor domestic Xiaomi/Huawei cloud coverage | **Do NOT use in MVP** |
| **9. Zero-Wearable Fallback** | **100% of students** (all phones, even uncharged watches) | **$0, zero approvals** | Subjective sleep timing/quality + objective app bedtime wind-down & morning first-open timestamps | Self-report bias; requires ultra-low burden (<10s) to sustain 14-day adherence | **Mandatory P0 Baseline** |

---

### 2.2 Important Nuance: Cross-Brand Sync into Apple Health
A common misconception is that reading Apple HealthKit gives full Xiaomi/Huawei/Garmin sleep stages and HRV. Verified real-world behavior across companion apps (`Huawei Health`, `Mi Fitness`, `Garmin Connect` on iOS):
- **What actually transfers to Apple Health:** Usually **total sleep duration / basic `asleepUnspecified` or `inBed` blocks** and sometimes resting/periodic heart rate.
- **What is usually withheld inside vendor apps:** Granular **Deep / REM / Light stages** and **overnight HRV** from Huawei TruSleep, Xiaomi Mi Fitness, and Garmin Connect are typically *not* written to Apple Health (whereas **Apple Watch** natively writes `asleepCore`, `asleepDeep`, `asleepREM`, `awake`, and `heartRateVariabilitySDNN`).
- **Design implication:** Our sleep parser must gracefully handle **two tiers of wearable payloads**:
  - **Tier A (Apple Watch):** Full sleep architecture (onset, wake, efficiency, Core/Deep/REM, SDNN HRV).
  - **Tier B (3rd-party watch synced to Apple Health):** Sleep window (`bedtime_start`, `wake_time`, `total_sleep_min`) + resting HR if present, without breaking UI charts when REM/Deep/HRV are `null`.

---

### 2.3 Concrete Flow: iOS Shortcuts → HTTPS Webhook (Zero App Store Review)
For iPhone users (especially Apple Watch owners, or Huawei/Xiaomi/Garmin users who toggle Apple Health sync on iOS), iOS Shortcuts gives us automated HealthKit ingestion inside a **Web/PWA MVP**:

1. **One-Time Setup (< 60 seconds):**
   - Student taps **"Connect Apple Health via Shortcut"** in our web app.
   - App displays their unique `ingest_token` (copied with 1 tap) and opens an iCloud Shortcut link containing a pre-built Shortcut.
   - Student pastes `ingest_token` once during Shortcut import, then creates a **Personal Automation** in Apple Shortcuts: *Trigger = "When Wake Up Alarm is Stopped"* (or *Time of Day = 08:30*), toggle **"Run Immediately"** ON and **"Notify When Run"** OFF.
2. **Shortcut Execution Pipeline:**
   - **Action 1:** `Find Health Samples` → Type: `Sleep Analysis`, Start Date: `is in the last 1 day`, Sort: `Start Date (Oldest First)`.
   - **Action 2 (Optional):** `Find Health Samples` → Type: `Heart Rate Variability` (last 1 day) & `Resting Heart Rate` (last 1 day).
   - **Action 3:** `Dictionary` → Packs raw sample arrays (`startDate`, `endDate`, `value`, `sourceName`) + `timezone` into JSON (doing interval deduplication on the **backend** rather than inside fragile Shortcut loops!).
   - **Action 4:** `Get Contents of URL` → `POST https://<api-domain>/api/v1/wearables/ios-shortcut` with `Authorization: Bearer <ingest_token>`.
3. **Backend Normalization:**
   - Deduplicates overlapping `inBed` vs `asleepCore/Deep/REM` intervals, merges interrupted sleep segments separated by <45 min (to avoid splitting midnight awakenings), separates naps, computes **Sleep Onset, Wake Time, Total Sleep Time (TST), Sleep Efficiency**, and updates the morning check-in card automatically so the student only taps **1-click confirm + subjective mood**!

---

### 2.4 Concrete Flow: Zero-Wearable Fallback (Mandatory P0)
Because a large share of SJTU students either have no wearable, use domestic Android phones (Xiaomi/Huawei/OPPO/vivo where Health Connect is blocked/empty), or forget to wear a watch overnight, the **scientific pilot cannot depend on wearables for primary outcome measurement**:
1. **Nightly Bedtime Proxy (Passive/1-Tap):** Timestamp when the student initiates **"Start Wind-Down / Park Tonight's DDLs"** or completes their last interactive bedtime prompt (captures intended lights-out & late-night phone activity).
2. **10-Second Morning Check-In (Consensus Sleep Diary Core):** 3 fast inputs pre-filled with smart defaults:
   - *Lights out / fell asleep* (drag wheel or tap preset relative to wind-down time)
   - *Woke up* (defaults to current morning check-in time minus 10 min)
   - *Restedness / Sleep Quality* (1–5 emoji/slider) + optional *"Manual watch readout"* quick-entry (`e.g., 6h 40m` copied at a glance from Xiaomi/Huawei app for students who want their watch number logged without API sync).

---

## 3. 4-Week MVP & Campus Beta Tech Stack Comparison

### 3.1 Architecture Options Evaluated

| Criteria | Option 1: React Native (Expo) Native App | Option 2: WeChat Mini Program (微信小程序) | Option 3: Mobile-First PWA + iOS Shortcuts + Canvas ICS/PAT (**Recommended**) |
| :--- | :--- | :--- | :--- |
| **Week 1–3 Dev Speed** | Medium–Slow (native iOS/Android builds, EAS config, HealthKit/Health Connect permissions debugging) | Medium (WXML/WXSS quirks, strict domain/ICP rules, limited web ecosystem) | **Fastest** (single TypeScript full-stack codebase: Next.js + Tailwind + Postgres/Supabase) |
| **Wearable Access** | Direct [`expo-healthkit`](https://github.com/appeeky/expo-healthkit) (iOS) + [`react-native-health-connect`](https://github.com/matinzd/react-native-health-connect) (Android, weak on China OEMs) | **Severely limited:** `wx.getWeRunData` returns **steps only** (no sleep/HRV); no HealthKit/Health Connect | **Pragmatic Hybrid:** Automated Apple Health via **iOS Shortcuts Webhook** + universal 10s check-in & manual watch-readout fallback |
| **Canvas DDL Access** | ICS + PAT (stored in OS Keychain/SecureStore) | ICS + PAT (requires ICP-filed HTTPS proxy domain in `request合法域名`) | **ICS (P0) + encrypted/local PAT (P1)** |
| **Push Notification Reliability** | **Highest** (native APNs + FCM, works directly on lock screen) | **Restricted** (WeChat `订阅消息` requires explicit template opt-in quotas; easily ignored/muted) | **Medium with explicit caveats** (see §3.2: requires Safari "Add to Home Screen" on iOS 16.4+) |
| **SJTU Beta Distribution Friction** | **High:** Needs **$99 Apple Dev**, **TestFlight External Review (24–48h+)**, tester installs TestFlight first; Android Play Health review takes days/weeks | **Blocked for 4-week sprint:** **Mini Program ICP filing (`备案`) takes 7–20 working days** before public/beta search & launch | **Zero gate:** Instant URL / QR code in SJTU dorm/Shuiyuan groups; instant hotfixes multiple times per day |

---

### 3.2 Honest Push Notification Analysis & Mitigation for Option 3 (PWA)
The single biggest technical risk of a Mobile-First PWA for a **bedtime procrastination** product is **iOS Web Push**:
- **The Safari Caveat ([WebKit Web Push Docs](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)):** Web Push on iOS (16.4+) **only works after the user taps Share → "Add to Home Screen"** in Safari and launches the app from the Home Screen icon. It **does not work** inside regular Safari tabs or inside WeChat's built-in WebView browser (where most SJTU students first click a shared link!).
- **Android OEM Caveat:** Chrome Android Web Push works without Home Screen install, though aggressive Chinese OEM battery optimization (HyperOS/HarmonyOS) can delay background Service Worker wakes.
- **Concrete 4-Week Mitigation Stack (3 Redundant Layers):**
  1. **Guided Onboarding Gate:** Detect WeChat WebView (`MicroMessenger` UA) → show clean "Tap `···` → Open in Safari / Browser" overlay; on iOS Safari, show a 15-second animated "Add to Home Screen" prompt before enabling bedtime reminders.
  2. **Zero-Push Native OS Nudges (Highly Reliable!):**
     - **iOS:** Provide an optional **"Bedtime Wind-Down Shortcut"** alongside the morning sleep Shortcut — triggers automatically via iOS Focus/Bedtime schedule or 23:00 time-of-day automation (never relies on Web Push!).
     - **Calendar Alert Bridge:** Include our computed *"Suggested Wrap-Up / Wind-Down Block"* as a subscribable `.ics` calendar feed so Apple/Android native calendars fire local OS alarms 30 min before target bedtime.
  3. **Out-of-Band Fallback:** Optional Email / WeChat Service Account / webhook reminder for morning check-in if a pilot participant misses >1 day.

---

### 3.3 Recommended 4-Week Technical Architecture Blueprint

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Client: Mobile-First PWA (Next.js App Router + React + Tailwind + SW)   │
│  • Wind-Down Closure UI ("Park today's DDLs" + bedtime proxy timestamp) │
│  • 10s Morning Sleep Diary + Optional Manual Watch Sleep Entry          │
│  • Canvas .ics Onboarding Wizard (+ Optional Local/Encrypted PAT Mode)  │
│  • Web Push (VAPID) after iOS "Add to Home Screen" / Android Chrome     │
└───────────────┬─────────────────────────────────────────┬───────────────┘
                │ HTTPS REST / JSON                       │
                ▼                                         │
┌───────────────────────────────────────┐                 │
│ Backend API (Next.js API / FastAPI)   │                 │
│  • ICS Parser & ETag Poller (30m)     │◄────────────────┘
│  • Optional Canvas REST Proxy (GET)   │  Bearer <ingest_token>
│  • Sleep Interval Merger & Normalizer │◄──────────────────────────────┐
│  • Cohort Pilot Telemetry & Exports   │                               │
└───────────────┬───────────────────────┘                               │
                │                                                       │
                ▼                                        ┌──────────────┴──────────────┐
┌───────────────────────────────────────┐                │ iOS Shortcuts Automation    │
│ Database & Auth (Supabase / Postgres) │                │  • Wake-Up / 08:30 trigger  │
│  • Encrypted .ics URLs / PATs         │                │  • Find Health Samples      │
│  • Normalized DDLs, Sleep Logs,       │                │    (Sleep Analysis, HRV)    │
│    Bedtime Proxies, Pilot Metrics     │                │  • POST JSON → Webhook      │
└───────────────────────────────────────┘                └─────────────────────────────┘
```

#### Suggested 4-Week Build Sequence
- **Week 1:** Finalize schema (users, `canvas_sources`, `deadlines`, `sleep_sessions`, `checkins`, `winddown_events`), deploy Supabase/Postgres + Next.js PWA skeleton, test `.ics` parser against real `oc.sjtu.edu.cn` feeds.
- **Week 2:** Ship Canvas `.ics` ingestion + 1-tap "Park / Mark Done" closure UI + 10s morning check-in + Safari A2HS Web Push flow; build & test the iCloud iOS Shortcut template on Apple Watch + Xiaomi/Huawei→Apple Health test devices.
- **Week 3:** Add optional Canvas PAT mode (syncing `submitted` status from `/api/v1/planner/items` & `/api/v1/users/self/todo`), add `.ics` bedtime-reminder feed / iOS bedtime Shortcut, instrument pilot analytics (pre/post sleep onset, adherence, DDL anxiety ratings).
- **Week 4:** Run 7–14 day SJTU campus beta via direct QR/URL onboarding; ship rapid daily UX fixes without App Store bottlenecks; evaluate Phase 2 Expo native wrapper decision based on pilot retention and wearable usage rate.

---

## 4. Verified References & Repositories
- **SJTU Open-Source Canvas Implementations:**
  - `Okabe-Rintarou-0/SJTU-Canvas-Helper`: https://github.com/Okabe-Rintarou-0/SJTU-Canvas-Helper
  - `Aspirin0000/sjtu-canvas-assistant`: https://github.com/Aspirin0000/sjtu-canvas-assistant
  - `xhh678876/sjtu-canvas`: https://github.com/xhh678876/sjtu-canvas
  - `BoYanZh/Joint-Teapot`: https://github.com/BoYanZh/Joint-Teapot
  - `untitled-group/kanbasu`: https://github.com/untitled-group/kanbasu
- **Canvas LMS Official Documentation:**
  - Users / To-Do API (`/api/v1/users/self/todo`): https://developerdocs.instructure.com/services/canvas/resources/users
  - Planner Items API (`/api/v1/planner/items`): https://developerdocs.instructure.com/services/canvas/openapi-reference/openapi_planner
  - Calendar Events API (`/api/v1/calendar_events`): https://developerdocs.instructure.com/services/canvas/resources/calendar_events
  - OAuth2 & Developer Keys: https://developerdocs.instructure.com/services/canvas/oauth2/file.oauth
  - Canvas Calendar Feed Limits (Community Guide): https://community.canvaslms.com/t5/Canvas-Question-Forum/google-calendar-support/m-p/578758
- **Wearable & Platform Documentation:**
  - Apple HealthKit `HKCategoryValueSleepAnalysis` & `heartRateVariabilitySDNN`: https://developer.apple.com/documentation/healthkit/hkcategoryvaluesleepanalysis and https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier/heartratevariabilitysdnn
  - Android Health Connect `SleepSessionRecord`: https://developer.android.com/reference/androidx/health/connect/client/records/SleepSessionRecord
  - Android Health Connect `HeartRateVariabilityRmssdRecord`: https://developer.android.com/reference/androidx/health/connect/client/records/HeartRateVariabilityRmssdRecord
  - Huawei Health Service Kit Sleep Records: https://developer.huawei.com/consumer/en/doc/HMSCore-Guides/sleep-record-scene-0000001055511884
  - Garmin Connect Developer Program & Health API: https://developer.garmin.com/gc-developer-program/overview and https://developer.garmin.com/gc-developer-program/enterprise/health-api/
  - Fitbit Web API Sleep Reference: https://dev.fitbit.com/build/reference/web-api/explore/
  - Expo / React Native Health Libraries: https://github.com/appeeky/expo-healthkit and https://github.com/matinzd/react-native-health-connect
  - WebKit iOS 16.4+ Web Push: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
