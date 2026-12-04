# Night Harbor Autonomous Product Evolution Log

- **Repository:** `git@github.com:San-Y108/night-harbor.git` (`https://github.com/San-Y108/night-harbor`)
- **Production URL:** https://web-inky-eta-97.vercel.app
- **Evolution Run Started:** 2026-12-05T00:39:00+08:00 (Target >= 4 hours autonomous iteration past 04:39+08:00)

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
  - Built `BedtimeZenView.tsx` hiding bottom nav & dense charts down to 1 breathing horizon halo, 1 warm anchor line, 3 calm triggers (`Park 1 Task · 15s Voice`, `15m Me-Time + Sound Mixer`, `Mind Shuffle · 2-1-6 Sigh`), and a subtle `Switch to Full Studio` exit.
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
  - Authored comprehensive Master Chronicle [`docs/20-product-evolution-chronicle.md`](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/20-product-evolution-chronicle.md) summarizing the full 21-tag evolution arc (`v0.4.0` → `v2.4.0`).
  - Bumped `GET /api/health` to `version: "2.4.0"`.
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (25 routes / 23 static pages, exit 0), `node scripts/verify-api.mjs` (**29/29** suites passed including Suite 29), `bash ios-kit/doctor.sh` (`errors=0`), `bash ios-kit/test-shortcut-webhook.sh` (**7/7** live `VERCEL=1` checks), `VERCEL=1` checks, and live Playwright dry-run test (`dryRunPreviewShown: true`, **0** console errors, **0** overflow).

## `v2.5.0` — 1-Tap Classmate Showcase & WeChat Share Card + Suite 30 PWA/SSR Gate (`2026-12-05 04:26 +08:00`)
- **Summary:**
  - Built `ShareAppSheet.tsx` (`"分享给同学 · 手机直达" / "Share & Open on iPhone"`, hydration-safe `useSyncExternalStore` origin) with 3 1-tap copyable links (`Classmate Demo`, `Bedtime Zen /?density=zen`, `Campus Pilot /?pilot=1`) and a 1-tap WeChat Showcase Pitch card wired into `ToolkitSheet.tsx` and `ConnectView.tsx`.
  - Added **Suite 30** in `web/scripts/verify-api.mjs` validating `/api/health` (`version: "2.5.0"`, `suitesCount: 30`), `/manifest.webmanifest` (`display: "standalone"`), and multi-mode SSR (`/?density=zen`, `/?density=studio`, `/?pilot=1`).
- **Verification:** `pnpm lint` (0 errors/warnings), `pnpm build` (25 routes / 23 static pages, exit 0), `node scripts/verify-api.mjs` (**30/30** suites passed), `bash ios-kit/doctor.sh` (`errors=0`), `bash ios-kit/test-shortcut-webhook.sh` (**7/7** live `VERCEL=1`), `VERCEL=1` checks, and live Browser Subagent screenshot verification (`final_step_153.png`: `"Harbor"` header brand, full-width `WeeklyStoryCard` header, `"Tmrw"` heatmap tile, `ShareAppSheet` Escape close — all PASS).
