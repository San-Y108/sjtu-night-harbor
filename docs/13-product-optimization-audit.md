# End-to-End Product, Retention & Campus Readiness Optimization Audit

**Author:** `product-strategist`  
**Audit Scope:** Full non-visual product experience across [05-prd-v1-locked.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/05-prd-v1-locked.md), [06-pilot-validation-kit.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/06-pilot-validation-kit.md), [08-iphone-shortcuts-and-canvas-guide.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/08-iphone-shortcuts-and-canvas-guide.md), [11-ui-v2-and-vercel-verification.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/11-ui-v2-and-vercel-verification.md), and the live `web/src/` codebase (`components/`, `app/page.tsx`, `lib/`).  
**Trigger:** User live-review feedback on `https://web-inky-eta-97.vercel.app/` (*"前端不好看，组件太多了，太乱了"*), paired with observed live browser React `#418` hydration errors and mainland China Vercel reachability caveats.

---

## Executive Summary: Why Good Science Still Feels Heavy on Screen

Our underlying behavioral science (`01`) and competitor insights (`02`) are sound, **but the current implementation exposes the entire research framework and developer plumbing to the user all at once**:
1. **Everything Everywhere at 23:30:** `EveningSafeHarbor.tsx` (761 lines) stacks 7 distinct interactive blocks simultaneously—24h circadian dial, 15m Me-Time timer + bookmark input, 3-way cause tagger, 3 DDL cards (each with text inputs, 4 time-slot pills, and 2 action buttons), completed disclosure, If-Then drawer, and 2 bottom commit buttons. At midnight, an exhausted student's working memory is at its lowest; showing all 3 interventions simultaneously induces **decision paralysis**, not relief.
2. **Research & Developer Leaks in User-Facing Copy:** Terms like `Scullin 卸载法`, `If-Then 预案`, `基线观察期`, `SQS`, `SRI`, `Tier A / Tier B`, and `./ios-kit/sync-from-dela.sh` leak straight into student UI copy, making a bedtime sanctuary read like an internal engineering/psychology experiment panel.
3. **Configuration Before Value (Cold-Start Inversion):** Digital health retention research shows Day 1–7 drop-off spikes when sleep-deprived users face front-loaded configuration instead of achieving Time-to-First-Value (TTFV) within 60 seconds (`progressive disclosure`). Currently, a classmate opening the app sees fake CS/Math/Lab demo DDLs, a `90s 早八校准` prompt, and intimidating `Dela / .ics / Shortcut Token` screens before experiencing 1 minute of real emotional relief.
4. **Campus Distribution & Technical Friction:** `*.vercel.app` is DNS-polluted/throttled on mainland Chinese networks (`11` §4); Vercel `/tmp` storage resets on cold starts; **React `#418` hydration mismatches** fire across minute/hour boundaries due to `getShanghaiNowParts()` / `Date.now()` inside render; and a **multi-user Shortcut webhook routing gap** sends classmates' Apple Health POSTs to `sjtu_default_user` unless `?uid=` is appended.

---

## 1. Information Architecture & Cognitive Load (Product-Level Subtraction)

### 1.1 Diagnosis of Current Overload (Verified in `web/src/components/`)
- **4 Persistent Bottom Tabs** in [NightHarborApp.tsx](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/NightHarborApp.tsx#L41-L46): `今夜泊岸` (`evening`), `晨间校准` (`morning`), `深夜护航` (`recovery`), `连接同步` (`connect`).
  - `深夜护航` is an emergency/after-midnight state, yet occupies a top-level dock tab all day.
  - `连接同步` (`ConnectSetup.tsx`, 727 lines) is a one-time setup + researcher export screen, yet occupies 25% of primary navigation forever.
- **Triple-Module Collision on Primary Screen** ([EveningSafeHarbor.tsx](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/EveningSafeHarbor.tsx#L302-L759)): The user is asked to interact with **RBP** (`MeTimeRing` + `breakpointBookmark`), **DDL** (up to 3 editable `DeadlineItem` cards), **Phone** (`If-Then` drawer), AND **Cause Tagging** in one vertical scroll—regardless of which one actually kept them awake tonight.

### 1.2 Target Product Architecture: Time-of-Day State Routing + Single-Trigger Branching

Replace the 4-tab SaaS dashboard with **2 core surfaces** (`今晚/今天` Home + top-right `设置与连接` sheet, plus an optional compact `回顾` summary):

1. **Time-of-Day Automatic State Routing (Context-Aware Home):**
   - **Morning (`05:00–12:59`, unlogged):** Home opens directly to the **10-Second Morning Calibration** (4 taps → today's gentle energy curve). Once logged, collapses into a single serene **Today's Energy & Next-Class Card**.
   - **Evening Wind-Down (`20:30–23:59`):** Home opens to **1 Calm Question + 1 Primary Action**, hiding all morning charts and setup clutter.
   - **Late-Night Recovery (`00:00–05:00`):** Automatically defaults Home into **Zero-Guilt Late-Night Recovery** (remaining protected sleep hours + 1-box Brain Dump + "放下手机去睡"), eliminating the need for a separate `深夜护航` bottom tab.
2. **Single-Trigger Branching (*"今晚是什么让你还不想睡？"*):**
   - Instead of rendering Me-Time + DDL + Phone Friction simultaneously, ask **one gentle routing prompt** (pre-selected by context—e.g. if Canvas has a DDL due within 48h, softly highlight *"作业/DDL 还没收尾"*):
     - **Branch A (`想留点自己的时间` / RBP):** Expands *only* the sculptural **15-min Guilt-Free Me-Time Ring** + optional brown noise + breakpoint note.
     - **Branch B (`DDL 还没收尾`):** Expands *only* **1 single priority task card** at a time (write tomorrow's concrete first line → "封存到明天" → reveal next if any).
     - **Branch C (`停不下手机`):** Launches the **60-second Breathing / 10-sec Pause + "放下手机，明早再看" switch**.
   - **Why this boosts Day 1–7 adherence:** Reduces simultaneous interactive inputs on screen from **12+ to <= 3**, matching Cognitive Load Theory (`germane` self-reflection without `extraneous` dashboard clutter).

---

## 2. Copy & Emotional Tone Audit ("Research Paper" → "Human Ally")

Across the live UI, internal research concepts and engineering names leaked into user-facing copy. Below is every verified occurrence and its recommended human-first replacement:

| File & Line | Current User-Facing Copy | Diagnosis (Why It Hurts) | Recommended Natural Student Copy |
|---|---|---|---|
| [EveningSafeHarbor.tsx#L405](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/EveningSafeHarbor.tsx#L405) | `写下明早接手的第一小步，大脑就不用整晚悬着（Scullin 卸载法）` | Academic citation `(Scullin 卸载法)` reminds students they are lab subjects. | `写下明早接手的第一行动作，今晚的大脑就可以先下班了` |
| [EveningSafeHarbor.tsx#L667](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/EveningSafeHarbor.tsx#L667) | `如果躺下后还是想滑手机（If-Then 预案）` | Psychology jargon `(If-Then 预案)` feels robotic. | `躺下后如果还是想摸手机，提前给自己留个小退路` |
| [CircadianArc.tsx#L91](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/ui/CircadianArc.tsx#L91) | `基线观察期` / `夜间护航中` | `基线观察期` exposes clinical trial phase to regular users on Day 1. | `先看看这几天的自然节奏` / `今晚陪你慢慢收尾` *(move pilot phase toggle to `?pilot=1`)* |
| [ConnectSetup.tsx#L477-L489](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/ConnectSetup.tsx#L477-L489) | `基线观察期（Day 18–21）` / `主动护航期（Day 21–28）` / `4 周实验设置与数据导出` | Looks like an admin console on every student's phone. | Hide behind a discreet **`研究试测模式 (?pilot=1)`** toggle or footer link; regular classmates only see **`我的作息记录导出`**. |
| [MorningCheckin.tsx#L474-L480](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/MorningCheckin.tsx#L474-L480) | `平均 SQS` / `节律稳度 SRI` | Acronyms `SQS` and `SRI` have zero intuitive meaning to students. | `近期睡感` (`7.8/10`) / `作息规律度` (`92%`) |
| [ConnectSetup.tsx#L260-L322](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/ConnectSetup.tsx#L260-L322) | `连接 Dela、Canvas 与 iPhone` / `未检测到本机 Dela` / `./ios-kit/sync-from-dela.sh` | Exposes author's personal macOS local tool (`Dela`) and CLI script to Vercel iPhone visitors who don't use Dela. | Auto-hide `Dela` card when `VERCEL=1 && !delaStatus.available`; only show **`从交大 Canvas 导入 DDL`** + **`iPhone 健康自动同步`** (with optional collapsed *"桌面伴侣同步"* for Dela users). |
| [ConnectSetup.tsx#L394-L423](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/ConnectSetup.tsx#L394-L423) | `支持 Tier A（Apple Watch...）与 Tier B...` / `Webhook URL (POST)` / `请求头 x-sleep-token` | Internal architecture labels (`Tier A/B`) + raw HTTP headers intimidate non-CS students. | `支持 Apple Watch 睡眠分期，也兼容华为/小米同步到「苹果健康」的睡眠时长` + 1-click **"复制配置口令"** + **"打开预设快捷指令"** button. |

---

## 3. Zero-Friction Value & Cold-Start Experience ("30-Second First-Night Aha")

### 3.1 Current Cold-Start Friction Observed
In [store.ts#L60-L88](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/lib/store.ts#L60-L88) and [NightHarborApp.tsx#L83-L92](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/NightHarborApp.tsx#L83-L92):
- A first-time SJTU classmate receives **4 hardcoded fake demo DDLs** (`buildDemoSjtuDeadlines`) mixed straight into their main screen, making it unclear whether these are real or sample items.
- Simultaneously, a `90s 早八校准` pill asks them to configure chronotype, 7-day 8 AM class grid, 2 friction helpers, and Safari A2HS before they have felt any benefit.
- Worse, in [EveningSafeHarbor.tsx#L71-L72](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/EveningSafeHarbor.tsx#L71-L72), `secondsLeft` initializes once from `profile.meTimeMinutes`, so changing Me-Time duration in settings doesn't even update the timer without a manual reset.

### 3.2 Redesigned Progressive Day 1 → Day 3 → Day 7 Funnel
1. **Minutes 0–1 (Night 1 Instant Aha — Zero Setup Required):**
   - Show **1 calm greeting + 1 immediate micro-relief**: *"今晚你想先做哪一件？"*
     - **"卸下一件压在心里的事"** → 1 clean input box (*"写下明早第一行动作，先把它放到明天"*), tap **"先停在这里"** → satisfying glass seal animation + calm goodnight card.
     - **"给自己 15 分钟无负罪感的独处"** → launches the Me-Time countdown + ambient brown noise immediately.
   - Replace silent demo DDL injection with a **non-intrusive empty state**: *"还没有同步交大 Canvas（也可以现在手动记 1 件明天要做的事，或点此预览交大示例）"*.
2. **Day 2 Morning (Habit Hook):**
   - 10-second calibration → immediately rewards the student with a **personalized afternoon nap / heavy-work pacing tip** (*"昨晚睡了 6.2h，下午 14:00 适合做机械整理"*).
3. **Day 2–3 Evening (Contextual Progressive Disclosure):**
   - *Only after* the student has logged >= 1 night (proven value!), surface a soft dismissible card: *"想不想自动读取你的交大 Canvas 作业和早八提醒？30 秒连好"* (linking Canvas `.ics` or Safari A2HS).
   - Defer iPhone Shortcuts automation until **Day 3–4** for iOS Watch/band users who want hands-free morning prefill.

---

## 4. Real-World SJTU Campus, Social Warmth & Technical Blockers

### 4.1 Mainland China `*.vercel.app` Blocking & Campus Access
- **Evidence (`11` §4 & web verification):** `*.vercel.app` subdomains suffer DNS pollution/throttling in mainland China (confirmed by sandbox proxy timeouts to `https://web-inky-eta-97.vercel.app`). Sharing a `*.vercel.app` URL directly in SJTU WeChat groups will cause blank screens or timeouts for classmates on campus Wi-Fi / 5G without VPN.
- **Concrete Low-Cost Fixes:**
  1. **Fastest (1–2 hours, ~¥10–50/yr):** Bind a custom domain (avoiding `vercel.app` DNS block) + route via **Cloudflare / EdgeOne** or deploy directly to **Zeabur (HK/Singapore)** / **Sealos** so students open it in `< 1s` inside Safari without VPN.
  2. **Campus LAN / Domestic Mirror:** For internal `N=15–30` SJTU pilot, host behind a domestic lightweight cloud server / Tencent CloudBase (note ICP `备案` applies to mainland custom domains; Hong Kong edge or university-hosted subdomain avoids personal ICP delay).

### 4.2 Vercel `/tmp` Ephemeral Storage & Multi-User Shortcut Routing Bug
1. **Ephemeral `/tmp` Loss (`11` §4):** On Vercel without `UPSTASH_REDIS_REST_URL`, data lives in `/tmp/night-harbor-store/<uid>.json` and **vanishes on serverless cold starts**.
   - **Fix (5 min, $0):** Provision free **Upstash Redis** via Vercel Marketplace and set `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` — [store.ts](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/lib/store.ts) already implements `UpstashRestAdapter`!
2. **Broken Multi-User iPhone Shortcut Routing (`ConnectSetup.tsx:89-92` + `visitor.ts:53-55`):**
   - On `VERCEL=1`, browser visitors get isolated `nh_<hex>` cookies, **but** [ConnectSetup.tsx#L89-L92](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/ConnectSetup.tsx#L89-L92) displays `webhookUrl` as `${window.location.origin}/api/health/apple-shortcut` **without `?uid=${profile.id}`**.
   - Because Apple Shortcuts does not carry browser `nh_uid` cookies, [visitor.ts#L53-L55](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/lib/visitor.ts#L53-L55) routes every classmate's Apple Health sync into `sjtu_default_user` instead of their own account!
   - **Fix:** Append `?uid=${encodeURIComponent(profile.id)}` to `webhookUrl` in `ConnectSetup.tsx` (and generate a per-user random `shortcutToken` in `createInitialSnapshot` instead of static `"sjtu-sleep-dev-token"`).

### 4.3 React `#418` Hydration Mismatch (Exact Code Root Cause)
Live browser console reports React error `#418` (hydration text/DOM mismatch). Direct inspection identified the exact culprits:
- [NightHarborApp.tsx#L75-L81](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/NightHarborApp.tsx#L75-L81): `useState(() => getShanghaiNowParts())` + [NightHarborApp.tsx#L85-L89](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/NightHarborApp.tsx#L85-L89): `useSyncExternalStore(..., () => true)` changes `showOnboardingPrompt` between SSR (`true` -> hidden) and client (`false` -> visible button!).
- [EveningSafeHarbor.tsx#L171](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/EveningSafeHarbor.tsx#L171), [CircadianArc.tsx#L95](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/ui/CircadianArc.tsx#L95), and [LateNightRecovery.tsx#L26,L88](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/LateNightRecovery.tsx#L26): render `nowParts.hhmm` (`现在 18:47`) and `formatDueRelative(item.dueAt)` ([types-ui.ts#L179](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/components/types-ui.ts#L179)) directly during render using `new Date()` / `Date.now()`. Any 1-second tick across a minute/hour boundary between SSR and hydration triggers `#418`.
- **Fix:** Pass `serverNowIso` from `HomePage` (`page.tsx`) as initial state, and update live clocks / `localStorage` flags strictly inside `useEffect` after mount.

### 4.4 Missing Passive / Ambient Social Warmth (Anti-"卷" Solidarity)
`02-social-competitor-research.md` (§1.1) reveals SJTU students stay up at 3 AM partly from dorm/东下院 peer contagion (*"三个室友都还在地上"*). Yet competitive leaderboards or SleepTown shared houses trigger shame and cheating.
- **Opportunity:** Add **anonymous ambient presence**—one quiet line on the Evening/Recovery screen: *"此刻交大还有 14 位同学正准备泊岸休息"* (backed by a simple rolling 2-hour counter in Upstash/store, zero usernames, zero comparison). It transforms sleeping earlier from *"falling behind peers"* into *"shared quiet permission."*

---

## 5. Impact × Effort Priority Matrix (Top 8 Optimizations)

| Priority | # | Optimization Item | Target Impact | Effort | Concrete Acceptance Criterion |
|---|---|---|---|---|---|
| **P0**<br>*(Before Showing More Classmates)* | **1** | **Component Subtraction & Single-Trigger Branching (UI v3)** *(coordinate with `ui-designer` `12`)* | Eliminates dashboard overwhelm; cuts primary bedtime screen to `<= 3` interactive elements | Medium (1–2d) | Primary evening view fits cleanly on 1 mobile viewport; onboarding/Dela/export moved out of main flow into top-right sheet. |
| **P0**<br>*(Before Showing More Classmates)* | **2** | **Fix React `#418` Hydration + Remove Fake Demo Auto-Injection** | Eliminates console hydration errors & confusing fake CS/Math DDLs on cold start | Small (0.5d) | Zero console `#418` warnings across minute boundaries; new visitors see clean 1-step prompt with optional "加载示例" toggle. |
| **P0**<br>*(Before Showing More Classmates)* | **3** | **Humanize Copy & Hide Researcher/Dela Plumbing** | Removes `Scullin`/`If-Then`/`SRI`/`基线观察期`/`Dela CLI` leaks from normal users | Small (0.5d) | Zero academic acronyms or local CLI commands visible unless `?pilot=1` is enabled or local Dela DB is actually detected. |
| **P0**<br>*(Before Showing More Classmates)* | **4** | **Mainland China Reachability (Custom Domain / Zeabur / Domestic Mirror)** | Unblocks SJTU campus Wi-Fi & WeChat-to-Safari opening without VPN | Small (0.5d) | Opens in `< 2s` on SJTU campus network & mainland 5G without VPN. |
| **P1**<br>*(Before 10-Day Pilot Launch)* | **5** | **Attach Upstash Redis + Fix `?uid=` Shortcut Webhook Routing** | Prevents `/tmp` data loss across pilot days & fixes classmate Apple Health sync isolation | Small (0.5d) | Multi-day persistence survives Vercel redeploy/cold start; Shortcut POST from Visitor B updates Visitor B's `latestSession` only. |
| **P1**<br>*(Before 10-Day Pilot Launch)* | **6** | **Time-of-Day Routing & Progressive Day 1→3→5 Onboarding** | Cuts Night-1 abandonment (`TTFV < 30s`) by deferring `.ics`/Shortcuts until Day 2–3 | Medium (1d) | Night-1 user completes first Safe Harbor seal or Me-Time in `<= 2` taps without seeing 90s calibration modal first. |
| **P1**<br>*(Before 10-Day Pilot Launch)* | **7** | **In-App Pilot Consent & Day 18/28 Micro-Battery Trigger (`?pilot=1`)** | Embeds `06-pilot-validation-kit.md` consent + BPS-9/WSPS-6/ISI-3 cleanly for pilot cohort | Medium (1d) | Pilot cohort completes consent + pre/post battery inside the same link without jumping across lost external forms. |
| **P2**<br>*(Post-Pilot Iteration)* | **8** | **Anonymous Ambient Campus Presence ("此刻交大有 N 位同学准备泊岸")** | Counteracts 3 AM dorm/东下院 peer-pressure contagion without streak guilt | Small (0.5d) | Rolling 2h anonymous count displayed calmly on Evening & Recovery screens; zero user IDs or leaderboards exposed. |
