# 夜泊 Night Harbor

Science-backed sleep, circadian energy, and DDL decompression companion built for Shanghai Jiao Tong University (SJTU) students.

- **Live Preview (Vercel):** https://web-inky-eta-97.vercel.app
- **Core Loop:** 24h circadian energy & melatonin curve · 7-day sleep debt & cause attribution · 15-min guilt-free Me-Time · 1-card DDL parking · 10s morning check-in · SJTU Canvas `.ics` & optional read-only Dela sync · iPhone Apple Health Shortcuts webhook.

## Repository Layout

- `docs/` — Academic literature synthesis, social & competitor teardowns, Canvas & wearable feasibility, locked PRD, pilot validation kit, UI design specs, and verification reports.
- `web/` — Next.js 16 (App Router + TypeScript + Tailwind CSS v4) Mobile-First PWA with local atomic JSON store, Vercel `/tmp` / Upstash KV cloud persistence, and multi-user visitor isolation.
- `ios-kit/` — Mac + iPhone LAN preview QR launcher (`start-iphone-preview.sh`), Apple Health sample payloads & smoke tests (`test-shortcut-webhook.sh`), and strictly read-only Dela cloud sync helper (`sync-from-dela.sh`).

## Local Mac + iPhone Quick Start

```bash
# Start LAN preview + QR code for iPhone Safari
./ios-kit/start-iphone-preview.sh

# Or push local read-only Dela timetable & Canvas deadlines to cloud URL
./ios-kit/sync-from-dela.sh https://web-inky-eta-97.vercel.app
```

## Version Archive

| Tag | Milestone | Summary |
|---|---|---|
| `v0.4.0` | UI v4 Data-Rich & Calm Baseline | 24h Circadian Energy Curve, 7-day SJTU showcase & insights, 3-tab floating dock, focused action sheets, read-only Dela & `?uid=` Shortcut isolation. |
| `v0.5.0` | Bilingual ZH/EN & Dual Theme | Full Chinese/English toggle + Night Obsidian & Claude Warm Paper Light (`#FAF9F5`) theme with cookie-backed SSR persistence. |
| `v0.6.0` | Borbély What-If & Caffeine Engine | 5h caffeine half-life decay curve, interactive Bedtime & Caffeine What-If simulator, class-gap Smart Nap plan, and 90-min recovery cycles. |
| `v0.7.0` | Study-Sleep Planner & Soundscape | Energy-matched tomorrow DDL time-blocker, 4-channel procedural WebAudio sound mixer, Cyclic Sigh (2-1-6), and 32-card Mind Shuffle. |
| `v0.8.0` | Habit Lab, Radar, Drift & Personas | 7-day Sleep Habit Lab, 7 lifestyle tags, non-alarmist Symptom Radar, Weekend Drift Guard, 3 SJTU personas, and 15s Voice Offload. |
| `v0.9.0` | Adaptive Bedtime Zen & Sleep Story | Dual-Density `Full Studio` ↔ `Bedtime Zen` (`auto` after 22:30 or `?density=zen`) + shareable SVG/PNG Weekly Sleep Story card. |
| `v1.0.0` | SJTU Canvas API Token Sync | Browser-local `oc.sjtu.edu.cn` Bearer token proxy (`Link` pagination, per-course `401` tolerance), peak-energy planner linkage, and `.ics` fallback. |
| `v1.1.0` | Campus Ecosystem & Resilience | Finals Anchor Sleep + prophylactic naps, 10m Morning Daylight + 90m dim-light zeitgeber cues, Dorm Quiet Mode, and WeChat-ready SJTU Dorm Pact. |
| `v1.2.0` | Personal Sleep Coach & Portability | Zero-API-key data-cited Sleep Coach (`/api/coach/ask`), schema-validated JSON backup/restore, and `ios-kit` Shortcuts v2 (#3 Zen Launch & #4 2s Caffeine Log). |
| `v1.3.0` | Pilot Battery & 4-Matrix A11y | Optional `?pilot=1` Day 0/18/28 `BPS-9 / WSPS-6 / ISI-3` survey with CSV parity, Escape-to-close on all dialogs, and `:focus-visible` keyboard polish. |
| `v1.4.0` | Body Clock Quiz & Timing Windows | 45-sec 5-question Chronotype Quiz dynamically shifting the 24h Energy Curve, plus Workout & Heavy Meal Cutoff windows. |
| `v1.5.0` | 14-Day DDL Heatmap & Sleep Banking | 14-day crunch cluster forecast combining Canvas/Dela DDLs + 8 AM load, triggering pre-emptive +30/45m Sleep Banking nudges. |
| `v1.6.0` | 3-Step Zen Flow & Canvas Refresh | Customizable 3-step sequential Bedtime Zen runner, personalized `winddown.ics` checklist, and 1-tap `Today` Canvas refresh. |
| `v1.7.0` | 7d vs 14d Progress Delta | Early-vs-recent baseline progress comparison (`7D` / `14D` toggle) showing earlier bedtime, extra sleep gain & steadier rhythm. |
| `v1.8.0` | Live Smart Power & Coffee Nap | `20m / 26m / 90m` live SVG countdown ring with pre-15:30 Coffee Nap guard, gentle chime & afternoon recovery lift. |
| `v1.9.0` | Calm Closure Card & Safe PWA | Privacy-safe `"Tonight Docked"` SVG/PNG closure poster, cookie-safe `sw.js` v2, `/api/health`, and `ios-kit/doctor.sh`. |
| `v2.0.0` | Capstone 3-Tier IA & Visual QA | Airy Tier-1 `Today`, Tier-2 `Campus Toolkit` drawer, Tier-3 `Bedtime Zen` (`<= 3` controls), `390px` visual polish, 25/25 API suites. |
| `v2.1.0` | Onboarding Tour & Markdown Export | Replayable 30s Campus Guide (`WelcomeGuideSheet`), Obsidian/Notion Weekly Markdown export (`/api/export/weekly-markdown`), 26/26 API suites. |
| `v2.2.0` | Empty-State, Print & WCAG Audit | Hardened zero-log brand-new user flow, `@media print` report styles, WCAG AA/AAA contrast audit (`>= 6.8:1`), 27/27 API suites. |
| `v2.3.0` | Keyboard UX, Print PDF & E2E 28 | Desktop keyboard shortcuts (`1/2/3/Z/T/Esc`), 1-tap Print/PDF Weekly Report, and full day-lifecycle lossless backup roundtrip (28/28). |
| `v2.4.0` | Canvas Dry-Run & Chronicle | Non-destructive 1-tap SJTU Canvas Token connectivity preview (`dryRun: true`), 29/29 API suites, and `docs/20-product-evolution-chronicle.md`. |
| `v2.5.0` | Classmate Showcase & Suite 30 | 1-tap Shareable iPhone/WeChat links (`ShareAppSheet`), PWA manifest/health `suitesCount: 30` gate, and visual mobile polish verification. |
