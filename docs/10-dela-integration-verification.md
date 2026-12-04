# Phase-3 Verification Report: Read-Only SJTU Dela SQLite & Timetable Integration

**Verifier:** `verifier`  
**Scope:** Independent security, contract, build, and live runtime audit of Phase-3 Dela integration across [web/](file:///Users/yanshuo/Desktop/syl睡眠项目/web), [ios-kit/](file:///Users/yanshuo/Desktop/syl睡眠项目/ios-kit), and [docs/08-iphone-shortcuts-and-canvas-guide.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/08-iphone-shortcuts-and-canvas-guide.md)  
**Overall Verdict:** **PASS — Strictly read-only, zero forbidden table/file access, 9/9 API tests passing, and live local + push sync verified against `/Users/yanshuo/Library/Application Support/dela/dela.db`**

---

## 1. Security & Read-Only Boundary Audit

| Check | Target(s) | Result | Observed Evidence |
|---|---|---|---|
| **Strictly Read-Only DB Opening** | `web/src/lib/dela-bridge.ts`, `ios-kit/sync-from-dela.sh` | **PASS** | `dela-bridge.ts:214` uses `new DatabaseSync(dbPath, { readOnly: true })` (via Node built-in `node:sqlite`); `sync-from-dela.sh:70` uses `sqlite3.connect(f"{db_path.as_uri()}?mode=ro", uri=True)`. |
| **Table Allowlist (`4` tables only)** | `web/src/lib/dela-bridge.ts`, `ios-kit/sync-from-dela.sh` | **PASS** | Both query ONLY `timetable_sync`, `timetable_lessons`, `canvas_courses`, and `todo_items`. `sync-from-dela.sh` explicitly strips `bodyHtml` before writing the JSON push payload. |
| **Forbidden File/Table Exclusion** | `web/src/`, `web/scripts/`, `ios-kit/` | **PASS** | `rg` scan confirmed **0 matches** for `.bin`, `config.json`, `mail_`, or `shuiyuan_topics` (and `sessions` matched only Night Harbor's own `sleepSessions`). |
| **Push Auth & Branding / UI Safety** | `web/src/app/api/dela/sync/route.ts`, `web/src/components/`, `docs/08*`, `ios-kit/` | **PASS** | `mode: "push"` requires valid `x-sleep-token` / `Bearer` / `?token=` (`401` on invalid/missing). **0 hits** for `#EF4444` across `web/src/` and rendered HTML; **0 hits** for legacy `晚安港湾` across `docs/08`, `ios-kit/`, and `web/src/` (`X-WR-CALNAME` unified to `夜泊 (Night Harbor)`). |

---

## 2. Build, Static Analysis & Automated API Suite

Executed in `/Users/yanshuo/Desktop/syl睡眠项目/web` after final edits by `tech-architect` (`#34`), `ui-designer` (`#33`), and `ios-bridge-builder` (`#32`):

1. **`pnpm lint` (`eslint`):** `0` errors, `0` warnings, exit `0`.
2. **`pnpm build` (Next.js 16.5.0 Turbopack + TypeScript):** Compiled cleanly (`serverExternalPackages: ["node:sqlite"]`), exit `0`. Generated 14 routes including `/api/dela/status` and `/api/dela/sync`.
3. **`node scripts/verify-api.mjs`:** Exited `0` with **9/9 suites passing** against isolated `next start` (`127.0.0.1:62479`):
   - Suites 1–8 (Profile, Canvas Demo/Manual, RFC 5545 `.ics` + `ETag` 304, Apple Shortcut Tier A/B + 401 guard, Evening Shutdown, Morning Check-in + SRI `96.2`, `winddown.ics`, Pilot JSON/CSV export) all passed.
   - Suite 9 (`DELA_DB_PATH` temp SQLite fixture, `401` push guard, `mode: "push"` ingestion, `morning8amDays: [1, 4, 5]`, `tomorrowClassAdvice`, re-push `parked` preservation) passed.
4. **Shell Script Syntax (`bash -n`):** Passed exit `0` on `ios-kit/start-iphone-preview.sh`, `ios-kit/sync-from-dela.sh`, and `ios-kit/test-shortcut-webhook.sh`.

---

## 3. Live Runtime Verification Against Real Local `dela.db`

Started an isolated `next start` server (`127.0.0.1:62572`) using a temporary `SLEEP_STORE_PATH` (cleaned up on exit) and verified against `/Users/yanshuo/Library/Application Support/dela/dela.db`:

| Endpoint / Script | Observed Result |
|---|---|
| `GET /api/dela/status` | **200 OK** — `available: true`, `sourceMode: "local_db"`, `semester: "2026-2027-1"`, `counts: { courses: 31, totalTodos: 24, openCanvasDdls: 18, doneCanvasDdls: 6, lessons: 10 }`, `morning8amDays: [1, 4, 5]`, `tomorrowHeadline: "明日无课表早课 · 按目标节律安心入睡"`. |
| `POST /api/dela/sync` (`{ "mode": "local" }`) | **200 OK** — Synced `24` deadlines (observed `delaStatusLabel` values: `["未完成", "线下 / 无需在线提交", "已提交", "已批改"]`), `10` lessons, `morning8amDays: [1, 4, 5]`. |
| `bash ios-kit/sync-from-dela.sh http://127.0.0.1:62572` | **Exit 0** — `[dela-ro]` read `courses=31, todos=24 (未完成=18, 已完成=6), lessons=10, morning8amDays=[1, 4, 5]`; `mode: "push"` returned `200 OK` with matching counts. |
| `bash ios-kit/test-shortcut-webhook.sh http://127.0.0.1:62572` | **Exit 0 (5/5 checks)** — `401` guard, Tier A (`totalSleepMin=444`, `deepMin=90`, `remMin=95`, `hrvSdnnMs=48.6`), Tier B (`totalSleepMin=415`, `deepMin=null`, `hrvSdnnMs=null`), `GET /api/health/apple-shortcut`, and `winddown.ics`. |
| `GET /` (SSR HTML after Dela sync) | **200 OK** — `46,339` bytes rendered HTML containing `夜泊` and Dela/tomorrow advice context; **0** occurrences of `#EF4444`. |
| `GET /api/calendar/winddown.ics` | **200 OK** — Valid RFC 5545 calendar with unified `X-WR-CALNAME:夜泊 (Night Harbor) · 睡前缓冲与明日停泊`. |

---

## 4. Observed Behavior Note (Non-Blocking)

- Because verification ran on Friday (`2026-12-04`), tomorrow is Saturday (`weekday = 6`), which has no classes in the tested timetable, so `computeTomorrowClassAdvice` returned `"明日无课表早课 · 按目标节律安心入睡"`. Early-morning 8 AM class advice (`weekday` in `[1, 4, 5]`) was verified via unit/integration assertions in Suite 9 of `web/scripts/verify-api.mjs`.
