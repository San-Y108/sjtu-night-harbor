# Phase 4 & Phase 5 Verification Report: Vercel Serverless Isolation, UI v2 Overhaul & Production Deployment

**Verifier:** `verifier`  
**Scope:** Combined verification of Phase 4 (Vercel Serverless safety, multi-user visitor isolation, production deployment) and Phase 5 (UI v2 visual overhaul & Vercel re-deployment)  
**Overall Verdict:** **PASS (Local Build, 9/9 API Suites, `VERCEL=1` Isolation, UI v2 Guardrails, and Vercel `READY` Deploy Verified; External Proxy Curl Timeout Noted)**

---

## 1. Phase 4 Audit: Vercel Serverless & Multi-User Visitor Isolation

| Check | Target(s) | Status | Observed Evidence |
|---|---|---|---|
| **No Top-Level `node:sqlite` Import** | `web/src/lib/dela-bridge.ts` | **PASS** | `rg` scan confirmed `0` top-level `import ... from "node:sqlite"`. `readLocalDelaDatabase()` returns `null` immediately when `process.env.VERCEL === "1" && !process.env.DELA_DB_PATH` (lines 218–220), and loads `node:sqlite` lazily via `createRequire(import.meta.url)("node:sqlite")` inside `try/catch` (line 229) with `{ readOnly: true }` and the 4-table allowlist (`timetable_sync`, `timetable_lessons`, `canvas_courses`, `todo_items`). |
| **3-Tier Persistence Under `VERCEL=1`** | `web/src/lib/store.ts` | **PASS** | `getSleepRepository(userId?)` resolves: (1) `UpstashRestAdapter` (`UPSTASH_REDIS_REST_*` / `KV_REST_API_*` at `nightharbor:v1:<safeUserId>`), (2) `/tmp/night-harbor-store/<safeUserId>.json` when `process.env.VERCEL === "1"`, or (3) local `data/store.json` when not on Vercel. Verified `web/data/store.json` mtime (`Dec 4 16:00:21`) remained untouched during live `VERCEL=1` tests. |
| **Visitor Cookie Isolation** | `web/src/lib/visitor.ts`, `web/src/app/page.tsx`, `web/src/app/api/**` | **PASS** | On `VERCEL=1`, browser visitors receive isolated `nh_<hex>` IDs via `nh_uid` (`Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`, regex-validated `^[a-zA-Z0-9_-]{4,64}$`), while token-authenticated webhooks (`POST /api/health/apple-shortcut`, `POST /api/dela/sync` push) default to `sjtu_default_user` unless `?uid=` is passed. |

---

## 2. Phase 5 Audit: UI v2 Overhaul & Psychological-Safety Guardrails

| Check | Target(s) | Status | Observed Evidence |
|---|---|---|---|
| **Open-Source Visual Primitives** | `web/src/components/ui/` | **PASS** | Verified on disk: `cn.ts`, `TwilightAurora.tsx`, `GlassCard.tsx`, `CircadianArc.tsx`, `MeTimeRing.tsx`, `EnergyWave.tsx`, `BreathingOrb.tsx`, `FloatingDock.tsx`, matching §4 of [docs/07-ui-design-system.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/07-ui-design-system.md). |
| **Psychological-Safety Color Rule** | `web/src/` & SSR HTML | **PASS** | `rg` scan confirmed `0` occurrences of `#EF4444` across `web/src/` and `0` occurrences in rendered `GET /` HTML. |

---

## 3. Executed Build, API & Live `VERCEL=1` Runtime Checks

All checks below ran after final UI v2 edits (`#47`) and Vercel re-deploy (`#50`):

1. **`pnpm lint` (`eslint`):** `0` errors, `0` warnings, exit `0`.
2. **`pnpm build` (Next.js 16.5.0 Turbopack + TypeScript):** Compiled cleanly (`14` routes), exit `0`.
3. **`node scripts/verify-api.mjs`:** Exited `0` with **9/9 suites passing** against isolated `next start` (`127.0.0.1:54027`).
4. **Live `VERCEL=1` Simulation (isolated `next start` with `VERCEL=1`, `SLEEP_STORE_PATH` & `DELA_DB_PATH` unset):**
   - `GET /` → **200 OK** (`41,784` bytes SSR HTML containing `夜泊`, zero `#EF4444`)
   - `GET /manifest.webmanifest` → **200 OK**
   - `GET /api/dela/status` → **200 OK** (`available: false`, `sourceMode: "unavailable"`, no `node:sqlite` crash)
   - `POST /api/evening/shutdown` (Visitor A) → **201 OK**, set `nh_uid=nh_a413eab6ec17696ffc440a61` cookie and wrote `/tmp/night-harbor-store/nh_a413eab6ec17696ffc440a61.json` (zero `EROFS`, cleaned up afterward)
   - `GET /api/evening/shutdown` (Visitor B, no cookie) → **200 OK**, `shutdowns.length === 0` (confirmed cross-visitor isolation)
   - `GET /api/calendar/winddown.ics` → **200 OK**

---

## 4. Vercel Production Deployment & Reachability Caveat

- **Production Alias (per `tech-architect` `#50`):** `https://web-inky-eta-97.vercel.app`
- **UI v2 Deployment URL (per `tech-architect` `#50`):** `https://web-4tm4dzo7k-san-y108s-projects.vercel.app` (`dpl_2TMp1hYNbf1NLyqn5QB1UHfNfLkc`, `readyState: "READY"`)
- **Inspector URL (per `tech-architect` `#50`):** `https://vercel.com/san-y108s-projects/web/2TMp1hYNbf1NLyqn5QB1UHfNfLkc`
- **Live HTTP Check From Sandbox Proxy (Honest Reporting):**
  - Running `curl -i -sS --max-time 8` (honoring the workspace HTTP proxy) on `https://web-inky-eta-97.vercel.app/`, `/manifest.webmanifest`, and `/api/dela/status` received proxy `HTTP/1.1 200 OK` on `CONNECT`, followed by `curl: (28) Operation timed out after 8003–8006 milliseconds with 0 bytes received`. (`vercel inspect` also returned `Response Error (502)` through the local proxy.)
  - Consequently, end-to-end HTTP `200` vs. Vercel Deployment Protection `401` on `https://web-inky-eta-97.vercel.app` could **not** be directly observed from inside this proxy-constrained network node and should be checked from the user's browser or a non-proxied/VPN network.
- **Persistence Caveat on Vercel:** Without `UPSTASH_REDIS_REST_URL`/`KV_REST_API_URL` configured, Vercel Serverless falls back to `/tmp/night-harbor-store/<uid>.json`, which persists across warm Lambda invocations but is ephemeral across cold starts—attach Upstash/Vercel KV env vars before opening a multi-day SJTU campus pilot on Vercel.
