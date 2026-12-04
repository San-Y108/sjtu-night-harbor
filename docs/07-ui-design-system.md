# 07 — UI Design System, Micro-Copy Library & Mobile-First Architecture

> **Product:** 夜泊（Night Harbor）— SJTU College Student Sleep Support Mobile-First PWA  
> **Target Audience:** Shanghai Jiao Tong University (SJTU) undergraduate & graduate students facing (1) Revenge Bedtime Procrastination (报复性熬夜), (2) Canvas DDL Crunch / Unable to Wrap Up (DDL 无法收尾), and (3) Bedtime Phone Scrolling (单纯放不下手机).  
> **Design Grounding:** [docs/02-social-competitor-research.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/02-social-competitor-research.md) (§6 Psychological-Safety UI Principles) & [docs/04-requirements-clarification-and-roadmap.md](file:///Users/yanshuo/Desktop/syl睡眠项目/docs/04-requirements-clarification-and-roadmap.md) (§2–§3).

---

## 0. Design Critique & Anti-Template Calibration (`frontend-design`)

Before locking tokens and layouts, we deliberately reject generic SaaS/productivity dark-mode defaults:
- **Rejected generic tropes:** Cold `#000000` / `#0B0B0B` backgrounds; neon acid-green or cold `#3B82F6` blue glare (which suppresses melatonin and feels clinical at midnight); identical stacked SaaS cards with uniform shadows; ALL-CAPS tracked eyebrows above every heading; middle-dot metadata soup (`A · B · C`); trailing `→` arrows on every button; and punitive red streak counters.
- **Chosen signature identity ("Warm Desk-Lamp Sanctuary / 夜泊灯影"):**
  - The interface feels like a **quiet, warm-lit dorm desk lamp at 23:30** — deep indigo-obsidian ground paired with warm parchment/moonlight cream typography and soft desk-lamp amber highlights.
  - **One memorable ritual moment:** The **Safe Harbor Seal（安全封存仪式）**. When a student writes a single concrete next-morning first step (`Scullin et al., 2018`) for an unfinished Canvas DDL and taps「封存到明天」, the card smoothly compresses into a calm sealed bookmark slotted into tomorrow's free window—visibly closing the Zeigarnik loop without dumping overdue tasks at midnight.
  - **Asymmetric hierarchy:** One dominant primary action surface per screen (`rounded-2xl`), separated lists with subtle 1px twilight hairlines (`#292D3E`) instead of nested cards, and tactile pill controls for 10-second morning check-ins.

---

## 1. Twilight Psychological-Safety Visual System

### 1.1 Color Tokens (Zero Harsh Blue Glare, Zero Punitive Red)

All surfaces maintain WCAG AA legibility at low screen brightness (10–25% iPhone brightness in a dark dorm) without high-contrast halation or blue-wavelength spikes.

| Token Name | Hex Value | CSS Variable | Semantic Role & Usage Rules |
|---|---|---|---|
| **Twilight Ground** | `#10121B` | `--bg-ground` | Deep warm indigo-obsidian canvas. Never pure `#000000` (prevents OLED smear & harsh contrast). |
| **Harbor Surface** | `#181B28` | `--bg-surface` | Primary resting container (Safe Harbor panel, Morning check-in sheet, bottom dock). |
| **Elevated Slate** | `#212536` | `--bg-elevated` | Interactive pills, active timer card, modal drawers. |
| **Hairline Border** | `#2C3147` | `--border-subtle` | 1px structural dividers; encodes section boundaries without heavy box shadows. |
| **Moonlight Cream** | `#F2EDE4` | `--text-primary` | Primary copy & headings. Warm paper cream instead of harsh `#FFFFFF`. |
| **Mist Grey** | `#ABA7A0` | `--text-secondary` | Supportive explanations, timestamps, pacing guidance. |
| **Dim Ink** | `#74727A` | `--text-muted` | De-emphasized metadata, disabled states, quiet placeholders. |
| **Desk-Lamp Amber** | `#E0A458` | `--accent-amber` | Primary action CTA, 15-min Me-Time glow, Safe Harbor seal stamp, active timer arc. |
| **Amber Soft Wash** | `rgba(224, 164, 88, 0.14)` | `--accent-amber-soft` | Subtle warm tint for active focus states & selected chips. |
| **Night Sage** | `#7CA98E` | `--accent-sage` | Completed / parked DDL badge, Apple Health live sync indicator, circadian recovery cues. |
| **Sage Soft Wash** | `rgba(124, 169, 142, 0.14)` | `--accent-sage-soft` | Calm confirmation fills (zero confetti/arcade flash). |
| **Dusk Lavender** | `#9298BE` | `--accent-dusk` | Sleep stages, Late-Night Recovery breathing halo, subtle schedule markers. |
| **Warm Terracotta** | `#D4836A` | `--accent-warm-alert` | Replaces harsh error/danger reds (`#EF4444` is **strictly banned**). Used gently only for < 24h Canvas DDLs or WeChat browser gate warnings. |

### 1.2 Typography & Type Scale

- **Display / Sanctuary Affirmation Family:** `"Noto Serif SC", "Songti SC", "STSong", Georgia, serif` — reserved *exclusively* for the nightly sanctuary greeting, sealed Safe Harbor note, and compassionate morning pacing headline so the product reads as an empathetic companion rather than an admin dashboard.
- **UI & Body Family:** `"PingFang SC", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif` — high legibility for Chinese micro-copy at 14–16px on iPhone Retina displays.
- **Numeric Discipline:** `font-variant-numeric: tabular-nums` on countdowns (`15:00`), target bedtimes (`23:45`), and Sleep Quality Scale (`0–10`) pickers so digits never jitter during countdowns.

| Role | Size / Line-Height | Weight | Notes |
|---|---|---|---|
| **Sanctuary Title** | `22px / 30px` (`1.375rem`) | `600` (Serif) | Screen header / evening anchor message; max ~18 CJK chars. |
| **Section Heading** | `16px / 24px` (`1rem`) | `600` (Sans) | Plain Chinese sentence case; no tracked ALL-CAPS labels. |
| **Timer / Metric** | `36px / 42px` (`2.25rem`) | `500` (Sans `tabular-nums`) | Used strictly for the Me-Time countdown or remaining sleep block in Recovery mode. |
| **Body Copy** | `14px / 22px` (`0.875rem`) | `400` | Max line width `62ch` on desktop preview; comfortable reading in dark rooms. |
| **Caption / Helper** | `12px / 18px` (`0.75rem`) | `400` | Supportive micro-guidance (e.g., "仅保存在本地与实验加密区"). |

### 1.3 Motion, Touch Targets & Accessibility Floor

- **Touch Targets:** Minimum `44px × 44px` (`min-h-[44px]`) for all interactive pills, check-in taps, and bottom navigation items—critical for one-handed thumb use in bed.
- **Safe Area & Mobile Shell:** Constrained mobile-first column (`max-w-[430px] mx-auto`) with `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` padding for iPhone Home Indicator & Dynamic Island.
- **Restrained Motion:** Zero bounce/spring overshoot at night. Only two deliberate motion moments:
  1. **Safe Harbor Seal transition** (`280ms cubic-bezier(0.22, 1, 0.36, 1)`) compressing a parked DDL card.
  2. **4-7-8 / Slow Breathing Halo** (`8s` slow opacity & scale pulse) in Late-Night Recovery mode, automatically disabled under `prefers-reduced-motion: reduce`.

### 1.4 Six Psychological-Safety UI Rules (Hard Guardrails)

1. **Zero Punitive Streak Counters:** No "连续早睡 X 天" fire icons, no collapsing houses, no red "破戒/失败" badges. History displays *anchored nights* gently without resetting to zero on DDL nights.
2. **Anytime Wind-Down Entry:** Whether it is `22:45` or `02:30`, the user can immediately activate wind-down or Late-Night Recovery without locked-out time gates.
3. **Never Dump Raw Overdue DDLs After 22:00:** Evening Hub displays at most the top 1–3 imminent items inside a calming triage container; full Canvas lists live in the dedicated `连接与同步` tab.
4. **Legitimize Me-Time Before Bed:** The 15-minute Guilt-Free Me-Time timer is celebrated as a deliberate decompression buffer, never framed as "wasted screen time".
5. **Anti-Bloat Calm Surface:** Zero social feeds, zero leaderboards, zero ad banners, zero paywall popups.
6. **Ally, Not Warden:** Morning check-in never outputs a shaming score ("睡眠不及格"); it translates last night's sleep duration + SQS into compassionate daytime energy pacing.

---

## 2. "Ally, Not Warden" Chinese UI Micro-Copy Library

All copy uses conversational, active, non-judgmental Chinese. Verbs stay consistent from button label to confirmation toast.

### 2.1 Me-Time Window（无负罪感专属时光 — 对应诱因 #1 报复性熬夜）

| Moment | Micro-Copy (Chinese) | Rationale |
|---|---|---|
| **Section Title** | `留给自己的 15 分钟` | Grants autonomy before sleep; avoids "睡前戒断倒计时". |
| **Helper Subtitle** | `白天一直在赶课和任务，这 15 分钟只属于你。不用内疚，时间到了我再轻声提醒。` | Validates autonomy deficit (`Wang et al., 2026`) without lecturing. |
| **Start CTA** | `开始 15 分钟专属时光` | Active, clear verb matching timer state. |
| **Breakpoint Input Placeholder** | `记个断点（如：看到 12:40，明天午休继续）` | Resolves Zeigarnik unfinished-entertainment pull. |
| **Timer Complete Banner** | `专属时间到了。进度已帮你留在书签里，现在切换成闭眼只听不看的休息节奏吧。` | Gentle handoff rather than Opal-style hard lockout. |
| **Extend Once Option** | `再多留 5 分钟收尾` | Preserves autonomy (`Olson et al., 2022`) instead of triggering rage-quit. |

### 2.2 Safe Harbor DDL Parking（安全泊岸封存 — 对应诱因 #2 DDL 无法收尾）

| Moment | Micro-Copy (Chinese) | Rationale |
|---|---|---|
| **Section Title** | `把今晚的 DDL 安全停靠` | Framing sleep as *parking safely* rather than abandoning work. |
| **Empty / All Clear State** | `今晚没有压线任务，脑子可以放心下班了。` | Warm closure cue. |
| **Scullin Prompt Label** | `明早接手的第一小步（越具体越好）` | Implements `Scullin et al. (2018)` concrete action offloading. |
| **Scullin Input Placeholder** | `例如：明早 09:30 打开 Lab3 文档，先把 Methods 两段写完` | Models concrete, friction-free next step. |
| **Tomorrow Slot Selector** | `预留明日接管时段` → options: `明早 09:30` / `明早 10:30` / `午休后 13:30` / `明晚 19:00` | Gives tangible certainty so the user dares to close the laptop. |
| **Park CTA** | `封存到明天` | Clear action verb. |
| **Mark Done CTA** | `已完成，移出今晚` | 1-tap closure for `.ics` lack of submission status. |
| **Sealed Confirmation** | `已安全封存至明早 09:30。继续死磕不如睡一觉，明天交给我们接管。` | Reinforces physiological ROI of closing the laptop. |

### 2.3 02:30 AM Late-Night Recovery（深夜护航模式 — 零羞耻兜底）

| Moment | Micro-Copy (Chinese) | Rationale |
|---|---|---|
| **Entry Trigger Pill** | `已经很晚了？进入深夜护航` | Always reachable; zero shame. |
| **Header Greeting (00:30–04:30)** | `不管现在几点，愿意停下来休息就已经很棒了。` | Eliminates SleepTown-style "what-the-hell" spiral (`Sirois et al., 2018`). |
| **Protected Sleep Calc** | `如果现在放下手机，还能稳稳护住约 5.5 小时恢复睡眠` | Shifts attention to what can still be protected tonight. |
| **Brain Dump Prompt** | `脑子里还在转的话，先倒在这里（不用整理）` | Externalizes racing thoughts before lights out. |
| **Breathing Cue** | `跟着光晕慢慢呼吸 3 次：吸气 4 秒 · 屏息 4 秒 · 呼出 6 秒` | Downregulates sympathetic arousal. |
| **Primary Exit CTA** | `放下手机，保护剩下的睡眠` | Matches `Grüning et al. (2023)` explicit exit phrasing. |
| **If-Then Phone Anchor** | `如果待会儿又想滑屏幕 → 先把手机扣在够不着的地方，只听声音闭眼。` | Embeds MCII implementation intention right at bed entry. |

### 2.4 Compassionate Morning Calibration & Energy Pacing（晨间 10 秒校准与精力配速）

| Moment | Micro-Copy (Chinese) | Rationale |
|---|---|---|
| **Header** | `早安，花 10 秒校准今天的节奏` | Frames morning check-in as daily calibration, not a sleep exam. |
| **Apple Health Prefill Pill** | `已从 iPhone 健康自动读取昨晚记录（Apple Watch 阶段 + HRV）` / `已读取手环同步的睡眠时长` | Transparent Tier A vs. Tier B feedback. |
| **Sleep Quality Scale (0–10)** | `昨晚睡得踏实吗？（0 极差 – 10 极稳）` | Validated single-item SQS (`Snyder et al., 2018`). |
| **Morning Energy (1–5)** | `此刻精力感觉` → `1 很沉` / `2 偏累` / `3 还行` / `4 清醒` / `5 充沛` | Low-burden somatic anchor. |
| **Pacing Advice (< 6h Sleep)** | `昨晚只护住了 5.2 小时睡眠。今天不用硬撑满负荷：把需要动脑的作业放在上午 10 点前，13:15 留 20 分钟闭目小憩，今晚我们提前半小时收工。` | Compassionate Ally pacing; prevents orthosomnia helplessness. |
| **Pacing Advice (>= 7h Sleep)** | `昨晚睡够了 7.4 小时，节律稳稳接住了。趁上午精力在线，优先推进昨晚封存的那一步。` | Connects sleep directly to daytime execution payoff. |

### 2.5 Root-Cause Tagger & Onboarding / Browser Gate

| Context | Micro-Copy (Chinese) |
|---|---|
| **1-Tap Cause Tagger** | `今晚是什么让你还没睡？` → `想留点自己的时间` (`rbp`) / `DDL 还没收尾` (`ddl`) / `单纯停不下手机` (`phone`) |
| **WeChat WebView Gate** | `微信内置浏览器无法开启桌面提醒与后台计时。请点击右上角「···」→「在默认浏览器（Safari）中打开」，15 秒即可添加到主屏幕。` |
| **Safari A2HS Banner** | `点底部「分享」图标 ↑ → 选择「添加到主屏幕」，即可像原生 App 一样零打扰使用并接收睡前轻提醒。` |
| **Pick 2 Friction Helpers** | `选 2 个最顺手的减速带（不锁死手机，只帮你缓一拍）` |

---

## 3. Mobile-First Information Architecture & 5-Screen Flows

### 3.1 Navigation Structure (4-Tab Calm Dock + Anytime Modal/Mode)

To prevent multi-level menu bloat, the PWA uses a clean **4-destination bottom dock** (`56px` + `safe-area-bottom`), plus an anytime **Late-Night Recovery** overlay/mode reachable directly from the Evening Hub:

1. **今夜泊岸 (Evening Safe Harbor Hub)** — Default active tab (`18:00–04:59` or primary home).
2. **晨间校准 (10s Morning Calibration)** — Default active tab (`05:00–13:59` if today's check-in isn't logged yet, always 1-tap switchable).
3. **深夜护航 (Late-Night Recovery)** — Accessible both via an empathetic pill inside `今夜泊岸` and as a dedicated calm full-screen sanctuary when opened after `00:00`.
4. **连接与同步 (Canvas & iPhone Setup)** — Manages SJTU Canvas `.ics` feed, full DDL list, iPhone Apple Health Shortcuts, Profile ("Pick 2" helpers + 8 AM class schedule), and Pilot CSV/JSON export.
*(Onboarding & WeChat/Safari A2HS runs as Screen 0/1 on first launch or whenever `?onboarding=1` / incomplete profile is detected, and remains re-openable from Settings.)*

### 3.2 ASCII Wireframes & Screen Flows

#### Screen 1: Guided Onboarding & Safari A2HS Flow (< 90s)

```text
+---------------------------------------+
| [WeChat Gate Banner if MicroMessenger]|
|  点右上角 ··· -> 在 Safari 中打开     |
+---------------------------------------+
| 夜泊 · 90 秒校准你的交大作息          |
| 不打卡、不清零、不把你锁死在手机外    |
|                                       |
| 1. 你的作息偏好                       |
|  (早起型) (中间型) [晚睡猫头鹰]       |
|                                       |
| 2. 本周哪些天有早八？                 |
|  [一] [二]  三  [四]  五   六   日    |
|  目标上床已校准：23:45（早八前留足7h）|
|                                       |
| 3. 选 2 个睡前减速带（已选 2/2）      |
|  [✓] 23:30 屏幕自动切灰度             |
|  [ ] 充电线放到书桌/离床 2 米         |
|  [✓] 打开短视频先缓 10 秒再决定       |
|  [ ] 室友入睡后开启耳塞+暗屏模式      |
|                                       |
| 4. 添加到 iPhone 主屏幕（15 秒）      |
|  [点下方分享 ↑] -> [添加到主屏幕]     |
|                                       |
| [     完成设置，进入今夜泊岸     ]    |
+---------------------------------------+
```

#### Screen 2: Evening Safe Harbor Hub (`今夜泊岸`)

```text
+---------------------------------------+
| 今夜泊岸               目标 23:45 入睡|
| 明早有早八 · 已为你预留 7.2h 睡眠窗   |
|---------------------------------------|
| 今晚如果卡住了，主要是因为？          |
| [留点自己时间] [DDL收尾] [停不下手机] |
|---------------------------------------|
| ╭───────────────────────────────────╮ |
| │ 留给自己的 15 分钟      15:00     │ |
| │ [ 断点书签：例如看到 12:40...   ] │ |
| │ [   开始 15 分钟专属时光        ] │ |
| ╰───────────────────────────────────╯ |
|---------------------------------------|
| 把今晚的 DDL 安全停靠（最多显 2 项）  |
| ┌───────────────────────────────────┐ |
| │ [CS2309] Lab 3 实验报告   明晚23:59│ |
| │ 明早第一小步：                    │ |
| │ [ 明早 09:30 写 Methods 两段    ] │ |
| │ 时段：[09:30] [10:30] [13:30]     │ |
| │ [ 完成 ]          [ 封存到明天 ]  │ |
| └───────────────────────────────────┘ |
|---------------------------------------|
| 如果待会儿又想滑手机（If-Then 预案）  |
| [如果躺下想刷小红书 -> 先呼吸3次看书签]|
|---------------------------------------|
| [合上电脑，准备休息]  [深夜护航模式]  |
+---------------------------------------+
| [今夜泊岸]  [晨间校准]  [深夜]  [连接]|
+---------------------------------------+
```

#### Screen 3: Late-Night Recovery Mode (`深夜护航`)

```text
+---------------------------------------+
|                            [返回泊岸] |
|                                       |
|         (  温暖呼吸光晕  )            |
|        吸气 4s · 呼气 6s              |
|                                       |
|  不管现在几点，愿意停下来休息就已经   |
|  很棒了。                             |
|                                       |
|  此刻放下手机，还能稳稳护住           |
|           5.5 小时 恢复睡眠           |
|                                       |
|  脑子里还在转的事，先倒在这里：       |
|  ┌─────────────────────────────────┐  |
|  │ 明早记得把 Lab 3 数据导出发队友 │  |
|  └─────────────────────────────────┘  |
|                                       |
|  [   放下手机，保护剩下的睡眠    ]    |
+---------------------------------------+
```

#### Screen 4: 10-Second Morning Calibration & Pacing (`晨间校准`)

```text
+---------------------------------------+
| 早安，花 10 秒校准今天的节奏          |
| [✓] 已从 Apple Health 同步（Watch HRV）|
|---------------------------------------|
| 昨晚大约几点放下手机闭眼？  [ 00:15 ] |
| 今早醒来时间                [ 07:35 ] |
| 大约多久睡着（SOL）？                 |
|  [ <10分 ] [ 10-20分 ] [ 20-40分 ] [40+]|
|                                       |
| 昨晚睡得踏实吗？（SQS 0–10）          |
|  0  1  2  3  4  5  6  [7]  8  9  10   |
|                                       |
| 此刻精力感觉（1–5）                   |
|  (1 很沉) (2 偏累) [3 还行] (4) (5)   |
|                                       |
| [          保存今早校准          ]    |
|---------------------------------------|
| ╭── 今日精力配速（盟友建议）────────╮ |
| │ 护住 6.9h · 距目标晚了 30 分钟    │ |
| │ 上午精力较好，优先处理昨晚封存的  │ |
| │ Lab 3 Methods；14:00 适合做机械   │ |
| │ 整理，今晚无需靠熬夜补偿。        │ |
| ╰───────────────────────────────────╯ |
+---------------------------------------+
```

#### Screen 5: Canvas `.ics` & iPhone Shortcuts Setup (`连接与同步`)

```text
+---------------------------------------+
| 连接与同步                            |
|---------------------------------------|
| 1. SJTU Canvas 日程 (.ics)            |
|  [ https://oc.sjtu.edu.cn/feeds/... ] |
|  [ 同步 Canvas ]   [ 加载交大示例DDL ]|
|  + 快速手动加一条 DDL                 |
|  当前 DDL（支持 1-tap 完成 / 封存）   |
|  • OS Lab 3 报告 [完成] [封存]        |
|---------------------------------------|
| 2. iPhone Apple Health 快捷指令同步   |
|  状态：等待同步 / 上次同步 07:42 TierA|
|  个人 Token：[ sjtu-xxxx... ] [复制]  |
|  Webhook：  [ /api/health/apple-... ] |
|  • 快捷指令 #1：早安睡眠 + HRV 自动传 |
|  • 快捷指令 #2：23:00 刷手机 10s 暂停 |
|  • 兜底方案：[订阅 .ics 睡前提醒日历] |
+---------------------------------------+
| 3. 个人设置与 4 周实验数据导出        |
|  实验阶段：[基线观察] / [主动护航]    |
|  [ 导出 CSV ]        [ 导出 JSON ]    |
|  [ 重新运行 90 秒引导设置 ]           |
+---------------------------------------+
```


---

## 4. v2 Open-Source Visual Upgrade Spec (Spatial Twilight & Craft Overhaul)

To eliminate the flat, stacked single-column box feel of v1 while keeping zero harsh glare and zero punitive streak triggers, v2 adopts deliberate primitives inspired by leading open-source React/Tailwind ecosystems (`shadcn/ui`, `Magic UI`, `Aceternity UI`, `Origin UI`, `remvze/moodist`) and calming consumer sleep craft (Apple Sleep circular arc, Oura/Rise circadian energy wave, Endel breathing orb).

### 4.1 Open-Source Patterns & Custom Primitives (`web/src/components/ui/`)

| Primitive | Open-Source & Product Inspiration | Visual Behavior & Twilight Constraints |
|---|---|---|
| `cn.ts` | `shadcn/ui` (`clsx` + `tailwind-merge`) | Deterministic conditional class composition without specificity collisions. |
| `TwilightAurora.tsx` | Aceternity UI `AuroraBackground` + `remvze/moodist` calm night canvas | Ultra-low-luminance layered radial twilight washes (amber desk-lamp warmth top-left, muted dusk indigo top-right) + faint static micro-starfield on `#090B12` deep midnight ground. Zero neon/blue-glare peaks; respects `prefers-reduced-motion`. |
| `GlassCard.tsx` | Linear / Aceternity translucent glass cards + Magic UI `BorderBeam` | `bg-white/[0.035] backdrop-blur-xl border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]` with subtle warm-amber `highlight` beam option for active focus surfaces. Replaces flat opaque `#181B28` stacked rectangles. |
| `CircadianArc.tsx` | Apple Sleep Bedtime Dial + Oura night window | 24-hour SVG orbital sleep-window arc (`targetBedtime -> wakeTimeTarget`), amber wind-down progress sweep, live current-time marker, and tomorrow's first-class anchor badge integrated inside the hero instead of a separate banner box. |
| `MeTimeRing.tsx` | Origin UI / SVG radial dial + `remvze/moodist` ambient soundscape bars | Sculptural circular SVG progress ring (`strokeDasharray` / `strokeDashoffset`) framing the large `tabular-nums` `15:00` countdown, tactile pill controls, and subtle animated sage audio bars when brown-noise fade is playing. |
| `EnergyWave.tsx` | Oura / Rise Science daytime circadian curve + custom SQS slider | Smooth SVG cubic Bezier curve mapping morning alertness → midday 13:30–14:20 nap dip → afternoon focus window → evening wind-down anchor, paired with a tactile Origin-style 0–10 SQS slider. |
| `BreathingOrb.tsx` | Endel organic audio/breathing orb + Framer Motion (`framer-motion`) | Multi-layered organic radial aurora orb pulsing on a calm 12-second physiological cycle (`吸气 4s · 停顿 2s · 呼气 6s`) with subtle concentric ripple rings (`prefers-reduced-motion` static fallback). |
| `FloatingDock.tsx` | Magic UI `Dock` / iOS 18 floating capsule tab bar | Floating frosted-glass pill (`rounded-full backdrop-blur-2xl`) above safe-area bottom with a `framer-motion` `layoutId="active-dock-pill"` spring indicator replacing the heavy full-width footer bar. |

### 4.2 Responsive Layout & Progressive Disclosure Architecture

- **Mobile (`< 768px`, iPhone Primary):** Single-column airy layout (`px-4`, generous vertical breathing room, `pb-28` clearance for the floating capsule dock, minimum `44px` touch targets).
- **Desktop (`md:` / `lg:`, `max-w-5xl` Editorial Bento):** Expands from the narrow 430px tunnel into a balanced 2-column twilight bento workspace:
  - **今夜泊岸 (Evening Hub):** Left column (7/12 or 5/12 asymmetric) anchors the Hero `CircadianArc` dial + `MeTimeRing` timer; right column houses Tomorrow's First-Class Anchor + Safe Harbor DDL Park cards (with glass "Sealed & Parked" stamp transition) + collapsible If-Then obstacle drawer (`AnimatePresence`).
  - **晨间校准 (Morning Calibration):** Left column holds the 10-second tactile sleep diary + SQS slider; right column renders the `EnergyWave` pacing curve + compassionate ally advice.
  - **Progressive Disclosure:** Uncalibrated onboarding banner becomes a compact top pill; If-Then obstacle selection and completed/submitted Canvas items collapse cleanly behind smooth Framer Motion disclosures so above-the-fold stays serene.
