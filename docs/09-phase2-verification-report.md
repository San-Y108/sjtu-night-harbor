# Phase-2 Verification Report: Locked PRD, Pilot Kit, Working PWA MVP & Mac+iPhone Shortcuts Kit

**Verifier:** `verifier`  
**Scope:** Independent cross-document consistency audit and live build/runtime verification of Phase-2 deliverables (`docs/05`–`08`, `/Users/yanshuo/Desktop/syl睡眠项目/web/`, and `/Users/yanshuo/Desktop/syl睡眠项目/ios-kit/`)  
**Overall Verdict:** **PASS — All Phase-2 deliverables verified, compiled, and tested live against the built Next.js server**

---

## 1. Executive Summary Matrix

| Deliverable / Artifact | Owner (Board `#seq`) | Status | Verification Evidence |
|---|---|---|---|
| [docs/05-prd-v1-locked.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/05-prd-v1-locked.md) & [docs/06-pilot-validation-kit.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/06-pilot-validation-kit.md) | `product-strategist` (`#20`) | **PASS** | Incorporates Day 28 morning post-survey fix (`Nights 18–20` Baseline → `Evening Day 21 to Night 27` = 7 intervention nights → `Day 28 Morning` Post-Pilot Battery), locked Q1–Q6 defaults, Red-Team & Pre-Mortem, 90s micro-survey, BPS-9/WSPS-6/ISI-3/CES/CSAT, consent notice, and midnight-wrap formulas. |
| [web/](file:///Users/yanshuo/Desktop/syl睡眠项目/web) Backend, Schema & API Tests | `tech-architect` (`#21`, `#22`) | **PASS** | `pnpm lint` (0 errors/warnings), `pnpm build` (Next.js 16.5.0 Turbopack, exit 0), `node scripts/verify-api.mjs` (8/8 integration suites passed on isolated `next start`). |
| [docs/07-ui-design-system.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/07-ui-design-system.md) & `web/` Frontend PWA | `ui-designer` (`#24`) | **PASS** | Twilight tokens (`#10121B`, `#F2EDE4`, `#E0A458`, `#7CA98E`, zero `#EF4444` anywhere in `web/src` or `docs/`), non-punitive copy, `GET /` HTTP 200 SSR HTML (`30,391` bytes containing `夜泊`), `/manifest.webmanifest`, `/sw.js`, `/icon.svg` all HTTP 200. |
| [docs/08-iphone-shortcuts-and-canvas-guide.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/08-iphone-shortcuts-and-canvas-guide.md) & [ios-kit/](file:///Users/yanshuo/Desktop/syl睡眠项目/ios-kit) | `ios-bridge-builder` (`#23`) | **PASS** | `bash -n` passed on both `.sh` scripts; `--qr-only` rendered LAN IP & ASCII QR; `ios-kit/sample-apple-health-tier-a.json` & `tier-b.json` match `AppleShortcutIngestPayload` (`web/src/lib/types.ts`) and passed `ios-kit/test-shortcut-webhook.sh` (5/5 checks) against the live `next start` server. |

---

## 2. Cross-Document Consistency & Contract Audit (`docs/05`–`08`, `web/`, `ios-kit/`)

1. **Pilot Timeline Alignment (`00` → `05` → `06`):**
   - Verified `docs/05-prd-v1-locked.md` (§2 Q4, §3, §8) and `docs/06-pilot-validation-kit.md` (header, §(b), §(d), §(e)) consistently anchor **Baseline Nights 18–20**, **Active Intervention Evening of Day 21 → Night of Day 27 (7 full nights)**, and **Post-Pilot Battery on Day 28 Morning**.
2. **`ios-kit` ↔ `POST /api/health/apple-shortcut` Schema & Payload Match:**
   - Verified `ios-kit/sample-apple-health-tier-a.json` (`InBed`, `Core`, `Deep`, `REM`, `Awake`, overlapping `iPhone` `Asleep`, `hrvSdnnMs: 48.6`, `restingHeartRateBpm: 57`) and `ios-kit/sample-apple-health-tier-b.json` (`InBed`, `asleepUnspecified`, `hrvSdnnMs: null`, `restingHeartRateBpm: 61`) match `AppleShortcutIngestPayload` in `web/src/lib/types.ts` and `web/src/app/api/health/apple-shortcut/route.ts` (`x-sleep-token`, `Authorization: Bearer`, `?token=`, `401` on invalid/missing token).
   - Verified Shortcut #2's optional logging payload in `docs/08-iphone-shortcuts-and-canvas-guide.md` (`{ "causeTag": "phone", "mindfulPauseAbortedCount": 1, "breakpointBookmark": "..." }`) is accepted cleanly by `POST /api/evening/shutdown` (`web/src/app/api/evening/shutdown/route.ts`).
3. **Psychological-Safety UI Guardrails (`02` / `05` → `07` → `web/src/`):**
   - Confirmed `#EF4444` is absent across `docs/05`–`08` and `web/src/`; no punitive red streak counters or broken-streak reset penalties exist in the backend or frontend components.
   - Confirmed `web/supabase/schema.sql` aligns 1:1 with `web/src/lib/types.ts` and `SleepRepository` (`web/src/lib/store.ts`), while `web/data/` remains clean (temporary test stores used `SLEEP_STORE_PATH` in OS temp dirs and were deleted).

---

## 3. Executed Build & Live Runtime Verification Results

All checks below were executed directly after the final edits from `tech-architect`, `ui-designer`, and `ios-bridge-builder`:

1. **Static Lint & Production Build (`cd web && pnpm lint && pnpm build`):**
   - `eslint`: exited `0` (0 errors, 0 warnings).
   - `next build` (Next.js 16.5.0 Turbopack + TypeScript): exited `0`; compiled routes `/`, `/_not-found`, `/manifest.webmanifest`, and all 9 `/api/*` routes cleanly.
2. **Backend API Integration Suite (`cd web && node scripts/verify-api.mjs`):**
   - Spawned isolated `next start` server on `127.0.0.1:65155` with temporary `SLEEP_STORE_PATH`; exited `0` with **8/8 checks passing**:
     - `GET/POST /api/profile`
     - Canvas Demo Seeder + manual deadline `POST` + `PATCH` park/seal
     - RFC 5545 `.ics` parsing (`TZID=Asia/Shanghai`, UTC `Z`, folded lines, `[EE3201]`/`[CS3308]` course-code extraction, `ETag` 304, parked state preservation)
     - Apple Shortcut `401` guard + Tier A overlap deduplication/nap splitting (`coreMin=225, deepMin=90, remMin=90, awakeMin=15, totalSleepMin=405, napsCount=1, hrvSdnnMs=44.6`) + Tier B (`totalSleepMin=400, deepMin=null, hrvSdnnMs=null`)
     - `POST /api/evening/shutdown` (`cardSealed: true`, `mindfulPauseAbortedCount: 2`)
     - `GET/POST /api/morning/checkin` (midnight-crossing delay gaps `+35m` & `+75m`, compassionate `轻量护航模式`, 2-night `SRI = 96.2`)
     - `GET /api/calendar/winddown.ics` (`200 text/calendar`, `RRULE:FREQ=DAILY`, `BEGIN:VALARM`)
     - `GET /api/export/pilot-data` JSON (verified `shortcutToken` redacted) and UTF-8 BOM CSV (`[0xef, 0xbb, 0xbf]`)
3. **Live Built Server + `ios-kit` Smoke Suite + Rendered HTML/PWA Check:**
   - Started isolated `next start` on `127.0.0.1:65237` (shut down and cleaned up after checks).
   - `bash ios-kit/test-shortcut-webhook.sh http://127.0.0.1:65237`: **5/5 checks passed** (`401` guard, Tier A `totalSleepMin=444`, `deepMin=90`, `remMin=95`, `efficiencyPct=95.7`, `hrvSdnnMs=48.6`; Tier B `totalSleepMin=415`, `deepMin=null`, `hrvSdnnMs=null`; `GET /api/health/apple-shortcut` count `2`; `GET /api/calendar/winddown.ics` valid RFC 5545).
   - Live HTTP checks on built server:
     - `GET /` → `200 OK` (`30,391` bytes SSR HTML containing `夜泊`)
     - `GET /manifest.webmanifest`, `GET /sw.js`, `GET /icon.svg` → all `200 OK`
     - `GET /api/calendar/winddown.ics` → `200 OK` (`786` bytes)
     - `GET /api/export/pilot-data?format=json` → `200 OK` (`shortcutToken` redacted)
     - `GET /api/export/pilot-data?format=csv` → `200 OK` (`498` bytes, UTF-8 BOM verified)
4. **`ios-kit` Script Syntax & QR Generator:**
   - `bash -n ios-kit/start-iphone-preview.sh` and `bash -n ios-kit/test-shortcut-webhook.sh`: exited `0`.
   - `./ios-kit/start-iphone-preview.sh --qr-only`: detected LAN IP `10.181.30.124` and printed valid ASCII QR code.

---

## 4. Non-Blocking Polish Notes & Caveats

1. **Product Branding Variance:** `docs/05`, `docs/06`, `docs/07`, and `web/` UI use **「夜泊 (Night Harbor / NightHarbor)」**, while `web/src/lib/ics-parser.ts` (`X-WR-CALNAME`), `docs/08`, and `ios-kit/start-iphone-preview.sh` use **「晚安港湾 (SJTU Sleep Harbor)」**. Unifying the string in `ics-parser.ts`, `docs/08`, and `start-iphone-preview.sh` before campus distribution is optional and non-blocking.
2. **SRI Scale Convention:** `web/src/lib/sleep-metrics.ts` (`computeSriScore`) computes **0–100%** epoch agreement (e.g., `96.2`), matching the `0–100%` alternative explicitly documented in `docs/06-pilot-validation-kit.md` §(e).5 (whereas Phillips et al.'s `200 × agreement − 100` formula spans `[-100, 100]`). Week-4 analysis scripts should note this `0–100%` convention when reporting SRI.
3. **WSPS-6 Copyright Placeholder (`06`):** As transparently flagged in `docs/06-pilot-validation-kit.md` line 111, `WSPS-6` items 2–6 are operational Chinese draft items aligned to `Tu et al. (2023)`; verify against Table 1 of the Springer publication (`DOI: 10.1007/s11136-023-03457-3`) before any external academic submission.
