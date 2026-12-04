# Phase 7 Verification Report: UI v3 ("Organic Ambient Sanctuary"), Clean Cold-Start & Multi-User Isolation

**Verifier:** `verifier`  
**Scope:** Independent audit of Phase 7 Direction B UI v3 rebuild (`web/src/components/**`, `web/src/app/{globals.css,layout.tsx,page.tsx}`) and backend/SSR fixes (`web/src/lib/**`, `web/src/app/api/**`, `web/scripts/verify-api.mjs`)  
**Overall Verdict:** **PASS (Local UI v3 Build, 10/10 API Suites, Component Subtraction, and `VERCEL=1` Isolation Verified; Final Vercel v3 CLI Upload Stalled in Proxy Sandbox)**

---

## 1. Component Subtraction & Guardrail Audit

| Audit Item | Observed Result |
|---|---|
| **File & Line Reduction (`web/src/components/`)** | Reduced from **15 files / 3,808 lines** (UI v2) to **9 files / 2,662 lines** (UI v3, **-30.1% lines / -40% files**), deleting 11 obsolete box/dock/card files and replacing the 4-tab layout with a single-viewport sanctuary + slide-up sheets (`RitualSheet`, `SettingsSheet`). |
| **Exact UI v3 File Breakdown** | `BrowserGates.tsx` (`103`), `NightHarborApp.tsx` (`379`), `RitualSheet.tsx` (`422`), `SanctuaryBackdrop.tsx` (`26`), `SanctuaryHome.tsx` (`525`), `SanctuaryOrb.tsx` (`195`), `SettingsSheet.tsx` (`687`), `types-ui.ts` (`178`), `ui/EnergyWave.tsx` (`147`) = **`2,662` total lines**. |
| **Zero `#EF4444` & Zero Academic Jargon** | `rg` scan across `web/src/components/` confirmed **0 hits** for `#EF4444`, `Scullin`, `If-Then`, `Tier A`, `Tier B`, `基线观察期`, `SQS`, `SRI`, `SOL`, or `sync-from-dela`. |
| **Cloud Dela Guard & `?uid=` Webhook URL** | Confirmed in `web/src/components/SettingsSheet.tsx`: `showDelaSection = !isCloudDeploy || delaStatus.available` (lines 113) auto-hides local Dela controls on Vercel; `webhookUrl` appends `?uid=${encodeURIComponent(profile.id)}` (lines 109–110) so iPhone Shortcuts route to the visitor's isolated store. |
| **Hydration Safety (`page.tsx` & Components)** | `web/src/app/page.tsx` passes deterministic `serverNowIso`, `isCloudDeploy`, and `ambientPeersCount` into `NightHarborApp`; `SettingsSheet.tsx` reads `window.location.origin` via `useSyncExternalStore` with `""` SSR snapshot to prevent React `#418` mismatches. |

---

## 2. Build, Lint & 10-Suite API Verification

Executed in `/Users/yanshuo/Desktop/syl睡眠项目/web` after final edits by `ui-designer` (`#62`) and `tech-architect` (`#63`):

1. **`pnpm lint` (`eslint`):** `0` errors, `0` warnings, exit `0`.
2. **`pnpm build` (Next.js 16.5.0 Turbopack + TypeScript):** Compiled cleanly (`14` routes), exit `0`.
3. **`node scripts/verify-api.mjs`:** Exited `0` with **10/10 suites passing** against isolated `next start` (`127.0.0.1:53298`), including new Suite 10:
   - Clean cold-start (`deadlines: []`, no auto-injected demo tasks)
   - Rolling 2-hour anonymous `ambientPeersCount` heartbeat (`web/src/lib/presence.ts`)
   - `?uid=` multi-user Apple Health Shortcut token (`nh_tok_*`) & repository isolation

---

## 3. Live `VERCEL=1` Runtime Simulation

Started an isolated `next start` server with `VERCEL=1` (no `SLEEP_STORE_PATH`, no `DELA_DB_PATH`; temp `/tmp/night-harbor-store/` files cleaned up afterward):

- `GET /` → **200 OK** (`12,507` bytes SSR HTML — down from `41,784` bytes in v2 — containing `夜泊`, **0** occurrences of `#EF4444` or `sync-from-dela`).
- `GET /api/profile` (Visitor A) → **200 OK**, set `nh_uid=nh_19d8929a27f7b6c88f3b0db2`, issued per-user `shortcutToken=nh_tok_400ae9b24b43c355`, `ambientPeersCount=1`.
- `GET /api/canvas/deadlines` (Visitor A) → **200 OK**, `deadlines.length === 0` (clean empty cold-start verified).
- `POST /api/health/apple-shortcut?uid=nh_19d8929a27f7b6c88f3b0db2`:
  - With default dev token `sjtu-sleep-dev-token` → **401 Unauthorized** (cross-user token rejected).
  - With Visitor A's `nh_tok_400ae9b24b43c355` → **200 OK**.
  - Visitor B `GET /api/health/apple-shortcut` → **200 OK**, `count === 0` (strict isolation confirmed).
- `POST /api/evening/shutdown` (Visitor A) → **201 Created**, wrote `/tmp/night-harbor-store/nh_19d8929a27f7b6c88f3b0db2.json` with zero `EROFS`.
- Confirmed `web/data/store.json` mtime (`Dec 4 16:00:21`) remained completely untouched.

---

## 4. Vercel Production Deploy Status (Important Handoff Note)

- **UI v3 Remote Upload Blocked by Sandbox Proxy (`DEPLOY_NEEDS_USER_AUTH_OR_LOCAL_TERMINAL`):** Per `tech-architect` (`#63`), two `vercel deploy --prod --yes --non-interactive` attempts stalled `>90s–120s` at `Retrieving project…` on the sandbox HTTP proxy and were cleanly cancelled.
- **Current Live URL State:** `https://web-inky-eta-97.vercel.app` currently still serves **UI v2** (`dpl_2TMp1hYNbf1NLyqn5QB1UHfNfLkc` from Phase 5), while the verified **UI v3** build runs locally on Mac (`http://localhost:3000`).
- **To Push UI v3 Live from Mac Terminal (1 Command):**
  ```bash
  cd "/Users/yanshuo/Desktop/syl睡眠项目/web" && vercel deploy --prod --yes
  ```
