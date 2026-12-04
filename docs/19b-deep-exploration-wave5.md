# Deep Exploration Wave 5: Capstone Milestones (`v1.8.0` → `v2.0.0`)

**Author:** `product-strategist`  
**Builds Upon:** Wave 4 (`v1.4.0`–`v1.7.0` in [19-deep-exploration-wave4.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/19-deep-exploration-wave4.md))  
**Scope:** Research & build-ready specs for the final 3 capstone releases (`v1.8.0`–`v2.0.0`, `web/` untouched).  
**Guardrails:** Zero `#EF4444`, dual-theme `var(--*)` safe (`dark` & `warm-light`), full bilingual `zh`/`en`, zero React `#418` mismatch, and **zero banned academic jargon** in user-facing copy.

---

## 1. `v1.8.0` — Live Smart Power Nap & Coffee Nap Timer (`20m / 26m / 90m`)

### 1.1 Scientific Evidence Basis
- **NASA 26-Minute Power Nap & Sleep Inertia Avoidance:** Controlled NASA research (Rosekind et al.) proved a ~26-minute nap improves cognitive performance by **34%** and alertness by **54%** while keeping sleepers in Stage 1/2 light sleep—avoiding Stage 3 deep-sleep **sleep inertia** (grogginess lasting 30–60 min upon waking past ~30 min). A **90-minute full cycle** is reserved for heavy cumulative sleep debt because it completes one NREM+REM cycle cleanly.
- **20-Minute Coffee Nap Synergy (Reyner & Horne, 1997; Hayashi et al., 2003):** Drinking ~100–150mg caffeine immediately before a **20-minute nap** leverages dual pharmacology: the 20-minute nap clears accumulated brain adenosine, while caffeine takes ~15–20 minutes to cross the blood-brain barrier—hitting empty adenosine receptors right as the alarm chimes (reducing afternoon driving/attention lapses to **9% of placebo** vs. **34%** for caffeine alone in Reyner & Horne, 1997).
- **Guardrail Timing Cutoff:** Only offer the **Coffee Nap** toggle if current Shanghai time is **before `15:30`** (and `profile.targetBedtime` is at least `7.5h` away) so afternoon caffeine never sabotages nighttime sleep onset!

### 1.2 Engineering & Data Model Spec
- **New Types (`web/src/lib/types.ts`):**
  ```ts
  export type NapDurationOption = 20 | 26 | 90;

  export interface NapLogEntry {
    id: string;
    date: string;                 // YYYY-MM-DD (Asia/Shanghai)
    durationMin: NapDurationOption;
    coffeeNapUsed: boolean;
    startedAt: string;            // ISO-8601
    completedAt: string;          // ISO-8601
  }
  ```
- **Extend `SleepStoreSnapshot`:** `napLogs?: NapLogEntry[]` (`?? []` backward-compatible).
- **Backend Route (`POST /api/nap/complete` & `GET /api/nap/complete`):**
  - Body: `{ durationMin: 20 | 26 | 90, coffeeNapUsed?: boolean, startedAt?: string }`
  - Actions:
    1. Records `NapLogEntry` for today's Shanghai date.
    2. Automatically ensures `"afternoon_nap"` is tagged on today's `MorningCheckinLog` / `EveningShutdownLog` (feeding `TagDiscoveries` seamlessly!).
    3. If `coffeeNapUsed === true`, optionally logs a `CaffeineLogEntry` (`labelZh: "咖啡小睡前美式"`, `labelEn: "Pre-Nap Coffee"`, `mg: 100`) at `startedAt` so the 5h half-life curve stays accurate!
    4. `computeInsightsAnalytics()` adds a subtle afternoon alertness recovery boost (`+8` to `+14` pts across `14:00–17:00` on `energyCurve` when a nap is completed today) and trims remaining effective `sleepDebtHours` proportionally (`durationMin / 60 * 0.75`).
- **UI Spec (`NapTimerSheet.tsx` launched from `TodayView` Smart Nap Strip):**
  - Mode selector pills: **`20m 咖啡小睡` (only highlighted before `15:30`) · `26m 高效小睡` · `90m 完整周期`**.
  - Clean circular SVG timer (reusing `MeTimeRing` aesthetic) + optional gentle WebAudio chime at completion + 1-tap **"已完成小睡，记入今日恢复"** (`POST /api/nap/complete`).

---

## 2. `v1.9.0` — Shareable "Tonight Docked / 今晚已泊岸" Calm Night Card + Safe Offline PWA (`sw.js`) & `ios-kit/doctor.sh`

### 2.1 Shareable Calm Night Card ("今晚已泊岸" Poster)
- **Behavioral Purpose:** Gives students an aesthetic, zero-shame closure artifact they can save or share to WeChat Moments/dorm groups—celebrating **stopping on time** rather than showing streak counts or sleep scores.
- **Content (Pure Client SVG → Downloadable PNG via `<canvas>` or clean SVG download, zero backend dependency):**
  - Night Harbor twilight gradient (`dark` or `warm-light` matching active theme).
  - Tonight's parked count (`已安心封存 X 项明日待办`), protected sleep window (`23:30 → 07:30 · 8.0 小时`), optional 1-line calm closing quote (*"今晚的任务就留到明早，身体值得完整修复"*), and subtle timestamp + `"夜泊 Night Harbor"`.
  - **Strict Rule:** Zero streak numbers, zero scores, zero personal task titles leaked on the shareable card by default (privacy-safe for WeChat Moments!).

### 2.2 Safe Offline PWA (`web/public/sw.js`) & Health Endpoint (`GET /api/health`)
Inspecting [web/public/sw.js](file:///Users/yanshuo/Desktop/syl睡眠项目/web/public/sw.js) reveals a subtle multi-user SSR caching risk: currently line 38 caches `GET /` responses into `night-harbor-v1`, which could serve stale SSR HTML across `nh_locale` / `nh_theme` / `nh_density` cookie switches or offline reloads.
- **Updated `web/public/sw.js` (`CACHE_NAME = "night-harbor-v2"`):**
  1. **Never cache `/api/*`** (`if (url.pathname.startsWith("/api/")) return;`).
  2. **Cache static immutable assets only** (`/_next/static/`, `/icon.svg`, `/manifest.webmanifest`) using stale-while-revalidate / cache-first.
  3. **Document navigation (`request.mode === "navigate"`):** Always **network-first without overwriting cache with personalized cookie HTML**, falling back cleanly to a lightweight cached offline sanctuary card (`/offline` or inline `Response` HTML saying *"当前离线 · 仍可先闭眼深呼吸，联网后自动同步"*).
- **`GET /api/health` (Read-Only Non-Invasive Health Probe):**
  - Returns `{ ok: true, service: "night-harbor", version: "1.9.0", runtime: isVercelRuntime() ? "vercel" : "local", persistence: ..., nowIso }`.
- **`ios-kit/doctor.sh` (Mac + iPhone Pre-Flight Check):**
  - Executable bash script checking: `node -v`, `pnpm -v`, `ipconfig getifaddr en0` (LAN Wi-Fi IP), local Dela DB presence (`~/.dela` / `DELA_DB_PATH`), `GET /api/health` reachability if server is running, and `bash -n` syntax on all `ios-kit/*.sh` scripts.

---

## 3. `v2.0.0` — Capstone Information Architecture & Progressive Disclosure Audit

### 3.1 Current `TodayView` Surface Audit
Inspecting [web/src/components/TodayView.tsx](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/TodayView.tsx) shows that across `v0.5.0`–`v1.7.0`, `Today` has accumulated 6+ feature entry points (`Chronotype Quiz`, `Sleep Coach`, `Dorm Pact`, `Finals Mode`, `Morning Daylight`, `Dorm Quiet`, `Caffeine`, `Nap`, `Planner`, `Me-Time`, `DDL`, `Morning`, `Recovery`). Even with clean sheets, having too many side-by-side pills recreates dashboard clutter.

### 3.2 `v2.0.0` Cohesive 3-Tier Hierarchy (Keeping `Today` Airy & Effortless)
Organize every capability into **3 calm tiers** without deleting a single feature:

| Tier | Where It Lives | What Appears Here (Strict Visual Budget) |
|---|---|---|
| **Tier 1: `Today` Primary Canvas** *(Default Scannable Core)* | `TodayView.tsx` | **Left:** 24h Energy Curve + Sleep Banking / Gentle Rest alert (only when active) + Smart Nap Strip (`开始小睡` launcher) + 1 compact `昼夜微调` strip (`☀️ 早起见光` + `+ 记咖啡`).<br>**Right:** 3-tile Status Strip + **4 Core Action Cards** (`专属时光`, `停靠今晚 DDL`, `10 秒晨间校准`, `明日精力排期`) + 1 calm `"问问睡眠助手"` pill. |
| **Tier 2: `"校园与作息工具箱"` Drawer / Sheet** *(Secondary Utilities Grouped Cleanly)* | Top-right `工具箱` pill on `Today` (or inside `ConnectView` top) | Houses **contextual / semi-weekly utilities** cleanly in 1 organized grid instead of scattering pills across `Today`:<br>• `期末周生存模式` (`finalsMode` toggle + 4.5h/6.0h anchor)<br>• `45 秒生物钟校准` (`ChronotypeQuizSheet`)<br>• `寝室温和公约 & 静音模式` (`DormPactSheet` + `dormQuietMode`)<br>• `3 步睡前流自定义` (`BedtimeFlowBuilder`) |
| **Tier 3: `Bedtime Zen` (Auto after `22:30`)** *(Zero-Noise Sanctuary)* | `BedtimeZenView.tsx` | **<= 3 primary controls on screen:** Sequential 3-step bedtime flow + `Calm Night Card` share poster upon completion + discreet `退出极简` toggle. |

### 3.3 Capstone `v2.0.0` Release Gate Criteria
- `TodayView` height & pill count reduced by ~35% while all `v0.5.0`–`v1.9.0` capabilities remain 1–2 taps away.
- Full `verify-api.mjs` suite (including `/api/nap/complete`, `/api/health`), `ios-kit/doctor.sh`, `pnpm lint` (0 errors/warnings), `pnpm build`, and live Vercel production deploy verified cleanly.
