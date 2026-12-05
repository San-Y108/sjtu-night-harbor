# 夜泊 (Night Harbor) — Master Product Evolution Chronicle (`v0.1.0` → `v2.5.0`)

**Author:** `product-strategist`  
**Public Repository:** https://github.com/San-Y108/sjtu-night-harbor (`San-Y108/night-harbor` private mirror also synced)  
**Live Production URLs (Vercel, SSO Disabled):**
- Latest `v2.5.0`: https://sjtu-harbor-v25.vercel.app (and https://web-inky-eta-97.vercel.app)
- Earlier Milestones: [`v1.0.0`](https://sjtu-harbor-v10.vercel.app) · [`v0.5.0`](https://sjtu-harbor-v05.vercel.app) · [`v0.4.0`](https://sjtu-harbor-v04.vercel.app) · [`v0.3.0 UI v3`](https://sjtu-harbor-minimal.vercel.app) · [`v0.2.0 UI v2`](https://sjtu-harbor-v2.vercel.app) · [`v0.1.0 UI v1`](https://sjtu-harbor-v1.vercel.app)
**Evidence Sources:** [evolution-log.md](./evolution-log.md), [README.md](../README.md), [00-verification-report.md](./00-verification-report.md)–[19b-deep-exploration-wave5.md](./19b-deep-exploration-wave5.md), `git log`, and live repository tree (`web/`, `ios-kit/`, `docs/`).

---

## 1. Executive Summary & 4+ Hour Iterative Arc (`2026-12-05 00:35` – `04:35+ CST`)

**夜泊 (Night Harbor)** is a bilingual (`zh`/`en`), dual-theme (`Night Obsidian` `#090B12` & `Claude Warm Paper` `#FAF9F5`) Mobile-First PWA built for Shanghai Jiao Tong University (SJTU) students to resolve the three real drivers of late-night sleep loss:
1. **Revenge Bedtime Procrastination (报复性熬夜)** — solved via protected 15-min guilt-free Me-Time and adaptive anchor windows.
2. **Academic DDL Crunch (困于 DDL 无法收尾)** — solved via SJTU Canvas (`oc.sjtu.edu.cn`) + read-only Dela synchronization, concrete next-morning first-step parking, and energy-matched day blocking.
3. **Bedtime Phone Scrolling (单纯放不下手机)** — solved via 10s iPhone Mindful Pause shortcuts, 4-channel procedural WebAudio mixing, 32-card Mind Shuffle, and Cyclic Physiological Sigh (2-1-6).

Across a **4+ hour continuous evolution sprint**, the product progressed across **25 total versions (`01 v0.1.0` → `25 v2.5.0`, including 3 pre-tag UI generations + 22 git-tagged releases `v0.4.0`–`v2.5.0`)**—expanding API coverage from **8/8** initial suites to **30/30** verified suites (`25` Next.js routes / `23` static pages) while consolidating the UI into a calm **3-tier progressive-disclosure hierarchy** so added power never creates bedtime clutter.

---

## 2. Core Product Positioning, Moat & SJTU Campus Fit

Why **夜泊 (Night Harbor)** avoids the 3–7 day abandonment cliff documented across 10 benchmark apps in [02-social-competitor-research.md](./02-social-competitor-research.md):

1. **Chronobiology Over Guilt Streaks (Borbély + Rise + Gentler Streak):** Instead of SleepTown-style collapsing houses or broken-streak counters that trigger broken-window abandonment on the first DDL night, Night Harbor models 24-hour circadian alertness, **5-hour caffeine half-life decay** (`sleep-metrics.ts`), **Sleep Banking** (`+30–45m` ahead of 14-day crunch clusters, `semester-radar.ts`), and **Symptom Radar** (`gentle_rest` mode when HRV dips or debt accumulates, `experiments.ts`).
2. **Closing the Zeigarnik Loop at Midnight (`Scullin` Mechanism Without Jargon):** Pulling real SJTU assignments from `oc.sjtu.edu.cn` (via browser-local Canvas API Token `canvas-api.ts`, Calendar `.ics` `ics-parser.ts`, or local read-only Dela `dela-bridge.ts`) lets students park tomorrow's concrete first step into an actual morning/afternoon gap (`day-planner.ts`), silencing unfinished-task rumination.
3. **Adaptive Dual-Density UX (`Full Studio` ↔ `Bedtime Zen`):** Reconciles deep daytime analytics (Borbély What-If simulator, 7-day Habit Lab, 14-day Heatmap, Deterministic Sleep Coach) with a whisper-quiet midnight mode (`BedtimeZenView.tsx`) that auto-activates at `22:30` (`auto` density mode) and limits screen choices to `<= 3` sequential steps.
4. **Campus-Native Zero-Blocker Infrastructure:** Ships as a zero-install-gate Mobile-First PWA (`Next.js 16` + `Tailwind CSS v4`) avoiding WeChat Mini Program ICP filing delays (`7–20` workdays) and App Store/Huawei/Xiaomi enterprise gates, while supporting Apple Watch (`stages + HRV SDNN`), third-party watches via Apple Health, and a **10-second zero-wearable check-in** for 100% student inclusion.

---

## 3. Complete Version-by-Version Evolution (`01 v0.1.0` → `25 v2.5.0`)

| Version | Git Tag / Commit | Research Basis | Key Shipped Capabilities, Files & APIs | Verified Test & QA Evidence |
|---|---|---|---|---|
| **01 · `v0.1.0`** | Pre-tag UI v1 (`dpl_BYs7F42Q`) | `docs/01`–`08` | Single-column MVP closing all 4 daily loops: cause tags, 15m Me-Time countdown, morning-step DDL parking, 10s morning check-in, Canvas `.ics` & Apple Shortcut ingress. | [09-phase2-verification-report.md](./09-phase2-verification-report.md) (**8/8** API suites); Live: https://sjtu-harbor-v1.vercel.app |
| **02 · `v0.2.0`** | Pre-tag UI v2 (`dpl_2TMp1hYN`) | `docs/07`, `docs/10` | Twilight nebula & glassmorphism overhaul, 24h Circadian Arc dial, strict `#EF4444` exclusion, Vercel Serverless `nh_uid` visitor isolation, and read-only Dela bridge. | [11-ui-v2-and-vercel-verification.md](./11-ui-v2-and-vercel-verification.md) (**9/9** API suites, `14` routes); Live: https://sjtu-harbor-v2.vercel.app |
| **03 · `v0.3.0`** | Pre-tag UI v3 (`dpl_T2nq2Rbr`) | `docs/12`–`13` | Organic Ambient Sanctuary minimalism: cut components from `15` files (`3,808` lines) to `9` files (`2,662` lines, `-30.1%`), centered breathing orb, clean cold-start & presence heartbeat. | [14-ui-v3-verification-report.md](./14-ui-v3-verification-report.md) (**10/10** API suites); Live: https://sjtu-harbor-minimal.vercel.app |
| **04 · `v0.4.0`** | `v0.4.0` (`3fc6989`) | `docs/01`–`15` | UI v4 baseline: 24h Energy Curve (`TodayView.tsx`), 7-day `InsightsView.tsx`, `ConnectView.tsx`, `demo-seed.ts`, read-only `dela-bridge.ts`, `?uid=` Apple Health webhook isolation (`15` routes). | `pnpm lint` (0), `pnpm build`, `verify-api.mjs` **10/10**; Live: https://sjtu-harbor-v04.vercel.app |
| **`v0.5.0`** | `v0.5.0` (`2c488f2`) | `docs/12`–`13` | Full ZH/EN localization (`web/src/lib/i18n.ts`), Night Obsidian `#090B12` & Claude Warm Paper `#FAF9F5` (`globals.css`), `nh_locale` / `nh_theme` SSR cookies, overflow & label fixes. | `pnpm lint` (0), `pnpm build` (15 routes), `verify-api.mjs` **11/11**; Live: https://sjtu-harbor-v05.vercel.app |
| **`v0.6.0`** | `v0.6.0` (`53aefda`) | `docs/16` §3 | Borbély 5h caffeine half-life decay (`/api/caffeine`), dashed curve overlay (`EnergyCurveHero.tsx`), `WhatIfSimulatorCard.tsx`, class-gap Smart Nap (`power_20`/`nasa_26`/`full_90`), 90-min cycle pills (`RecoverySheet`), `notranslate` hydration fix (`layout.tsx`). | `pnpm lint` (0), `pnpm build` (16 routes), `verify-api.mjs` **12/12**, `VERCEL=1` & Dark/Warm-Light QA. |
| **`v0.7.0`** | `v0.7.0` (`b2b9eb3`) | `docs/16` §3, `docs/17` §2 | Energy-matched Study-Sleep planner (`day-planner.ts`, `/api/planner/blocks`), 4-channel procedural WebAudio `SoundMixer.tsx`, Cyclic Sigh (`2-1-6`), 32-card bilingual Mind Shuffle. | `pnpm lint` (0), `pnpm build` (17 routes), `verify-api.mjs` **13/13**, `VERCEL=1` & browser QA. |
| **`v0.8.0`** | `v0.8.0` (`c68ef0c`) | `docs/16` §3, `docs/17` §1–3 | 7-day Habit Lab (`experiments.ts`, `/api/experiments`, `ExperimentLabCard.tsx`), 7 lifestyle tags + `tagDiscoveries`, Symptom Radar, Weekend Drift Guard (`WeekendDriftCard.tsx`), 3 SJTU personas (`PersonaSwitcher.tsx`), `VoiceOffloadButton.tsx`. | `pnpm lint` (0), `pnpm build` (18 routes), `verify-api.mjs` **14/14**, Playwright 0 hydration errors. |
| **`v0.9.0`** | `v0.9.0` (`2df2da8`) | `docs/16` §3, `docs/17` §4 | Dual-Density `Full Studio` ↔ `Bedtime Zen` (`nh_density` cookie, `22:30` auto-switch, `BedtimeZenView.tsx`), `WeeklyStoryCard.tsx` with SVG & 2× PNG export. | `pnpm lint` (0), `pnpm build` (18 routes), `verify-api.mjs` **15/15**, `390×844` Playwright QA (0 overflow). |
| **`v1.0.0`** | `v1.0.0` (`4826564`) | `docs/03`, `docs/18` | Stateless SJTU Canvas Bearer token proxy (`canvas-api.ts`, `oc.sjtu.edu.cn`, `Link` pagination, `401` course skip, `502` `.ics` fallback, browser `localStorage` `nh_sjtu_canvas_token` only) + Day Planner re-slotting. | `verify-api.mjs` **16/16** (mock Canvas server + zero-token-on-disk audit); Live: https://sjtu-harbor-v10.vercel.app |
| **`v1.1.0`** | `v1.1.0` (`ce3b443`) | `docs/18` §1–3 | Finals Survival Mode (`finalsMode`, `4.5h`/`6.0h` anchor, prophylactic naps), 10m Morning Daylight + 90m dim-light zeitgebers, Dorm Quiet Mode (`dormQuietMode`), and `DormPactSheet.tsx`. | `pnpm lint` (0), `pnpm build` (18 routes), `verify-api.mjs` **17/17**, Playwright QA (0 errors/overflow). |
| **`v1.2.0`** | `v1.2.0` (`ecdec2b`) | `docs/18` §4–5 | Zero-API-key Deterministic Sleep Coach (`sleep-coach.ts`, `/api/coach/ask`, `CoachSheet.tsx`), schema-validated JSON Backup/Restore (`/api/export/backup`, `/api/import/backup`), `ios-kit` Shortcuts #3 & #4. | `pnpm lint` (0), `pnpm build` (21 routes), `verify-api.mjs` **18/18**, `test-shortcut-webhook.sh` **7/7** live. |
| **`v1.3.0`** | `v1.3.0` (`c00abab`) | `docs/06` §(b) | `?pilot=1` gated validated battery (`pilot-battery.ts`, `/api/pilot/survey`, `PilotBatterySheet.tsx` for `BPS-9`/`WSPS-6`/`ISI-3` + CSV parity), Escape-to-close dialogs & `:focus-visible` outlines. | `pnpm lint` (0), `pnpm build` (22 routes), `verify-api.mjs` **19/19**, 4-matrix Playwright QA. |
| **`v1.4.0`** | `v1.4.0` (`44334f4`) | `docs/19` §1 | 45s 5-question Body Clock Quiz (`chronotype.ts`, `ChronotypeQuizSheet.tsx`) shifting 24h Borbély curve (`-60..+75m`), plus Workout Window & Heavy Meal Cutoff pills (`EnergyCurveHero.tsx`). | `pnpm lint` (0), `pnpm build` (22 routes), `verify-api.mjs` **20/20**, Playwright QA (0 errors/overflow). |
| **`v1.5.0`** | `v1.5.0` (`2d73b57`) | `docs/19` §2 | 14-day DDL Sleep Risk Heatmap (`semester-radar.ts`, `SemesterHeatmapCard.tsx` `2×7` grid) + Walter Reed Sleep Banking (`+30/+45m` nudges), fixed `390px` Bento overflow across `InsightsView`. | `pnpm lint` (0), `pnpm build` (22 routes), `verify-api.mjs` **21/21**, Playwright `390×844` QA (0 overflow). |
| **`v1.6.0`** | `v1.6.0` (`a023e63`) | `docs/19` §3 | Sequential 3-step Bedtime Flow Builder (`bedtime-flow.ts`, `1..3` step validation, dynamic `winddown.ics` checklist) + 1-tap `↻ Sync` Canvas strip on `TodayView.tsx`. | `pnpm lint` (0), `pnpm build` (22 routes), `verify-api.mjs` **22/22**, Playwright Zen 3-step QA. |
| **`v1.7.0`** | `v1.7.0` (`798b178`) | `docs/19` §4 | 7d vs 14d Baseline-vs-Now Progress Delta (`ProgressDeltaSummary` in `sleep-metrics.ts`, `ProgressDeltaCard.tsx`) with zero-shame finals-week copy. | `pnpm lint` (0), `pnpm build` (22 routes), `verify-api.mjs` **23/23**, Playwright `14D` toggle QA. |
| **`v1.8.0`** | `v1.8.0` (`0e4ba73`) | `docs/19b` §1 | Live `20m / 26m / 90m` Power Nap & pre-15:30 Coffee Nap Timer (`NapTimerSheet.tsx`, `/api/nap/complete`), auto-tagging `"afternoon_nap"`, afternoon `energyCurve` recovery boost. | `pnpm lint` (0), `pnpm build` (23 routes), `verify-api.mjs` **24/24**, Playwright Nap Timer QA. |
| **`v1.9.0`** | `v1.9.0` (`96e64a7`) | `docs/19b` §2 | Privacy-safe `"Tonight Docked"` SVG/PNG poster (`TonightDockedCard.tsx`, `posterUtils.ts`), cookie-safe `sw.js` (`night-harbor-v2`), `/api/health`, and `ios-kit/doctor.sh`. | `pnpm lint` (0), `pnpm build` (24 routes), `verify-api.mjs` **25/25**, `doctor.sh` (`errors=0`). |
| **`v2.0.0`** | `v2.0.0` (`9b08c3e`) | `docs/19b` §3 | Capstone 3-tier IA: Tier-2 `ToolkitSheet.tsx` (`Campus Toolkit`), streamlined Tier-1 `TodayView.tsx`, Tier-3 `BedtimeZenView.tsx`, 3 mobile layout fixes, `test-shortcut-webhook.sh` `?uid=` fix. | `pnpm lint` (0), `pnpm build` (24 routes), `verify-api.mjs` **25/25**, `test-shortcut-webhook.sh` **7/7**, 4-matrix Playwright QA. |
| **`v2.1.0`** | `v2.1.0` (`b3d8015`) | `docs/16`–`19b` | 30s replayable `WelcomeGuideSheet.tsx` + Obsidian/Notion Weekly Markdown export (`/api/export/weekly-markdown`, zero tokens/private titles/jargon). | `pnpm lint` (0), `pnpm build` (25 routes), `verify-api.mjs` **26/26**, Playwright QA (`0` auto-popups). |
| **`v2.2.0`** | `v2.2.0` (`4d5a55d`) | `docs/13` | Zero-log empty-state hardening after `demo clear` (`SleepDebtChart.tsx` dashed baseline, `sleep-coach.ts`, `TodayView`), `@media print` Warm Paper styles (`globals.css`), WCAG AA/AAA audit. | `pnpm lint` (0), `pnpm build` (25 routes), `verify-api.mjs` **27/27**, `VERCEL=1` Clear-Demo & Playwright QA. |
| **`v2.3.0`** | `v2.3.0` (`937d12f`) | `docs/19b` | Guarded desktop keyboard shortcuts (`1/2/3/Z/T/Esc`), 1-tap `Print / PDF` (`WeeklyStoryCard.tsx`), and Suite 28 full student day lifecycle + lossless `replace` backup roundtrip. | `pnpm lint` (0), `pnpm build` (25 routes), `verify-api.mjs` **28/28**, desktop `1280×800` Playwright QA. |
| **`v2.4.0`** | `v2.4.0` (`023cbb5`) | `docs/03`, `docs/18` | Non-destructive 1-tap SJTU Canvas Token dry-run connectivity check (`POST /api/canvas/sync` `{ dryRun: true }` validates live `oc.sjtu.edu.cn` access without altering demo/user store), `Test Token` UI (`ConnectView.tsx`), and `/api/health` `2.4.0`. | `pnpm lint` (0), `pnpm build` (25 routes / 23 static), `verify-api.mjs` **29/29** (Suite 29), `doctor.sh` (`errors=0`), `test-shortcut-webhook.sh` **7/7**, Playwright dryRun QA (0 errors). |
| **25 · `v2.5.0`** | `v2.5.0` (`ad69dad`) | `docs/19b`, `docs/20` | 1-tap Classmate & iPhone Share Sheet (`ShareAppSheet.tsx` with Demo / Zen / Pilot links & WeChat Pitch), `/api/health` `2.5.0` (`suitesCount: 30`), and Suite 30 PWA/SSR verification. | `verify-api.mjs` **30/30**, `7/7` iOS checks, 4-matrix Playwright `0` errors; Live: https://sjtu-harbor-v25.vercel.app |

---

## 4. SJTU Campus Pilot Launch & Architecture Playbook

### 4.1 Privacy, Security & Persistence Architecture
- **SJTU Canvas API Token (`canvas-api.ts` + `ConnectView.tsx`):** Strictly browser-local in `localStorage` (`nh_sjtu_canvas_token`), transmitted transiently via `x-canvas-token` to an SSRF-locked `https://oc.sjtu.edu.cn` proxy, never stored in `UserProfile`, `store.json`, KV, cookies, or logs; `dryRun: true` (`v2.4.0`) lets students verify connectivity without overwriting data. `.ics` Calendar feeds remain a zero-token fallback.
- **Read-Only Local Dela Bridge (`dela-bridge.ts`):** Lazy `node:sqlite` (`{ readOnly: true }`) reading only 4 whitelisted tables (`timetable_sync`, `timetable_lessons`, `canvas_courses`, `todo_items`); automatically bypassed on `VERCEL=1` when `DELA_DB_PATH` is unset.
- **Multi-User Isolation & Cloud Persistence (`store.ts` + `visitor.ts`):** Browser visitors on Vercel receive isolated `nh_<hex>` cookies (`nh_uid`, `HttpOnly; SameSite=Lax`) and per-user `nh_tok_*` webhook tokens routed via `?uid=`. Before opening a multi-day campus pilot on Vercel, attach free **Upstash Redis** (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) so records persist beyond serverless `/tmp` cold starts, and bind a custom domain / mainland-accessible edge (`EdgeOne` / `Zeabur`) so `*.vercel.app` DNS throttling does not block SJTU Wi-Fi.

### 4.2 Visual & Psychological Guardrails
- **Dual-Theme Contrast (Verified in `v2.2.0`):**
  - *Dark Obsidian* (`#090B12` canvas / `#131624` surface): `--text-primary` (`#F2EDE4`) **16.86:1** / **15.65:1**; `--text-secondary` (`#ABA7A0`) **8.21:1** / **7.62:1**.
  - *Claude Warm Paper Light* (`#FAF9F5` canvas / `#FFFFFF` surface): `--text-primary` (`#1F1D1A`) **15.96:1** / **16.81:1**; `--text-secondary` (`#5C574F`) **6.80:1** / **7.16:1**.
- **Anti-Shame & Zero-Jargon Rules:** Zero `#EF4444` error/warning reds anywhere in `web/src/`; zero banned clinical acronyms (`DLMO`, `SQS`, `SRI`, `SOL`, `SDI`, `N-of-1`, `Tier A/B`, `Scullin`, `If-Then`, `基线观察期`, `rMEQ`, `MCTQ`) in regular user surfaces; validated `BPS-9 / WSPS-6 / ISI-3` scales strictly isolated behind `?pilot=1` (`PilotBatterySheet.tsx`).

### 4.3 Mac + iPhone Field Kit (`ios-kit/`) & Pilot Protocol (`docs/06`)
- **Pre-Flight Check:** Run `./ios-kit/doctor.sh [BASE_URL]` (checks Node, pnpm, `en0` LAN IP, read-only Dela DB, `GET /api/health`, and script syntax) and `./ios-kit/start-iphone-preview.sh` (prints LAN QR code for Safari "Add to Home Screen").
- **4 iPhone Shortcuts (`docs/08-iphone-shortcuts-and-canvas-guide.md`):**
  1. Morning Apple Health Sleep & HRV Sync (`POST /api/health/apple-shortcut?uid=...`)
  2. 23:00 10-Second Mindful Pause Gate (Xiaohongshu/Bilibili/Douyin)
  3. Bedtime Auto-Dim & Zen Launch (`/?density=zen` + Grayscale)
  4. 2s 1-Tap Caffeine Quick Log (`POST /api/caffeine?uid=...`, verified by `ios-kit/test-shortcut-webhook.sh` 7/7)
- **4-Week Campus Pilot Protocol (`docs/06-pilot-validation-kit.md`):** `N = 15–30` SJTU students → **Nights 18–20** Baseline (`?pilot=1` Day 18 Consent + Pre-Battery) → **Nights 21–27** (7 full intervention nights) → **Day 28 Morning** Post-Battery (`BPS-9`, `WSPS-6`, `ISI-3`, Psychological Safety, CES/CSAT) + 5 exit interviews + `GET /api/export/pilot-data?format=csv`.
