# Night Harbor / 晚安小记 Product Evolution Log

- **Public Repository:** https://github.com/San-Y108/sjtu-night-harbor (`git@github.com:San-Y108/sjtu-night-harbor.git`; private mirror `San-Y108/night-harbor`)
- **Production URLs:**
  - Current Mainline (晚安小记 `/sleep`, **`v3.4.0`**): https://sjtu-sleep-app.vercel.app/sleep (root https://sjtu-sleep-app.vercel.app auto-redirects)
  - Android Dual-APK Release (**`v1.7.0`**, `versionCode 110`, Android 8.0 / API 26+, unified offline SPA + campus read-only + sleep-guarded local reminders):
    - Release Hub: https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest
    - Standard APK (`wanan-xiaoji.apk`, `com.sjtu.wananxiaoji`): https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk | Proxy: https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk
    - CN APK (`wanan-xiaoji-cn.apk`, `com.sjtu.wananxiaoji.cn`, seamless `1.6.x-cn` upgrade): https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji-cn.apk | Proxy: https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk?edition=cn
    - Install Guide Sheet: https://sjtu-sleep-app.vercel.app/sleep?install=android
  - Phase-1 Baseline (夜泊 Night Harbor `/`, `v2.5.0`): https://sjtu-harbor-v25.vercel.app (alias: https://web-inky-eta-97.vercel.app)
- **Latest Version:** `#34 v3.4.0` (`Wave 9 w9-unified-campus-dual-apk` / Android `v1.7.0`, `versionCode 110`, `2026-12-11`)
- **Evolution Run Started:** 2026-12-05T00:39:00+08:00 (Phase 1 `#01 v0.1.0` - `#25 v2.5.0` -> Phase 2 `#26 v2.6.0` - `#34 v3.4.0`)
- **Companion Docs:** [21-wanan-xiaoji-iteration-chronicle.md](./21-wanan-xiaoji-iteration-chronicle.md) | [ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md) | [android-cn/README.md](../android-cn/README.md) | [22-micro-psychology-and-model-roadmap.md](./22-micro-psychology-and-model-roadmap.md) | [23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md) | [TEAM_PROGRESS_OVERVIEW.md](./TEAM_PROGRESS_OVERVIEW.md)

### Phase-2 Mainline Index (`#26 v2.6.0` -> `#34 v3.4.0`)

| # | Version | Date / Wave | Core Milestone | Verification Snapshot |
| --- | --- | --- | --- | --- |
| `#26` | `v2.6.0` | `2026-12-06` | `/sleep` 极简三页底座、4 时段陪伴、多源 DDL 与穿戴 | `verify-sleep-app` 5/5 + `verify-api` 30/30 |
| `#27` | `v2.7.0` | `2026-12-06` | 抗心理逆反留存升级、Upstash Redis 与独立域名上线 | `verify-sleep-app` 6/6 + `verify-api` 30/30 |
| `#28` | `v2.8.0` | `2026-12-07 ~ 12-08` (Waves 1-2) | 18 款软件心理学深研与 3 份规格文档（1,309 行） | 静态校验全通、0 `U+00B7` |
| `#29` | `v2.9.0` | `2026-12-08` (Wave 3) | 四大顺人性闭环 + 6 项盲审缺陷清零 | `verify-sleep-app` 10/10 / 终审 96/100 |
| `#30` | `v3.0.0` | `2026-12-08` (Wave 4) | 安卓零依赖 WebView 壳与云端自动编签 APK (`v1.3.0`) | `verify-sleep-app` 12/12 / 终审 96/100 |
| `#31` | `v3.1.0` | `2026-12-08` (Waves 5-6) | 全链路触感微交互 + 安卓 `WananNativeBridge` + 3 项 P2 清零 | `verify-sleep-app` 13/13 / 终审 95/100 |
| `#32` | `v3.2.0` | `2026-12-08` (Wave 7 `micro-psych-bandit-v7`) | `05:00` 切日统一 + `park_ddl` 暂存明早 + Stage 1 在线 Bandit/静默退避 + 零隐私导出与 Stage 2 反事实评估管线 | `verify-sleep-app` **15/15** + `verify-api` **30/30** + `--self-test` **11/11** / 复审 **96/100** |
| `#33` | `v3.3.0` | `2026-12-08` (Wave 8-8.1 `offline-cn-apk-v8`) | Android **`v1.5.0`** (`versionCode 105`) 国内离线优先统一版：内置 `appassets` SPA + 本地 API + `NativeHttp` SSRF 防护 + 硬件 `SecureStore` + 坚果云 WebDAV + 小米睡眠 15m 节流同步 + `ACTION_CREATE_DOCUMENT` + 无 `Buffer` 中文 `ntfy` 编码修复 + 统一 CI 编签 | `verify-sleep-app` **16/16** + `verify-api` **30/30** + `--self-test` **11/11** / Wave 8.1 复审 **96/100 (`strong`)** |
| **`#34`** | **`v3.4.0`** | `2026-12-11` (Wave 9 `w9-unified-campus-dual-apk`) | Android **`v1.7.0`** (`versionCode 110`) 校园生态统一双包版：融合 `yule-shi` `1.6.3-cn`（`db5076227b`）只读交大校园接入/本机通知/`ImportReview`/互斥待办/4x2 小部件；新增 4 重睡眠防打扰护栏（含 `Night Quiet Guard`）、真实 `hasEarlyClassTomorrow` & `verifiedExamDue7dCnt` 进 Stage 1 Bandit（零 PII 不变）、统一暖色/暗夜 `SettingsSheet` 与 `CampusLoginActivity`、5 项最小权限（无 `VIBRATE`、零启动弹窗）+ `CampusHttp` SSRF 加固、双包 CI (`wanan-xiaoji.apk` + `wanan-xiaoji-cn.apk`) | 文档 7 份全量同步完成（0 `U+00B7`）；Wave 9 并行合流中（目标：CI `Wave9UnitTest.java` + Web **17/17** + API **30/30** + Stage 2 **11/11**） |

---

## `v0.4.0` — UI v4 Data-Rich & Calm Baseline (`2026-12-05 00:38 +08:00`)
- **Git Commit / Tag:** `3fc6989` / `v0.4.0`
- **Summary:** Unified project git repo (removed nested `web/.git`, ignored `web/data/` and `.env*`), created private GitHub repo `San-Y108/night-harbor`, archived UI v4 (`Today` 24h Energy Curve, `Insights` 7-day charts, `Connect` hub, 7-day SJTU demo seeder, read-only Dela bridge, `?uid=` Apple Health isolation).
- **Verification:** `pnpm lint` (0 errors), `pnpm build` (15 routes), `verify-api.mjs` (10/10), live Vercel `dpl_4jTkoiojhJgWWbxNbpcBqDVeZMuq` HTTP 200.

## `v0.5.0` — Bilingual ZH/EN + Night Obsidian & Claude Warm Paper Light (`2026-12-05 00:57 +08:00`)
- **Summary:** Added full ZH/EN bilingual support (`web/src/lib/i18n.ts`, localized backend analytics & demo showcase, top-bar `中 / EN` pill) and dual theme (`[data-theme="dark"]` Night Obsidian `#090B12` + `[data-theme="warm-light"]` Claude Warm Paper Light `#FAF9F5`, top-bar `暗夜 / 暖白` pill) with zero-flash SSR cookie persistence (`nh_locale`, `nh_theme`).
- **Browser QA Fixes Applied:** Fixed horizontal DDL subtitle overflow in `TodayView.tsx`, left-gutter `Target 8h` label overlap in `SleepDebtChart.tsx`, and English localization across all dock/tile/badge labels.
- **Verification:** `pnpm lint` (0 errors), `pnpm build` (15 routes), `verify-api.mjs` (11/11), `VERCEL=1` bilingual/dual-theme SSR checks & live headless browser check (0 console errors).

## `v0.6.0` — Borbély What-If Simulator, Caffeine Half-Life & Smart Nap/Cycle Engine (`2026-12-05 01:17 +08:00`)
- **Summary:** Added 5-hour caffeine half-life decay + Borbély Process S/C calculation (`GET/POST/DELETE /api/caffeine`, dashed caffeine-adjusted curve overlay, 1-tap beverage presets), timetable-aware Smart Nap calculator (`power_20` / `nasa_26` / `full_90` / `skip`), Late-Night 90-min Sleep Cycle wake target pills inside `RecoverySheet`, and interactive `WhatIfSimulatorCard` sliders in `InsightsView`. Fixed `<html lang translate="no">` + `google=notranslate` in `layout.tsx` to prevent browser auto-translate DOM mutations.
- **Verification:** `pnpm lint` (0 errors), `pnpm build` (16 routes), `verify-api.mjs` (12/12), live `VERCEL=1` simulation, and browser visual QA across Dark/ZH & Warm Light/EN.

## `v0.7.0` — Study-Sleep Day Planner, 4-Channel WebAudio Mixer, Mind Shuffle & Physiological Sigh (`2026-12-05 01:36 +08:00`)
- **Summary:** Added `web/src/lib/day-planner.ts` + `GET/POST /api/planner/blocks` (Tiimo-style energy-matched tomorrow DDL time-blocking between real classes, syncing `parkedSlot` back to `DeadlineItem`s), procedural 4-channel WebAudio `SoundMixer.tsx` (`Warm Brown / Window Rain / Night Hum / Soft Wind` + 3 presets + fade-out timer), and upgraded `RecoverySheet` with **Cyclic Physiological Sigh (2-1-6)** + **32-card Bilingual Mind Shuffle (6s SDI imagery deck)**. Added `notranslate` + dynamic `<html lang>` in `layout.tsx` (caught & fixed demo-mode `accept_all` persistence bug via verifier).
- **Verification:** `pnpm lint` (0 errors), `pnpm build` (17 routes), `verify-api.mjs` (13/13), live `VERCEL=1` simulation, and browser visual QA on Planner, 4-ch SoundMixer & Mind Shuffle.

## `v0.8.0` — 7-Day Sleep Habit Lab, Symptom Radar, Weekend Drift Guard, 3 SJTU Personas & 15s Voice Offload (`2026-12-05 02:06 +08:00`)
- **Research Basis:** `docs/16-deep-exploration-roadmap.md` & `docs/17-deep-exploration-wave2.md` (N-of-1 self-experiments like Bearable/Sleep Cycle, Oura Symptom Radar early strain detection, Roenneberg Social Jetlag $|MSF - MSW|$, and 15s bedtime cognitive offload).
- **Summary:**
  - Added 3 switchable SJTU showcase personas (`ddl_sprinter`, `rbp_night_owl`, `steady_recovery`) via `PersonaSwitcher.tsx` + `POST /api/demo { action: "load", preset }`.
  - Added non-alarmist **Symptom Radar** (`steady` / `watch` / `gentle_rest` from HRV, RHR & cumulative debt) banner in `TodayView.tsx` jumping directly to `#smart-nap-strip`.
  - Added **Weekend Drift Guard** (`WeekendDriftCard.tsx` comparing weekday vs weekend mid-sleep, `jetlagMin`, `09:00 Anchor + 13:30 90m Nap` rule & Sunday evening nudge).
  - Added **7-Day Sleep Habit Lab** (`web/src/lib/experiments.ts`, `GET/POST /api/experiments`, `ExperimentLabCard.tsx` with 4 presets, 1-tap `Done today / Skipped`, split bar delta, and 7 lifestyle tags in `MorningSheet` driving `tagDiscoveries`).
  - Added `VoiceOffloadButton.tsx` (15s `SpeechRecognition` with graceful fallback) and fixed `useSafeReducedMotion.ts` + deterministic `+8h` UTC date math in `types-ui.ts` (zero hydration errors in Playwright `zh/dark` & `en/warm-light`).
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (18 routes, exit 0), `node scripts/verify-api.mjs` (**14/14** suites passed), live `VERCEL=1` simulation, Playwright hydration check (**0** errors), and live headless browser QA across EN/Warm Paper Light.

## `v0.9.0` — Adaptive Dual-Density (`Full Studio` ↔ `Bedtime Zen`) & Weekly Sleep Story (`2026-12-05 02:18 +08:00`)
- **Research Basis:** `docs/16-deep-exploration-roadmap.md` §3 & `docs/17-deep-exploration-wave2.md` §4 (reconciling deep daytime analytics with ultra-serene bedtime simplicity + Gentler-Streak-style non-punitive weekly storytelling).
- **Summary:**
  - Added `DensityMode` (`"auto" | "studio" | "zen"`) to `UserProfile`, `nh_density` cookie SSR persistence (`web/src/lib/i18n.ts`, `api/profile`), and `?density=zen|studio|auto` query override for iPhone Shortcuts (`web/src/app/page.tsx`).
  - Added compact top-bar density switcher in `NightHarborApp.tsx` with hydration-safe Shanghai clock (`22:30–04:59` automatic Zen transition in `auto` mode).
  - Built `BedtimeZenView.tsx` hiding bottom nav & dense charts down to 1 breathing horizon halo, 1 warm anchor line, 3 calm triggers (`Park 1 Task / 15s Voice`, `15m Me-Time + Sound Mixer`, `Mind Shuffle / 2-1-6 Sigh`), and a subtle `Switch to Full Studio` exit.
  - Built `WeeklyStorySummary` (`sleep-metrics.ts`) + `WeeklyStoryCard.tsx` (Gentler-Streak-style narrative card inside `InsightsView` with modal preview and 1-tap crisp SVG & 2x PNG export in both Dark Obsidian & Warm Paper Light, ZH & EN).
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (18 routes, exit 0), `node scripts/verify-api.mjs` (**15/15** suites passed), `VERCEL=1` simulation (`/?density=zen` & `/?density=studio`), and headless Playwright QA (`390×844` `zh/dark` Zen & `en/warm-light` Studio + Weekly Story modal, **0** console errors, **0** horizontal overflow).

## `v1.0.0` — SJTU Canvas API Token Sync, Stateless CORS Proxy & `.ics` Fallback (`2026-12-05 02:27 +08:00`)
- **User Feature Request & Research Basis:** Incorporates direct SJTU Canvas (`https://oc.sjtu.edu.cn`) personal access token synchronization modeled after Dela's architecture, eliminating manual copy-paste while remaining 100% browser-local and zero-OAuth.
- **Summary:**
  - Added stateless SJTU Canvas client `web/src/lib/canvas-api.ts` (SSRF-locked to `oc.sjtu.edu.cn`, `Authorization: Bearer <token>`, `per_page=50` RFC 5988 `Link` `rel="next"` pagination, `/courses`, `/users/self/todo`, `/planner/items`, `/users/self/upcoming_events`, `/calendar_events`, and per-course `401`/`403` archive skip tolerance).
  - Updated `POST /api/canvas/sync` and `Store.replaceCanvasApiData()` to sync real Canvas tasks, done/submitted state, 8 AM timetable lessons, and immediately re-slot DDLs into tomorrow's 24h peak-energy Day Planner (`plannerBlocks`), preserving any already-parked DDLs.
  - **Strict Local-Only Token Privacy:** Token stays strictly inside browser `localStorage` (`nh_sjtu_canvas_token`) via hydration-safe `useSyncExternalStore` in `ConnectView.tsx`, passed transiently via `x-canvas-token` header and NEVER written to `UserProfile`, `store.json`, KV, cookies, or logs.
  - Kept `.ics Feed` fallback & 8 AM timetable supplement prominently highlighted on overseas-node `502` / `fallbackSuggested: "ics"` responses, and kept default 7-day demo showcase unaffected when no token is configured.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (18 routes, exit 0), `node scripts/verify-api.mjs` (**16/16** suites passed including mock Canvas HTTP server pagination, `401` skip, and zero-token-persistence disk audit), `VERCEL=1` checks, and live Playwright end-to-end token sync UI test (**0** console errors, **0** overflow).

## `v1.1.0` — Campus Ecosystem & Resilience: Finals Survival Mode, Daylight/Dim-Light Zeitgeber & SJTU Dorm Pact (`2026-12-05 02:37 +08:00`)
- **Research Basis:** `docs/18-deep-exploration-wave3.md` §1–§3 (Anchor Sleep 4.5h/6.0h + prophylactic napping during finals week, ipRGC 10m morning outdoor daylight phase anchor + 90m pre-melatonin dim-light cue, and dyadic dorm co-living friction reduction).
- **Summary:**
  - Added **Finals Survival Mode (`finalsMode` + `finalsAnchorHours: 4.5 | 6.0`)** in `UserProfile`, `computeNapPlan()` prophylactic nap shift, calm amber Anchor Sleep banner in `TodayView.tsx`, and zero-guilt copy.
  - Added **Morning Daylight & Dim-Light Zeitgeber**: 1-tap `☀️ 10m Outdoor Daylight` chip (`TodayView` + `MorningSheet` `"morning_daylight"` tag) driving streak & `tagDiscoveries` correlation, plus 90m pre-sleep Dim-Light cue inside `EnergyCurveHero.tsx`.
  - Added **Dorm Quiet Mode (`dormQuietMode`) & Shareable SJTU Dorm Pact (`DormPactSheet.tsx`)**: headphone/earplug wind-down adaptation across `BedtimeZenView` & `SoundMixer`, plus a 4-rule non-confrontational bilingual Dorm Pact builder ready for 1-tap WeChat group sharing.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (18 routes, exit 0), `node scripts/verify-api.mjs` (**17/17** suites passed including Suite 17), `VERCEL=1` checks, and live Playwright QA (`390×844` `en/warm-light` Finals banner, Daylight toggle, Dorm Pact Copy + Escape close, **0** console errors, **0** overflow).

## `v1.2.0` — Deterministic Personal Sleep Coach, JSON Backup/Restore & `ios-kit` Shortcuts v2 (`2026-12-05 02:45 +08:00`)
- **Research Basis:** `docs/18-deep-exploration-wave3.md` §4–§5 (zero-API-key grounded sleep Q&A citing live student telemetry, lossless schema-validated JSON backup/restore across phone swaps/cookie clears, and 2-second iOS automation).
- **Summary:**
  - Built `web/src/lib/sleep-coach.ts` + `POST /api/coach/ask` + `CoachSheet.tsx`: 6 quick-ask student Q&A chips + custom bilingual question classifier citing live `sleepDebtHours`, 5h caffeine residual, HRV/symptom radar, social jetlag, tomorrow's classes & `finalsMode`, with 1-tap `suggestedAction` jumps into Recovery / Nap / Ritual / Caffeine / Planner / Finals Mode.
  - Built `GET /api/export/backup` (token redacted by default, zero Canvas token) & `POST /api/import/backup` (`merge` / `replace` with strict schema validation and active `nh_uid`/`shortcutToken` preservation) + UI in `ConnectView.tsx`.
  - Updated `docs/08-iphone-shortcuts-and-canvas-guide.md` and `ios-kit/test-shortcut-webhook.sh` with **Shortcut #3 (`Bedtime Auto-Dim & Zen Launch` -> `/?density=zen`)** and **Shortcut #4 (`2s 1-Tap Caffeine Quick Log` -> `POST /api/caffeine?uid=...`)**.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (21 routes, exit 0), `node scripts/verify-api.mjs` (**18/18** suites passed), `bash ios-kit/test-shortcut-webhook.sh` (**7/7** live checks passed), `VERCEL=1` checks, and live Playwright QA (`390×844` `en/warm-light` Coach data citation + Backup UI, **0** console errors, **0** overflow).

## `v1.3.0` — Optional `?pilot=1` Validated Battery & 4-Matrix A11y / Escape-to-Close Polish (`2026-12-05 02:53 +08:00`)
- **Research Basis:** `docs/06-pilot-validation-kit.md` §(b) & `docs/18-deep-exploration-wave3.md` §6 (Day 0/18/28 `BPS-9 / WSPS-6 / ISI-3` validated campus pilot instruments strictly isolated behind `?pilot=1` + WCAG AA keyboard/dialog accessibility).
- **Summary:**
  - Built `web/src/lib/pilot-battery.ts` + `GET/POST /api/pilot/survey` with reverse-scoring (`BPS-9` indices `1,2,6,8`; `WSPS-6` indices `1,5`), informed consent gate, baseline-vs-Day28 `latestDelta`, and `[Pilot Surveys]` parity inside `GET /api/export/pilot-data`.
  - Built `PilotBatterySheet.tsx` hidden from default users unless `?pilot=1` or explicit study mode toggle inside `ConnectView.tsx`.
  - Completed full keyboard/dialog accessibility audit: `role="dialog"`, `aria-modal="true"`, `Escape`-to-close across all sheets (`SheetShell`, `RitualSheet`, `WeeklyStoryCard`), and crisp `:focus-visible` amber outlines in `globals.css`.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (22 routes, exit 0), `node scripts/verify-api.mjs` (**19/19** suites passed), `VERCEL=1` checks, and 4-matrix Playwright QA (`390×844` & `1280×800` × `zh/dark` & `en/warm-light` × `Studio` & `Zen` + `?pilot=1` submit & Escape close, **0** console errors, **0** overflow).

## `v1.4.0` — 45s Body Clock Quiz & Circadian Meal/Exercise Timing Windows (`2026-12-05 03:01 +08:00`)
- **Research Basis:** `docs/19-deep-exploration-wave4.md` §1 (Adan & Almirall 5-item circadian quiz + Roenneberg midpoint shift + exercise/meal phase-response cutoffs).
- **Summary:**
  - Built `web/src/lib/chronotype.ts` (`CHRONOTYPE_QUIZ_ITEMS`, `scoreChronotypeQuiz` producing `score 4..25`, `chronotypeShiftMin -60..+75`) dynamically shifting the 24h Borbély energy curve and `melatoninWindow` inside `sleep-metrics.ts`.
  - Computed `CircadianLifestyleWindows` (`bestWorkoutWindow`, `lateWorkoutCutoff`, `heavyMealCutoff`, bilingual plain-language tips) and surfaced 2 quiet timing pills right below `EnergyCurveHero.tsx`.
  - Built `ChronotypeQuizSheet.tsx` (accessible `SheetShell` dialog, optional target-bedtime sync) launched from `EnergyCurveHero` & `ConnectView`.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (22 routes, exit 0), `node scripts/verify-api.mjs` (**20/20** suites passed including Suite 20), `VERCEL=1` checks, and live Playwright QA (`en/warm-light` `390×844` timing pills + quiz dialog, **0** console errors, **0** overflow).

## `v1.5.0` — 14-Day DDL Sleep Risk Heatmap & Sleep Banking Planner (`2026-12-05 03:10 +08:00`)
- **Research Basis:** `docs/19-deep-exploration-wave4.md` §2 (Walter Reed `Rupp et al., 2009` Sleep Banking — pre-loading +30–45m sleep 2–6 days ahead of clustered exam/DDL crunch windows).
- **Summary:**
  - Built `web/src/lib/semester-radar.ts` computing `fourteenDayHeatmap` (`14` days `calm`/`busy`/`crunch_ahead` from open DDLs, spillover, and 8 AM density) and triggering `sleepBanking` (`+30m`/`+45m` extra rest nudge).
  - Built `SemesterHeatmapCard.tsx` (interactive `2×7` mobile-fit tile grid using calm amber/dusk tones, zero `#EF4444`, tapping any day reveals tasks & jumps to Tomorrow Planner) + compact 1-line Sleep Banking nudge in `TodayView.tsx`.
  - Fixed `390px` horizontal overflow across all Bento `<section>` cards in `InsightsView.tsx` (`min-w-0 overflow-hidden`).
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (22 routes, exit 0), `node scripts/verify-api.mjs` (**21/21** suites passed), `VERCEL=1` checks, and Playwright mobile QA (`zh/dark` & `en/warm-light` `390×844` `Today` + `Insights`, **0** console errors, **0** overflow).

## `v1.6.0` — Sequential 3-Step Bedtime Flow Builder & 1-Tap Canvas Refresh (`2026-12-05 03:17 +08:00`)
- **Research Basis:** `docs/19-deep-exploration-wave4.md` §3 (implementation chaining without midnight decision fatigue; keeping `Bedtime Zen` strictly `<= 3` controls while letting each student customize their 3-step bedtime ritual).
- **Summary:**
  - Added `web/src/lib/bedtime-flow.ts` (`BEDTIME_FLOW_CATALOG`: `park_ddl`, `me_time`, `sound_mixer`, `sigh_breath`, `mind_shuffle`, `dim_lights`), strict `1..3` unique validation in `POST /api/profile`, and dynamic checklist injection into `GET /api/calendar/winddown.ics` (plus `finalsMode` anchor notes).
  - Upgraded `BedtimeZenView.tsx` to execute the user's chosen 1–3 steps sequentially with progress dots (`<= 3` primary interactive buttons), added `"自定义我的睡前 3 步"` selector in `ConnectView.tsx`, and added hydration-safe 1-tap `↻ Sync` Canvas refresh button on `TodayView.tsx` when browser `localStorage` holds `nh_sjtu_canvas_token` or `.ics` URL is configured.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (22 routes, exit 0), `node scripts/verify-api.mjs` (**22/22** suites passed), `VERCEL=1` checks (`winddown.ics` + `?density=zen`), and Playwright QA (Zen 3-step advance + 0 console errors + 0 overflow).

## `v1.7.0` — 7d vs 14d Baseline-vs-Now Progress Delta Lens (`2026-12-05 03:24 +08:00`)
- **Research Basis:** `docs/19-deep-exploration-wave4.md` §4 (non-punitive momentum tracking comparing early-window vs recent-window check-ins).
- **Summary:**
  - Added `ProgressDeltaSummary` & `computeProgressDelta(snapshot, 7 | 14, now)` inside `web/src/lib/sleep-metrics.ts`, exposing `progressDelta7d` and `progressDelta14d` on `InsightsAnalytics` (earliest vs latest half comparison for bedtime shift, nightly sleep gain, and consistency lift, with compassionate zero-shame copy during finals/crunch spikes).
  - Built `ProgressDeltaCard.tsx` inside `InsightsView.tsx` with a crisp `近 7 天 | 近 14 天` (`7D | 14D`) switcher and calm sage/amber/dusk metric tiles.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (22 routes, exit 0), `node scripts/verify-api.mjs` (**23/23** suites passed), `VERCEL=1` checks, and Playwright mobile QA (`en/warm-light` `390×844` `Insights` `14D` toggle, **0** console errors, **0** overflow).

## `v1.8.0` — Live Smart Power Nap & Coffee Nap Timer (`2026-12-05 03:33 +08:00`)
- **Research Basis:** `docs/19b-deep-exploration-wave5.md` §1 (NASA 26m power nap alertness lift, 90m full-cycle deep recovery, and Reyner & Horne 20m Coffee Nap adenosine synergy with pre-15:30 caffeine cutoff guard).
- **Summary:**
  - Added `NapLogEntry` & `POST/GET /api/nap/complete` validating `20m / 26m / 90m` naps, automatically tagging `"afternoon_nap"`, appending `100mg` caffeine when `coffeeNapUsed` is true, lifting `14:00–17:00` alertness on `energyCurve` (`+8..+14` pts), and trimming `sleepDebtHours` proportionally.
  - Built `NapTimerSheet.tsx` launched directly from `#smart-nap-strip` in `TodayView.tsx`: circular SVG timer, pre-15:30 Shanghai Coffee Nap guard, procedural `playSoftChime()` (switching to calm visual pulse under `dormQuietMode`), and 1-tap `Log Completed Nap`.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (23 routes, exit 0), `node scripts/verify-api.mjs` (**24/24** suites passed), `VERCEL=1` checks, and live Playwright QA (`en/warm-light` `390×844` Nap Timer flow, **0** console errors, **0** overflow).

## `v1.9.0` — Privacy-Safe "Tonight Docked" Closure Poster, Cookie-Safe `sw.js` v2 & `ios-kit/doctor.sh` (`2026-12-05 03:38 +08:00`)
- **Research Basis:** `docs/19b-deep-exploration-wave5.md` §2 (non-judgmental evening closure reward without streak counts/private DDL exposure + eliminating multi-user SSR cookie caching risk in `sw.js`).
- **Summary:**
  - Built `posterUtils.ts` (shared clean SVG/Canvas PNG poster helpers across `WeeklyStoryCard.tsx` & `TonightDockedCard.tsx`) and `TonightDockedCard.tsx` accessible from `BedtimeZenView` & `RitualSheet` post-seal confirmation (exporting clean SVG & 2x PNG showing parked count, sleep window, and calm closing line — strictly zero streaks, scores, or private DDL titles).
  - Upgraded `web/public/sw.js` to `night-harbor-v2` (never caches `/api/*` or personalized SSR `navigate` HTML across `nh_locale`/`nh_theme`/`nh_density` switches; caches static immutable assets + serves calming offline fallback).
  - Added read-only `GET /api/health` (`web/src/app/api/health/route.ts`) & executable Mac+iPhone diagnostic `ios-kit/doctor.sh` (read-only `?mode=ro` Dela check + `bash -n` + LAN IP + `/api/health` probe).
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (24 routes, exit 0), `node scripts/verify-api.mjs` (**25/25** suites passed), `bash ios-kit/doctor.sh` (`errors=0`), `VERCEL=1` checks, and live Playwright QA (`en/warm-light` `390×844` Zen Closure Card, `leaksPrivateTitle: false`, Escape close, **0** console errors, **0** overflow).

## `v2.0.0` — Capstone 3-Tier Information Architecture & Progressive Disclosure Polish (`2026-12-05 03:54 +08:00`)
- **Research Basis:** `docs/19b-deep-exploration-wave5.md` §3 (eliminating `Today` surface clutter across 16 incremental releases while preserving 100% capability access within 1–2 taps).
- **Summary:**
  - Built **`ToolkitSheet.tsx`** (Tier 2 `"校园与作息工具箱" / "Campus & Rhythm Toolkit"`): cleanly houses Finals Mode (`4.5h/6.0h` anchor), 45s Body Clock Check launcher, SJTU Dorm Pact & Dorm Quiet Mode toggle, 3-Step Bedtime Flow Builder (`BedtimeFlowSelector`), and Quick Switch to `Bedtime Zen`.
  - Decluttered **`TodayView.tsx`** (Tier 1 Primary Canvas): serene left/right layout keeping 24h Energy Curve, contextual alert banners (only when triggered), `#smart-nap-strip` (`Start Nap`), compact `10m Outdoor Daylight` + `+ Caffeine/Tea` pills, 3-tile Status Strip, 4 Core Action Cards, `Ask Sleep Coach`, and `Campus Toolkit`.
  - Fixed 3 real `390px` mobile visual QA catches: compact `Harbor`/`夜泊` mobile header brand (zero truncation), responsive `WeeklyStoryCard` full-width header wrapping on mobile, and `"Tmrw"` compact tile label in `SemesterHeatmapCard`.
  - Fixed `ios-kit/test-shortcut-webhook.sh` `[1/7]–[5/7]` `?uid=` visitor routing under `VERCEL=1`; bumped `/api/health` to `version: "2.0.0"`.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (24 routes / 23 static pages, exit 0), `node scripts/verify-api.mjs` (**25/25** suites passed), `bash ios-kit/doctor.sh` (`errors=0`), `bash ios-kit/test-shortcut-webhook.sh` (**7/7** live `VERCEL=1` checks passed), 4-matrix Playwright QA (**0** console errors, **0** overflow), and live Browser Subagent Dark/Warm-Light visual inspection (`final_step_131.png`).

## `v2.1.0` — 30-Second Interactive Campus Onboarding & Weekly Markdown Journal Export (`2026-12-05 04:00 +08:00`)
- **Summary:**
  - Built `GET /api/export/weekly-markdown` (bilingual Obsidian/Notion-ready Markdown weekly sleep journal summarizing 7d protected hours, bedtime shift, progress delta, cause attribution, Habit Lab discovery, and 14d Sleep Banking horizon — zero tokens, zero private DDL titles, zero banned jargon; supports `?download=1`).
  - Built `WelcomeGuideSheet.tsx` (3-step interactive onboarding tour with quick jump actions, strictly user-triggered from `ToolkitSheet.tsx` & `ConnectView.tsx` so initial SSR stays zero-interruption) and wired `Copy Markdown` + `Download .md` inside `WeeklyStoryCard.tsx`.
  - Bumped `GET /api/health` to `version: "2.1.0"`.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (25 routes / 23 static pages, exit 0), `node scripts/verify-api.mjs` (**26/26** suites passed including Suite 26), `VERCEL=1` checks, and live Playwright QA (`noAutoDialog: true`, `hasGuideContent: true`, `hasMarkdownExport: true`, **0** console errors, **0** overflow).

## `v2.2.0` — Brand-New Real-User Empty-State Hardening, `@media print` & WCAG AA Contrast (`2026-12-05 04:08 +08:00`)
- **Summary:**
  - Hardened zero-log code paths after `POST /api/demo { action: "clear" }` across `sleep-coach.ts` (explicit zero-log baseline framing for `early_class_ddl_unfinished`, `weekend_sleep_in`, `tired_despite_sleep`), `SleepDebtChart.tsx` (dashed sage target SVG baseline + inviting callout), `TodayView.tsx`, `InsightsView.tsx`, `WeeklyStoryCard.tsx`, `CauseBreakdownCard.tsx`, and `WeekendDriftCard.tsx`.
  - Added `@media print` Warm Paper print styles in `web/src/app/globals.css` (hides fixed nav/backdrop glow, clean `break-inside: avoid` cards).
  - Verified WCAG AA/AAA text contrast ratios across both Dark Obsidian (`16.86:1` primary, `8.21:1` secondary) and Warm Paper Light (`15.96:1` primary, `6.80:1` secondary).
  - Bumped `GET /api/health` to `version: "2.2.0"`.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (25 routes / 23 static pages, exit 0), `node scripts/verify-api.mjs` (**27/27** suites passed including Suite 27 Clear-Demo invariants), `VERCEL=1` checks, and live Playwright Clear-Demo walkthrough (`errs: []`, `badTokens: []`, `0px` overflow).

## `v2.3.0` — Desktop Keyboard Navigation, 1-Tap Print/PDF Weekly Report & Full Lifecycle E2E (`2026-12-05 04:11 +08:00`)
- **Summary:**
  - Added guarded desktop keyboard shortcuts (`1` Today, `2` Insights, `3` Connect, `Z` Studio↔Zen, `T` Campus Toolkit, `Esc` close dialog — disabled inside inputs/modifiers/open dialogs) + `hidden sm:flex` shortcut hint in `ToolkitSheet.tsx`.
  - Added 1-tap `Print / PDF` (`window.print()`) trigger inside `WeeklyStoryCard.tsx` backed by `@media print` styling.
  - Added **Suite 28** in `web/scripts/verify-api.mjs` verifying a complete end-to-end student day lifecycle (`clear` -> `profile` -> `morning` -> `caffeine` -> `nap` -> `deadline` -> `planner` -> `evening` -> `experiment` -> `coach` -> `weekly-markdown` -> `export/backup` -> `clear` -> `import/backup replace` lossless roundtrip) + bumped `/api/health` to `2.3.0`.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (25 routes / 23 static pages, exit 0), `node scripts/verify-api.mjs` (**28/28** suites passed), `VERCEL=1` checks, and desktop `1280×800` Playwright QA (`key2Insights: true`, `hasPrintBtn: true`, `keyTToolkit: true`, `keyZZen: true`, **0** console errors, **0** overflow).

## `v2.4.0` — Safe 1-Tap SJTU Canvas Token Dry-Run Connectivity Test & Master Chronicle (`2026-12-05 04:16 +08:00`)
- **Summary:**
  - Added non-destructive `dryRun?: boolean` mode to `POST /api/canvas/sync` (`canvas_api`), verifying `Authorization: Bearer <token>` against `oc.sjtu.edu.cn` and counting active courses/tasks/archived skips **without** mutating store or clearing demo showcase data (`isDemoMode === true` preserved).
  - Added `"仅测试连通性"` / `"Test Token"` button in `ConnectView.tsx` displaying live dry-run preview counts right before committing a sync.
  - Authored comprehensive Master Chronicle [`docs/20-product-evolution-chronicle.md`](./20-product-evolution-chronicle.md) summarizing the full 21-tag evolution arc (`v0.4.0` → `v2.4.0`).
  - Bumped `GET /api/health` to `version: "2.4.0"`.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (25 routes / 23 static pages, exit 0), `node scripts/verify-api.mjs` (**29/29** suites passed including Suite 29), `bash ios-kit/doctor.sh` (`errors=0`), `bash ios-kit/test-shortcut-webhook.sh` (**7/7** live `VERCEL=1` checks), `VERCEL=1` checks, and live Playwright dry-run test (`dryRunPreviewShown: true`, **0** console errors, **0** overflow).

## `v2.5.0` — 1-Tap Classmate Showcase & WeChat Share Card + Suite 30 PWA/SSR Gate (`2026-12-05 04:26 +08:00`)
- **Summary:**
  - Built `ShareAppSheet.tsx` (`"分享给同学 / 手机直达" / "Share & Open on iPhone"`, hydration-safe `useSyncExternalStore` origin) with 3 1-tap copyable links (`Classmate Demo`, `Bedtime Zen /?density=zen`, `Campus Pilot /?pilot=1`) and a 1-tap WeChat Showcase Pitch card wired into `ToolkitSheet.tsx` and `ConnectView.tsx`.
  - Added **Suite 30** in `web/scripts/verify-api.mjs` validating `/api/health` (`version: "2.5.0"`, `suitesCount: 30`), `/manifest.webmanifest` (`display: "standalone"`), and multi-mode SSR (`/?density=zen`, `/?density=studio`, `/?pilot=1`).
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (25 routes / 23 static pages, exit 0), `node scripts/verify-api.mjs` (**30/30** suites passed), `bash ios-kit/doctor.sh` (`errors=0`), `bash ios-kit/test-shortcut-webhook.sh` (**7/7** live `VERCEL=1`), `VERCEL=1` checks, and live Browser Subagent screenshot verification (`final_step_153.png`: `"Harbor"` header brand, full-width `WeeklyStoryCard` header, `"Tmrw"` heatmap tile, `ShareAppSheet` Escape close — all PASS).

---

## `v2.6.0` — 晚安小记 `/sleep` 极简无 AI 感移动端底座与多源 DDL/穿戴同步 (`2026-12-06 16:27 +08:00`)
- **Git Commit:** `c268e0a` (29 files changed, `+5,615` insertions)
- **Motivation:** Keep Night Harbor (`v2.5.0`, `/`) completely intact while launching a distraction-free, zero-AI-jargon mobile companion at `/sleep` tailored for exhausted students after midnight.
- **Summary:**
  - Built 3-screen mobile architecture under `web/src/app/sleep/` & `web/src/components/sleep-app/` (`TonightHomeView`, `SleepCalendarView`, `DdlTodoView`, `SleepAppShell`, `SplashCalendarGate`, `NotificationFlowDrawer`, `ImportDdlModal`, `SettingsSheet`) plus host-based redirect in `web/src/app/page.tsx` for `sjtu-sleep-app.*` / `wanan-sjtu.*` and `deploy-sleep-app.sh`.
  - Built core domain engine under `web/src/lib/sleep-app/` (`types.ts`, `seed.ts`, `store.ts`, `copy-engine.ts`, `connectors.ts`, `validation.ts`): 4 daily gentle notification stages (`05:00-08:59`, `09:00-11:59`, `12:00-21:29`, `21:30-04:59`), zero-typing 1-line preset micro-actions (4 common stay-up reasons x 3 presets each = 12 defaults, customizable up to 8 per reason), and fixed non-shaming fallback copy (`"我们又积累了一次经验"`).
  - Added 9 isolated API routes under `web/src/app/api/sleep-app/` (`state`, `plan`, `winddown`, `ddl`, `ddl/import`, `wearables/ingest`, `settings`, `push/alarm.ics`, `push/test`) supporting Canvas `.ics`, Xiaomi/Apple/Huawei DDL & wearable sync, cross-device `.ics` bedtime alarms, and Nav Scheme A/B toggle.
- **Verification:** Created `web/scripts/verify-sleep-app.mjs` (**5/5** suites passed); legacy `verify-api.mjs` (**30/30**) untouched.

## `v2.7.0` — 抗心理逆反（Anti-Reactance）留存升级与独立域名上线 (`2026-12-06 18:09 +08:00`)
- **Git Commit:** `7f32a8b` (14 files changed, `+531 / -55`)
- **Summary:**
  - **Smart Daily Splash Gate:** Added `sleep_app_splash_date` SSR cookie check (`web/src/app/sleep/page.tsx`, `SplashCalendarGate.tsx`) so the opening calendar shows once per sleep day instead of interrupting every refresh.
  - **3-State Calendar & Effort Credit:** Updated `SleepCalendarView.tsx` to distinguish early sleep, late sleep with completed wind-down micro-action (warm amber with sage ring), and logged experience nights.
  - **10-Minute Snooze & Adaptive Blocker:** Extended `POST /api/sleep-app/winddown` and `NotificationFlowDrawer.tsx` with a gentle 10-minute snooze buffer and real blocker attribution (`BLOCKER_TO_REASON_MAP` adapts next-day preset suggestions).
  - **Upstash Redis Persistence & Clean-Start:** Added dual-mode `store.ts` supporting `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` on Vercel (atomic local JSON fallback locally) plus 1-tap demo clear/restore in `SettingsSheet.tsx`. Deployed publicly to https://sjtu-sleep-app.vercel.app .
- **Verification:** `verify-sleep-app.mjs` expanded to **6/6** suites passed; legacy `verify-api.mjs` (**30/30**) green.

## `v2.8.0` — Waves 1-2 心理学机制与 18 款跨行业软件闭环深研 (`2026-12-07 ~ 2026-12-08`)
- **Deliverables (1,309 lines, zero code mutation):**
  - [`docs/SLEEP_PSYCHOLOGY_LOOP_ATLAS.md`](./SLEEP_PSYCHOLOGY_LOOP_ATLAS.md) (562 lines): Analyzed 5 neurobiological/psychological reasons early sleep fights human nature, dissected 18 cross-industry apps, and identified 5 gaps in `/sleep`.
  - [`docs/ANTI_WILLPOWER_CRITIQUE.md`](./ANTI_WILLPOWER_CRITIQUE.md) (246 lines): Pinpointed 4 friction points at `00:15`, locked 6 anti-bloat guardrails (no childish pets, coins, dorm leaderboards, hard app locks, AI lecturing, or >3 screens), and specified TypeScript contracts.
  - [`docs/LONG_TERM_ACCEPTANCE_PLAYBOOK.md`](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md) (501 lines): Built D1/D7/D30 acceptance matrix across 8 groups / 12 apps (without fabricating undisclosed retention rates), designed the 3-stage voluntary acceptance flywheel, and delivered the ready-to-run 7-day campus trial & interview sheet (`M1-M5`, `Q1-Q5`, `Go / Fix / Pivot` gate).
- **Verification:** Static validation passed on all 3 documents; **0** `U+00B7` middle dots; legacy codebase untouched.

## `v2.9.0` — Wave 3 `psych-loop-v4`: 四大顺人性闭环与 6 项盲审缺陷清零 (`2026-12-08`)
- **Release Ref / Audit:** Ref commits `b8517a1` / `4647af5` / `e1b277b`; Independent final audit **96/100 (`strong`)**
- **Summary:**
  - Built `web/src/lib/sleep-app/psychology-loop.ts` implementing **Asia/Shanghai `05:00` sleep-cycle rollover** (`getSleepCycleDateStr`), **4 preset cross-night "Morning Delight Capsules"** (capsules saved at `01:30` stay in tonight until `04:59` and automatically carry over to morning unseal at `05:00`+), **Adaptive Gentle Sleep Window** (shifts 15-20 min earlier from recent 5-night median bedtime), and **Honest Personal Body-Feel Proof** (requires `>= 6` rated nights AND `>= 2` nights in each comparison group before showing percentages).
  - Updated `winddown/route.ts` & `NotificationFlowDrawer.tsx` with **persisted 20-min guilt-free play allowance** (`leisureAllowanceUntil`, resumes accurately after closing/reopening drawer) and a **complete, un-truncated 15s `4-4-7` slow breathing cycle** (always skippable, never locks phone).
  - Updated `seed.ts` to generate 8 real consecutive nights crossing month/year boundaries cleanly (always yields 7 rated nights: 4 early + 3 baseline + 1 latest unrated night) and added `revenge_play` (`"就想再多玩一会儿"`) blocker.
  - Cleared all **6 blind-audit defects (3 P1 + 3 P2)**: removed all residual red cells & shame copy from `SplashCalendarGate.tsx` (zero `#EF4444` across all screens), fixed post-midnight capsule rollover, restored `>=6` & `>=2/group` statistical gate, eliminated breathing truncation, persisted countdown timers, auto-softened legacy regret copy & expired snooze bars in `store.ts`, and returned HTTP `400` on banned terms / `U+00B7` in `validation.ts`.
- **Verification:** `tsc` / `pnpm lint` / `pnpm build` exit 0; `verify-sleep-app.mjs` expanded to **10/10** suites passed; legacy `verify-api.mjs` **30/30** passed; **0** `U+00B7` across target files.

## `v3.0.0` — Wave 4 `android-trial-v5`: 安卓双通道试用交付与云端自动编签 (`2026-12-08`)
- **Release Ref / Audit:** Ref commit `f6f861d`; Android APK `v1.3.0` (`versionCode 103`, `com.sjtu.wananxiaoji`); Independent final audit **96/100 (`strong`)**
- **Summary:**
  - Created zero-dependency native Android WebView wrapper under `android-app/` (15 pure UTF-8 text files, zero committed binaries, ~25 KB signed APK, `minSdk 24` / `targetSdk 34`, pure XML vector adaptive icons). Requests **only 2 permissions**: `INTERNET` and `ACCESS_NETWORK_STATE`. Includes `CookieManager.flush()` on background, safe external handoff for `.ics` / `bark://` / `ntfy://` / `mailto:`, and a warm offline fallback page with built-in 15s `4-4-7` breathing.
  - Added `.github/workflows/build-android-apk.yml` (`JDK 17 + Gradle 8.7 + AGP 8.5.2`) for automated cloud build, `zipalign`, signing (`ephemeral-trial` fallback or fixed `ANDROID_KEYSTORE_*` Secrets), `apksigner` verification, `SHA-256` output, and publishing `wanan-xiaoji.apk` to `android-latest` Release.
  - Added `web/src/lib/sleep-app/android-release.ts`, `GET /api/sleep-app/android-apk` (`302` direct redirect with `no-store`; `?meta=1` returns JSON), `AndroidInstallSheet.tsx` (top-bar button auto-hidden inside APK/standalone, `?install=android` auto-open, WeChat/QQ guidance & 1-tap share copy), 3 dynamic TSX PNG icon routes (`icon-192` / `icon-512` / `icon-maskable-512` with `62.9%` safe-zone span), and isolated network-first `web/public/sleep-sw.js` (never caches `/api/*`).
  - Published [`docs/ANDROID_TRIAL_GUIDE.md`](./ANDROID_TRIAL_GUIDE.md) and closed 2 minor Wave 3 follow-ups (`SettingsSheet` `400` error feedback & `reasonPresets` guardrail check in `settings/route.ts`).
- **Verification:** `tsc` / `pnpm lint` / `pnpm build` exit 0; `verify-sleep-app.mjs` **12/12** (incl. real PNG magic byte & SW checks); legacy `verify-api.mjs` **30/30**; 9/9 Android XML & workflow bash syntax checks passed; **0** `U+00B7`.

## `v3.1.0` — Wave 5 `tactile-ux-v6` + Wave 6 P2 收口: 全链路触感微交互与安卓原生桥接 (`2026-12-08`)
- **Audit / Status:** Independent final audit **95/100 (`strong`)** + 3 Web P2 polish items cleared in Wave 6 (`l1-w6-p2-polish`, `tsc` + `pnpm lint` exit 0); documented in [`docs/21-wanan-xiaoji-iteration-chronicle.md`](./21-wanan-xiaoji-iteration-chronicle.md) & [`docs/TEAM_PROGRESS_OVERVIEW.md`](./TEAM_PROGRESS_OVERVIEW.md)
- **Summary:**
  - **Web Tactile Layer:** Added `web/src/lib/sleep-app/haptics.ts` (`WananNativeBridge` + `navigator.vibrate` fallback, `prefers-reduced-motion` aware) and isolated `web/src/app/sleep/tactile.css` (zero edits to legacy `globals.css`).
  - **Navigation, Gestures & Sheets:** Built `TactileSheetFrame.tsx` (pull-down `>72px` to dismiss) across all 4 drawers (`NotificationFlowDrawer`, `SettingsSheet`, `ImportDdlModal`, `AndroidInstallSheet`). Upgraded `SleepAppShell.tsx` with axis-locked damped swipe navigation, left/right arrow keys, persistent 3-segment capsule bottom dock (`今晚` / `日历` / `待办`), `<16ms` optimistic UI updates with automatic error rollback + toast feedback, and `window.__wananHandleBack()` hook.
  - **Breathing & View Polish:** Upgraded Stage 4 15s `4-4-7` breathing to `100ms` smooth dual-ring animation with continuous progress bar and 1-tap wrap-up; added `150ms` splash fade-out and calendar "back to recent" quick action.
  - **Android Native Bridge (`MainActivity.java`):** Registered `WananNativeBridge` as `window.WananNative` (host-checked against `sjtu-sleep-app.vercel.app`, safely removed in `onDestroy()`): zero-extra-permission `hapticTick(kind)` via `View.performHapticFeedback(..., 0)` with `45ms` `CLOCK_TICK` dedup (still zero `VIBRATE` permission), `setTheme(isNight)` syncing status/navigation bar colors & icon contrast across API 24-35 (`0xFFFAF9F5` / `0xFF131519`), and smart `onBackPressed()` (`__wananHandleBack()` -> `webView.canGoBack()` -> `1800ms` double-back exit confirmation).
  - **Wave 6 P2 Polish & Team Docs:** Pinned top drag handle & close header via vertical flex layout with isolated scrollable body in `TactileSheetFrame.tsx` (drag state auto-resets on reopen), elevated toast layer from `z-40` to `z-[60]` above sheet overlay (`z-50`), added `shouldSnapBack` (`220ms` only on cancel, instant zero on page switch) and widened horizontal swipe start beyond plain buttons/links (`>= 10px` & `|dx| > |dy| * 1.25`, excluding inputs/editable/`data-no-page-swipe`) in `SleepAppShell.tsx`, plus full public repo portal rewrite (`README.md`, `docs/TEAM_PROGRESS_OVERVIEW.md`, `docs/21-wanan-xiaoji-iteration-chronicle.md`, `docs/ANDROID_TRIAL_GUIDE.md` §7, `docs/20`, `docs/evolution-log.md`).
- **Verification:** `tsc` / `pnpm lint` / `pnpm build` exit 0; `verify-sleep-app.mjs` **13/13** passed; legacy `verify-api.mjs` **30/30** passed; `390x844` mobile viewport verified (`0` console errors, `0` failed requests, `0px` horizontal overflow); **0** `U+00B7` middle dots; **0** `#EF4444` hits.

## `v3.2.0` — Wave 7 `micro-psych-bandit-v7`: `05:00` 切日全链路统一、DDL 暂存明早、Stage 1 在线 Contextual Bandit 与 Stage 2 反事实评估管线 (`2026-12-08`)
- **Index / Roadmap:** `#32 v3.2.0` | Based on [`docs/22-micro-psychology-and-model-roadmap.md`](./22-micro-psychology-and-model-roadmap.md); trial protocol in [`docs/23-campus-7day-trial-protocol.md`](./23-campus-7day-trial-protocol.md); offline evaluator in `scripts/stage2_offline_eval.py`.
- **Summary:**
  - **Full `05:00` Sleep-Cycle Unification:** Aligned `tonightPlan.date` in `store.ts` plus `winddown/route.ts` and `plan/route.ts` onto `Asia/Shanghai` `05:00` rollover (`getSleepCycleDateStr(now, 5)`), preventing `00:00 - 04:59` check-ins / `"我们又积累了一次经验"` logs from drifting to the next calendar day, while persisting `usedLeisure20mTonight` and `snoozeCountTonight`.
  - **One-Tap Urgent DDL Parking (`park_ddl`):** Added `parkedForMorningDate` / `parkedFromCycleDate` on `AppDdlItem`, `mode: "park_ddl"` in `POST /api/sleep-app/plan` (plus `ddl/route.ts` support), and morning wakeup resurfacing (`isMorningParkedReminder`) to offload Zeigarnik bedtime rumination without free-text journaling.
  - **Stage 1 Online Contextual Bandit & Silent Backoff:** Extended `web/src/lib/sleep-app/types.ts` with backward-compatible optional schemas (`MicroPsychPhaseId`, `NightCardArmId`, `BanditContextBucket`, `BanditDecisionLog`, `MicroPsychRoutingRecommendation`, `AnonymousResearchExportBundle`). Added pure-function engine exports in `psychology-loop.ts` (`extractZeroTypingFeatures`, `classifyMicroPsychPhase`, `evaluateMicroPsychRouting`, `ensureDecisionLogForRouting`, `settleBanditRewardsForDate`) running 3-bucket 4-arm Beta-Bernoulli Thompson Sampling (`gamma = 0.92` decay on observed counts, `epsilon_floor = 0.10`, same-cycle deterministic reuse, FIFO log cap). Added `mode: "log_micro_signal"` and delayed reward settlement on `record_morning_feel`, `silent_backoff` guard in `push/test/route.ts`, and `psychRouting` / `personalProofEcho` hooks in `copy-engine.ts`, `TonightHomeView.tsx`, `NotificationFlowDrawer.tsx`, and `SleepAppShell.tsx`.
  - **Zero-PII Research Export (`wanan-stage2-anon-v1`):** Added `GET /api/sleep-app/research-export` (`Cache-Control: no-store`, optional `?download=1` attachment `wanan-stage2-anon-<userHash>.json`) with salted `SHA-256` `anon_` hash and strict field allowlist stripping `displayName`, `barkUrl`, `ntfyTopic`, DDL titles/courses/URLs, and all free text (custom reasons collapse to `"custom_reason"`). Wired 1-tap export button (`导出匿名科研试用数据包（不含昵称与待办文字）`) into `SettingsSheet.tsx`.
  - **Stage 2 Offline Counterfactual Evaluation & 7-Day Trial Protocol:** Built zero-dependency pure Python 3 stdlib script `scripts/stage2_offline_eval.py` (optional auto-acceleration if `numpy`/`lightgbm`/`shap` present): recursive PII firewall, cross-fitted OPE (**IPS**, **SNIPS**, **truncated DR `w_max=10`**, **ESS**, **500x user-cluster Bootstrap 95% CI**) comparing static baseline vs Stage 1 TS vs L2 logistic Contextual Bandit, **4-state Markov + log-space EM HMM** (`S0-S3`) with first-late-night **48h gentle return & recovery rates**, **GroupKFold by `userHash`** feature attribution for `fresh` & `gentle_shift_win`, `--export-policy` JSON exporter (`wanan-stage2-policy-v1`), and built-in `--self-test` (24 students x 14 nights = 336 trajectories). Published [`docs/23-campus-7day-trial-protocol.md`](./23-campus-7day-trial-protocol.md) with 3 WeChat invitation templates, informed consent & allowlist table, Day 1 / Day 3-4 / Day 7 checklists + 3x 60s interview questions, and 1-command defense report SOP.
- **Verification:** Parallel Web engine (`l1-w7-psych-bandit-engine`) passed `tsc --noEmit`, `pnpm lint`, `pnpm build`, `verify-sleep-app.mjs` **15/15** (Suites 14-15 added), and legacy `verify-api.mjs` **30/30** (total **45/45**; `connectors.ts` untouched; 0 `U+00B7`). Stage 2 pipeline (`l1-w7-trial-and-stage2-pipeline`) passed `python3 -B -W error::ResourceWarning scripts/stage2_offline_eval.py --self-test` **11/11** (exit 0) plus disk `--input-dir` / dedup / `--export-policy` / PII exit-2 checks. Wave 7.1 independent re-audit (`l1-w7-re-censor`) passed at **96/100 (`strong`)** after clearing 1 P1 (non-wearable night-2+ morning feel missing `date`) and 3 P2 items; **0** `U+00B7` middle dots across all deliverables. Known limitation: reward settlement triggers on morning feel submit (no background cron auto-settle yet).

## `v3.3.0` — Wave 8 `offline-cn-apk-v8`: Android `v1.5.0` 国内离线优先统一版与统一 CI 打包 (`2026-12-08`)
- **Index / Android Release:** `#33 v3.3.0` | Android **`v1.5.0`** (`versionCode 105`, `minSdk 26` / Android 8.0+, package ID retained as `com.sjtu.wananxiaoji`) | Chronicle in [`docs/21-wanan-xiaoji-iteration-chronicle.md`](./21-wanan-xiaoji-iteration-chronicle.md) Chapter 8; trial guide in [`docs/ANDROID_TRIAL_GUIDE.md`](./ANDROID_TRIAL_GUIDE.md).
- **Motivation:** Early Android wrapper releases (`v1.0.0 - v1.3.0`, ~25-29 KB) depended on live access to `sjtu-sleep-app.vercel.app`, which suffers from network jitter in China and campus dorm night outages. Wave 8 merges the best ideas from classmate branch `1.4.0-cn` with mainline Wave 5-7 tactile bridge, `05:00` sleep-cycle engine, Stage 1 Bandit, and zero-PII export into one unified offline-first Android release built automatically in CI.
- **Summary:**
  - **Absorbed Classmate `1.4.0-cn` Architecture Advantages:**
    - Built-in offline React/Wave 7 SPA served via `appassets.androidplatform.net` + local API engine (eliminates `vercel.app` dependency in China; works without VPN, during dorm disconnects, and in flight mode).
    - SSRF-hardened `NativeHttp` for outbound sync requests while keeping **strictly 2 minimal permissions** (`INTERNET` and `ACCESS_NETWORK_STATE`).
    - Hardware-backed `AndroidKeyStore` AES-GCM `SecureStore` keeping Jianguoyun WebDAV app passwords and Xiaomi Health credentials encrypted on-device (never written to plaintext web storage or anonymous exports).
    - Conflict-safe **Jianguoyun WebDAV** backup & cross-device restore support.
    - Optional **Xiaomi Health (小米运动健康) cloud sleep 15-minute auto-sync**.
    - Native **`ACTION_CREATE_DOCUMENT`** system file picker (SAF) to export `.json` / `.ics` without requesting legacy external storage permissions.
  - **Fixed 3 Field-Tested Defects from `1.4.0-cn`:**
    1. Stopped kicking users to the static offline fallback page in flight mode / dorm disconnect when the bundled `appassets.androidplatform.net` SPA is available.
    2. Aligned Xiaomi cloud sleep date attribution to the **`05:00` `Asia/Shanghai`** sleep-cycle cutoff and wired Wave 7 `wanan-stage2-anon-v1` zero-PII research export + native `.json` saving.
    3. Restored Wave 5-6 `WananNativeBridge` zero-permission haptic vibration (`performHapticFeedback`), day/night system bar synchronization, smart back gesture (`__wananHandleBack()` + `1.8s` double-back exit), and removed **1** stray `U+00B7` character.
  - **Unified CI Build Pipeline (`.github/workflows/build-android-apk.yml`):** Automatically builds the latest React/Wave 7 offline SPA bundle on every `main` push (or `workflow_dispatch`), embeds it into `android-app`, and produces the aligned, signed, verified `wanan-xiaoji.apk` (`v1.5.0`, `versionCode 105`, `com.sjtu.wananxiaoji`) with `SHA-256` checksum on `android-latest` Release.
  - **Documentation Sync (`l1-w8-docs-sync`):** Updated `docs/21-wanan-xiaoji-iteration-chronicle.md`, `docs/ANDROID_TRIAL_GUIDE.md`, `docs/23-campus-7day-trial-protocol.md`, `docs/TEAM_PROGRESS_OVERVIEW.md`, `docs/evolution-log.md`, and `README.md`.
- **Verification / Status:** Wave 8.1 independent re-audit (`l1-w8-re-censor`) passed at **`96/100 (strong)`** (0 P0 / 0 P1) after clearing 2 P1 + 4 P2 items (including `Buffer`-free UTF-8 `ntfy` RFC 2047 encoding + Suite 16, doc/code alignment, `NativeHttp` traversal hardening, and `XiaomiConnection` CAS timestamp & dialog cleanup): `verify-sleep-app.mjs` **16/16**, legacy `verify-api.mjs` **30/30**, Stage 2 `--self-test` **11/11**, **0** `U+00B7` across all 89 changed files and bundled assets.

## `v3.4.0` — Wave 9 `w9-unified-campus-dual-apk`: 校园生态统一、睡眠心理学防打扰提醒与 Android `v1.7.0` 双包发布 (`2026-12-11`)
- **Index / Android Release:** `#34 v3.4.0` | Android **`v1.7.0`** (`versionCode 110`, `minSdk 26` / Android 8.0+, Dual-APK: `wanan-xiaoji.apk` `com.sjtu.wananxiaoji` + `wanan-xiaoji-cn.apk` `com.sjtu.wananxiaoji.cn`) | Collaborator credit: `yule-shi` (`1.6.3-cn`, commit `db5076227b`) | Chronicle in [`docs/21-wanan-xiaoji-iteration-chronicle.md`](./21-wanan-xiaoji-iteration-chronicle.md) Chapter 9; unification notice in [`android-cn/README.md`](../android-cn/README.md); trial guide in [`docs/ANDROID_TRIAL_GUIDE.md`](./ANDROID_TRIAL_GUIDE.md).
- **Motivation:** Collaborator `yule-shi` contributed `1.6.3-cn` (`db5076227b`) with read-only SJTU campus integrations (Study@SJTU early classes & exams, SJTU sports venue bookings, Chaoxing Learning tasks), local notifications, an `ImportReview` gate, disjoint todo sections, and a 4x2 desktop agenda widget. Wave 9 unifies these capabilities with mainline Wave 5-8 (airplane-mode offline SPA, warm/night tactile UI, `05:00` rollover, Nutstore WebDAV, Xiaomi Sleep sync, Stage 1 Bandit, zero-PII Stage 2 export) under one codebase with 6 major upgrades.
- **Summary (6 Major Upgrades):**
  1. **Dual-APK CI Build ("两个都有") on `releases/tag/android-latest`:** `.github/workflows/build-android-apk.yml` builds, verifies, and publishes both standard `wanan-xiaoji.apk` (`com.sjtu.wananxiaoji`, label `晚安小记`, Web proxy `/api/sleep-app/android-apk`) and CN `wanan-xiaoji-cn.apk` (`com.sjtu.wananxiaoji.cn`, label `晚安小记 国内版`, Web proxy `/api/sleep-app/android-apk?edition=cn`, seamless upgrade for `1.6.x-cn` users), supporting optional `CN_ANDROID_KEYSTORE_BASE64`. Added `android-cn/README.md` unification notice crediting `yule-shi`.
  2. **Sleep-Psychology Anti-Disturbance Guardrails for Local Reminders:** Skips reminders when the `05:00` sleep cycle is already completed, when `consecutiveIgnoredDays >= 2` (`silent_backoff`), or for `park_ddl`-offloaded tasks; introduces **`Night Quiet Guard`** automatically shifting `22:30 - 07:29` DDL alarms (e.g., `23:59`) earlier to `20:00` to prevent pre-bed cortisol spikes.
  3. **Real `08:00` Early-Class & Reviewed 7-Day Exam Signals in Stage 1 Bandit (100% Zero-PII Export Preserved):** Feeds `hasEarlyClassTomorrow` (boolean) and numeric `verifiedExamDue7dCnt` into Stage 1 Contextual Bandit only after manual confirmation through `ImportReview`; unreviewed scrapes stay blocked behind `ImportReview`, and all campus titles, exam venues, sports court locations, Chaoxing titles, and login cookies remain strictly on-device and never enter Day-7 `research-export` JSON.
  4. **Unified Warm/Night Tactile Native UI:** Moves native campus sync, local reminder guardrails, and 4x2 desktop widget controls into unified warm/night `SettingsSheet` (eliminating jarring native `AlertDialog` popups) and harmonizes `CampusLoginActivity` with the dark/warm theme.
  5. **Hardened Security & 5 Minimal Permissions:** Restricts manifest permissions to 5 minimal permissions (`INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED` — **NO `VIBRATE`**, **zero startup permission prompts**), enforces `CampusHttp` domain allowlist + DNS public-IP SSRF protection, zero `JavascriptInterface` on login WebViews, `allowBackup=false`, and `usesCleartextTraffic=false`.
  6. **Unified Automated Verification & 7-Doc Sync:** Expands full-stack verification with CI JVM unit tests (`Wave9UnitTest.java`), Web `verify-sleep-app.mjs` (**17/17**), legacy `verify-api.mjs` (**30/30**), and Stage 2 `stage2_offline_eval.py --self-test` (**11/11**). Synced `README.md`, `android-cn/README.md`, `docs/ANDROID_TRIAL_GUIDE.md`, `docs/21-wanan-xiaoji-iteration-chronicle.md`, `docs/23-campus-7day-trial-protocol.md`, `docs/TEAM_PROGRESS_OVERVIEW.md`, and `docs/evolution-log.md`.
- **Verification / Status:** Parallel Wave 9 branches (`l1-w9-web-campus-and-ui`, `l1-w9-android-dual-apk`, `l1-w9-docs-sync`) running concurrently; all 7 documentation deliverables verified UTF-8 clean with **0** `U+00B7` middle dots, valid relative paths & GitHub heading anchors, and accurate Wave 9 contracts. Audited baseline stands at Wave 8.1 **`96/100 (strong)`** (`16/16` + `30/30` + `11/11`); Wave 9 merge verification (`Wave9UnitTest.java` + `17/17` + `30/30` + `11/11`), CI dual-APK build, and final blind audit pending branch merge; `git push` held locally pending user approval.
