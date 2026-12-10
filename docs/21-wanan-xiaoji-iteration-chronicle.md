# 晚安小记（`/sleep`）第二阶段完整迭代编年史（`#26 v2.6.0` -> `#34 v3.4.0`）

> 本文档延续 `docs/00` - `docs/20` 编号体系，接续 [20-product-evolution-chronicle.md](./20-product-evolution-chronicle.md)（第一阶段「夜泊 Night Harbor」`#01 v0.1.0` -> `#25 v2.5.0`），完整记录第二阶段主线 **「晚安小记」** 从立项到触感交互、微心理在线学习、Stage 2 反事实评估管线、Android `v1.5.0` 国内离线优先版，以及 `#34 v3.4.0` / Android `v1.7.0` 校园生态统一双包版的每一步迭代。
>
> - **公开仓库**：https://github.com/San-Y108/sjtu-night-harbor
> - **线上主入口**：https://sjtu-sleep-app.vercel.app/sleep （根域名 https://sjtu-sleep-app.vercel.app 自动跳转 `/sleep`）
> - **安卓双包下载与引导页**：https://sjtu-sleep-app.vercel.app/sleep?install=android （GitHub Releases `android-latest` 同时提供 `wanan-xiaoji.apk` 与 `wanan-xiaoji-cn.apk`：https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest ）
> - **配套文档**：[TEAM_PROGRESS_OVERVIEW.md](./TEAM_PROGRESS_OVERVIEW.md) | [ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md) | [android-cn/README.md](../android-cn/README.md) | [evolution-log.md](./evolution-log.md) | [22-micro-psychology-and-model-roadmap.md](./22-micro-psychology-and-model-roadmap.md) | [23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md)

---

## 九步演进总览表（`#26 v2.6.0` -> `#34 v3.4.0`）

| 序号 / 版本 | 日期与波次 | 参考提交 / 产物 | 核心里程碑 | 测试与终审 |
|---|---|---|---|---|
| **#26 `v2.6.0`** | `2026-12-06` | `c268e0a`（本地 Git 已归档） | 极简无 AI 感 `/sleep` 三页移动端底座、4 时段陪伴流、多源 DDL 与穿戴接入 | `verify-sleep-app.mjs` **5/5** + 旧版 **30/30** |
| **#27 `v2.7.0`** | `2026-12-06` | `7f32a8b`（本地 Git 已归档） | 抗心理逆反（Anti-Reactance）留存升级、Upstash Redis 持久化、独立上线 `sjtu-sleep-app.vercel.app` | `verify-sleep-app.mjs` **6/6** + 旧版 **30/30** |
| **#28 `v2.8.0`** | `2026-12-07 ~ 12-08` (Waves 1-2) | 3 份深度研究手册（共 1,309 行） | 逆人性机制 + 18 款跨行业软件闭环图谱、深夜 `00:15` 断点审计、30 天长期接受飞轮 | 静态核验全通、零 `U+00B7` 中点 |
| **#29 `v2.9.0`** | `2026-12-08` (Wave 3 `psych-loop-v4`) | `b8517a1` / `4647af5` / `e1b277b`（发布流水） | 四大顺人性闭环落地（`05:00` 切日、跨夜胶囊、20m 纯玩、15s `4-4-7` 呼吸、阶梯窗、诚实 6 晚体感账本）+ 6 项盲审缺陷清零 | `verify-sleep-app.mjs` **10/10** / 终审 **96/100 (`strong`)** |
| **#30 `v3.0.0`** | `2026-12-08` (Wave 4 `android-trial-v5`) | `f6f861d`（发布流水）/ APK `v1.3.0` | 安卓双通道试用交付：零依赖签名 WebView 壳（约 25-29 KB）、离线呼吸页、GitHub Actions 云端自动编签、动态 PNG 图标与 `/sleep-sw.js` | `verify-sleep-app.mjs` **12/12** / 终审 **96/100 (`strong`)** |
| **#31 `v3.1.0`** | `2026-12-08` (Wave 5 `tactile-ux-v6` + Wave 6 P2 收口) | 本地工作树合流待推送 | 全链路触感微交互（轴锁横滑、三胶囊底栏、`<16ms` 乐观更新、下拉抽屉）+ 安卓 `WananNativeBridge` 零权限微震/状态栏/返回手势 + 3 项 P2 清零 | `verify-sleep-app.mjs` **13/13** / 终审 **95/100 (`strong`)** + `390x844` 零溢出 |
| **#32 `v3.2.0`** | `2026-12-08` (Wave 7 `micro-psych-bandit-v7`) | 蓝图 `docs/22` + 引擎 + 试用手册 `docs/23` + `scripts/stage2_offline_eval.py` | `05:00` 睡眠切日全链路统一、挂心 DDL 一键暂存明早、Stage 1 在线 Contextual Bandit 与静默退避、零隐私 `wanan-stage2-anon-v1` 导出与 Stage 2 反事实评估管线 | `verify-sleep-app.mjs` **15/15** + 旧版 **30/30** + `--self-test` **11/11** / 复审 **96/100 (`strong`)** |
| **#33 `v3.3.0`** | `2026-12-08` (Wave 8 `offline-cn-apk-v8` + Wave 8.1) | Android **`v1.5.0`** (`versionCode 105`, `com.sjtu.wananxiaoji`) + 内置离线 SPA + 统一 CI 编签 | 国内离线优先统一版：吸收 `1.4.0-cn` 离线 SPA/本地 API/坚果云 WebDAV/小米睡眠 15m 节流同步/硬件加密/原生文件保存，修复 3 处实测缺陷与无 `Buffer` 中文 `ntfy` 编码，CI 自动编译并签名打包 | `verify-sleep-app.mjs` **16/16** + 旧版 **30/30** + `--self-test` **11/11** / Wave 8.1 复审 **96/100 (`strong`)** |
| **#34 `v3.4.0`** | `2026-12-11` (Wave 9 `w9-unified-campus-dual-apk`) | Android **`v1.7.0`** (`versionCode 110`) 双包 `wanan-xiaoji.apk` + `wanan-xiaoji-cn.apk` + `Wave9UnitTest.java` + `android-cn/README.md` | 校园生态统一、睡眠心理学防打扰提醒与双包发布：融合协作同学 `yule-shi` `1.6.3-cn`（`db5076227b`）只读交大校园接入、本机通知、`ImportReview`、互斥待办与 4x2 小部件；新增 4 重防打扰护栏（含 `Night Quiet Guard`）、真实早八/核对考试信号进 Bandit（零 PII 不变）、统一暖色/暗夜 `SettingsSheet` 与 `CampusLoginActivity`、5 项最小权限 + `CampusHttp` SSRF 加固、双包 CI 自动编译 | 并行合流中（目标全栈矩阵：CI `Wave9UnitTest.java` + Web **17/17** + 旧版 **30/30** + Stage 2 **11/11**，待合流终审与 CI 双包发布） |

> **版本记录说明**：`#26`（`c268e0a`）与 `#27`（`7f32a8b`）已归档于仓库历史提交；`#28`-`#33` 对应各波次独立发布与盲审归档（其中 `#32 v3.2.0` 经 Wave 7.1 复审获 `96/100 strong`，`#33 v3.3.0` 经 Wave 8.1 复审获 `96/100 strong`）；`#34 v3.4.0`（Wave 9 `w9-unified-campus-dual-apk` / Android `v1.7.0`）当前处于本地并行合流与待终审状态，待全量验收并由用户拍板后推送；旧版「夜泊」基线保持零侵入。

---

## 第 1 章 `#26 v2.6.0`：极简无 AI 感移动端底座与多源同步

- **日期与提交**：`2026-12-06 16:27 +08:00`，commit `c268e0a`（新增/修改 29 个文件，`+5,615` 行）
- **痛点起因**：
  第一阶段「夜泊 `v2.5.0`」功能完整、图表丰富，但同学在手机上深夜打开时，仍然觉得像“专业健康仪表盘”，信息密度高、像被系统评判，还带着一点 AI 工具腔。团队决定 **不破坏 `/` 旧版**，另辟 `/sleep` 路由打造极简、像朋友纸条一样克制的 **「晚安小记」**。
- **设计原则与心理学依据**：
  - **三页上限**：严格限制为 `今晚`、`日历`、`待办` 三个主页面，拒绝次级迷宫和积分/宠物膨胀。
  - **无 AI 感与零打字**：用简单平实的中文短句替代“睡眠评分 / 建议您 / 为您推荐”；内置 4 类常见晚睡原因（`赶 DDL`、`睡前刷手机`、`心情低落`、`想留点自己时间`），每类 3 个一行预设小动作（共 12 个），早间点一下就选完。
  - **固定兜底句**：未完成睡前小动作统一提示 **“我们又积累了一次经验”**，切断“漏一天就破罐破摔”的自责链。
  - **全天 4 时段轻陪伴**：`05:00-08:59` 晨起唤醒安抚 -> `09:00-11:59` 早间零打字选今晚小动作 -> `12:00-21:29` 午后静默 DDL 轻提醒 -> `21:30-04:59` 睡前收尾陪伴。
- **核心新增与修改文件**：
  - 入口与分流：`web/src/app/sleep/page.tsx`、`web/src/app/sleep/manifest.webmanifest/route.ts`、`web/src/app/page.tsx`（增加 `sjtu-sleep-app.*` / `wanan-sjtu.*` 域名跳转 `/sleep`）、`deploy-sleep-app.sh`。
  - 前端组件（`web/src/components/sleep-app/`）：`SleepAppShell.tsx`、`SplashCalendarGate.tsx`、`TonightHomeView.tsx`、`SleepCalendarView.tsx`、`DdlTodoView.tsx`、`NotificationFlowDrawer.tsx`、`ImportDdlModal.tsx`、`SettingsSheet.tsx`。
  - 核心引擎（`web/src/lib/sleep-app/`）：`types.ts`、`seed.ts`、`store.ts`、`copy-engine.ts`、`connectors.ts`、`validation.ts`。
  - 后端 API（9 条初始路由，`web/src/app/api/sleep-app/`）：`GET state`、`POST plan`、`POST winddown`、`POST ddl`、`POST ddl/import`、`POST wearables/ingest`、`POST settings`、`GET push/alarm.ics`、`POST push/test`。
- **数据结构与能力要点**：
  - 建立 `SleepAppState`（`profile`、`calendarDays`、`reasonPresets`、`tonightPlan`、`ddls`、`latestWakeEvent`、`isDemoSeeded`）。
  - 支持 Canvas `.ics` 与小米/苹果/华为待办导入、小米待办风格划掉与清理；支持 `apple_watch` / `xiaomi_band` / `huawei_band` / `phone_wakeup` 睡眠上报；支持 `.ics` 跨端睡前日历闹钟下载与 `browser_pwa` / `bark` / `ntfy` 提醒配置；支持导航方案 A（底部指示+左右滑）与方案 B（左上角抽屉）一键对比。
- **测试演进**：新建 `web/scripts/verify-sleep-app.mjs`，通过 **5/5** 初始集成测试；旧版 `verify-api.mjs` 维持 **30/30**。

---

## 第 2 章 `#27 v2.7.0`：抗心理逆反留存升级与独立上线

- **日期与提交**：`2026-12-06 18:09 +08:00`，commit `7f32a8b`（修改 14 个文件，`+531 / -55` 行）
- **痛点起因**：
  首版内部试用中发现 4 个影响次日回流的问题：(1) 每次刷新页面都弹开屏日历很打扰；(2) 日历只有“早睡绿 / 晚睡红”二元结果，哪怕同学完成了睡前小动作但晚睡了几分钟也被标红；(3) 睡前还没准备好时只有“已完成 / 没完成”，没有温和缓冲；(4) Vercel Serverless 冷启动会丢 `/tmp` 本地 JSON 数据，且新同学需要一键清空示例从零开始。
- **核心升级内容**：
  1. **每日首次开屏日历门禁（Smart Splash）**：在 `web/src/app/sleep/page.tsx` 与 `SplashCalendarGate.tsx` 中引入 `sleep_app_splash_date` Cookie，同一天只展示一次开屏日历，刷页面不再反复打断。
  2. **三态日历雏形**：`SleepCalendarView.tsx` 区分“早睡达标”、“晚睡但完成了收尾小动作”（暖琥珀配绿边肯定努力）、“晚睡记下经验”，降低一刀切挫败感。
  3. **10 分钟贪睡缓冲（10m Snooze）**：`POST /api/sleep-app/winddown` 新增 10 分钟缓冲动作，允许同学在 `NotificationFlowDrawer.tsx` 里温和多留 10 分钟再收尾。
  4. **自适应卡点归因（Adaptive Blocker）**：未完成小动作时可选真实卡点（`ddl_sudden`、`phone_hook`、`dorm_or_mood` 等），通过 `BLOCKER_TO_REASON_MAP` 次日自动贴合推荐对应小动作。
  5. **Upstash Redis 云端持久化 + 零样本干净起步**：`store.ts` 支持 `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` 双模读写（无配置时平滑回退本地 JSON 原子写入）；`SettingsSheet.tsx` 与 `settings/route.ts` 支持“清空示例，从今晚开始”和“恢复默认示例”。
  6. **独立域名部署**：通过 `deploy-sleep-app.sh` 正式上线 https://sjtu-sleep-app.vercel.app 。
- **测试演进**：`verify-sleep-app.mjs` 扩至 **6/6**（新增 Suite 6 覆盖 10m 缓冲、自适应卡点、干净起步重置）。

---

## 第 3 章 `#28 v2.8.0`：心理学机制与跨行业软件回环深研

- **日期与阶段**：`2026-12-07 ~ 2026-12-08`（Waves 1-2，研究与规格制定，零改动业务代码）
- **痛点起因**：
  在推进校园内测前，团队追问了一个根本问题：**“就算去掉了图表和红字，凌晨 `00:15` 同学为什么还是会直接把提醒划掉？”** 为避免拍脑袋堆功能，项目连续产出 3 份共 **1,309 行** 深度研究文档。
- **三大文档与核心发现**：
  1. **[SLEEP_PSYCHOLOGY_LOOP_ATLAS.md](./SLEEP_PSYCHOLOGY_LOOP_ATLAS.md)（562 行）**
     - 讲透早睡违背人性的 5 大底层机制：深夜当下多巴胺压过明早精力（双曲贴现）、白天被课表填满后的自由补偿、硬躺撞上生物钟清醒高峰（Forbidden Zone）、未竟任务反刍与耗竭后寻求低门槛放松、以及被催促后的本能心理逆反。
     - 拆解 **18 款跨行业代表软件**（健身、跨夜游戏、防刷屏减速、情绪与体感记录），提炼正向做法并标注塌房/枯树/固定圆环的劝退教训。
     - 对照代码基线指出 5 处缺口：默认提醒偏重后悔、缺纯玩留白与呼吸减速带、目标时间写死、缺晨起体感对照、开屏/日历仍残留刺眼红色且漏了“就想再多玩一会儿”选项。
  2. **[ANTI_WILLPOWER_CRITIQUE.md](./ANTI_WILLPOWER_CRITIQUE.md)（246 行）**
     - 定位 `00:15` 四大冷酷断点：点去睡后快乐立刻归零、讨宽限仍像向闹钟低头、缺少生理降频过渡、提前到 `00:30` 睡仍被当成晚睡。
     - 锁定 **6 条防臃肿护栏**：禁止幼稚宠物、金币经验条、宿舍排行榜、强锁屏、AI 说教词、超过 3 个主页面；强约束 `390px` 窄屏零溢出。
     - 定义 TypeScript 数据契约，直接指导 Wave 3 工程实现。
  3. **[LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md)（501 行）**
     - 整理 8 组 12 款软件（Noom、Gentler Streak、Rise Science、Headspace/Calm、Pokemon Sleep/Duolingo、One Sec/Opal、Finch、Bearable/Oura）的 D1 / D7 / D30 接受度跃迁矩阵（严守不编造未公开商业留存率的诚实原则）。
     - 提出交大「晚安小记」**三阶自愿接受飞轮**：第 1 晚零剥夺入口 -> 第 2-5 晚去红化与 `05:00` 切日顺势微移 -> 第 6-30 晚双组 `>=2` 且总样本 `>=6` 的个人身体铁证。
     - 附可直接执行的 **7 天内测执行单**（零剧透招募文案、`M1-M5` 量化指标、`Q1-Q5` 深访题、速记卡模板与 `Go / Fix / Pivot` 决策闸门）。

---

## 第 4 章 `#29 v2.9.0`：四大顺人性闭环与 6 项盲审缺陷清零

- **日期与波次**：`2026-12-08`，Wave 3 `psych-loop-v4`（参考发布提交 `b8517a1` / `4647af5` / `e1b277b`，独立盲审 **96/100 `strong`**）
- **落地过程**：先由闭环实现分支落地第一版心理闭环，再经独立盲审抓出 **3 项 P1 + 3 项 P2 共 6 项缺陷**，最后由核心引擎与界面打磨双路彻底清零并通过复审。
- **四大顺人性闭环与关键改动**：
  1. **上海 `05:00` 睡眠切日 + 跨夜「明早小确幸胶囊」**
     - 新增 `web/src/lib/sleep-app/psychology-loop.ts`，提供 `getSleepCycleDateStr(now, cutoffHour = 5)` 与 4 个默认胶囊预设（`留视频配早饭` / `明早热早饭` / `醒来先听歌` / `明早安心赖床`）。
     - 凌晨 `01:30` 存下的胶囊在 `04:59` 前留在今晚，到 `05:00` / `08:30` 自动结转进晨起待拆区并支持一键拆封；接口支持可选测试时间参数便于自动化回归。
  2. **持久化 20 分钟纯玩留白 + 完整 15 秒 `4-4-7` 慢呼吸**
     - `winddown/route.ts` 支持写盘 `leisureAllowanceUntil`（20 分钟纯玩截止时间）与 10 分钟缓冲截止时间；`NotificationFlowDrawer.tsx` 重开时直接按时间戳反算剩余秒数，不再丢倒计时。
     - `4-4-7` 慢呼吸修正为完整 15 秒单轮（`0-3s` 轻吸气、`4-7s` 轻缓停稳、`8-14s` 慢呼气、第 `15s` 完成），随时可停、绝不锁屏。
  3. **顺势前移阶梯窗口（Adaptive Sleep Window）**
     - `computeAdaptiveSleepWindow()` 根据近 5 晚真实入睡中位数（示例数据默认 `00:45`），每次仅温和前移 **15-20 分钟**，并用 `isGentleShiftWin` 标记顺势前移的胜利之夜。
  4. **晨起 1 秒体感 + 诚实个人证据账本**
     - 新增 `MorningEnergyLevel`（`fresh` / `okay` / `groggy`）一键点选，卡点新增 `revenge_play`（`就想再多玩一会儿`）。
     - `computePersonalBodyFeelProof()` 严格执行门槛：**总有效晚数 `>= 6` 且早收尾组 `>= 2`、晚睡基线组 `>= 2`** 才输出对比百分比；样本不足时在首页和日历页展示温和进度文案与 6 格进度条，绝不展示误导性 `100% vs 0%`。
     - `seed.ts` 示例数据改为真实跨月连续 8 晚（任何日期包含月初 1-7 号启动都稳含 7 晚已评体感：4 早 3 晚 + 1 晚最新待评）。
- **审计抓出并清零的 6 项缺陷**：
  - `[P1 修复]` `SplashCalendarGate.tsx` 开屏日历漏改残留红格与“红格子不是失败”旧文案 -> 彻底清零红色，对齐日历页三态暖色（柔绿 / 暖琥珀配绿边 / 柔陶暖沙）。
  - `[P1 修复]` 凌晨 `00:00` 后存胶囊因自然日已是当天导致早晨无法结转 -> 引入 `05:00` 睡眠切日修复。
  - `[P1 修复]` 体感对比门槛曾被放宽到 3 天导致 `1 早 vs 2 晚` 出假百分比 -> 恢复 `>=6` 晚且双组 `>=2` 晚硬门槛。
  - `[P2 修复]` 15 秒呼吸第二口呼气刚到 1 秒被截断 -> 改为完整一轮 15 秒 `4-4-7`。
  - `[P2 修复]` 关抽屉重开丢掉 20m 纯玩 / 10m 缓冲倒计时 -> 改为服务端截止时间戳反算续接。
  - `[P2 修复]` 旧存档残留后悔/责备词、过期缓冲条未清理、自定义动作与胶囊漏过禁词拦截 -> `store.ts` 读档自动柔化迁移与清理，`validation.ts` 对禁词与 `U+00B7` 中点统一返回 `400`。
- **测试与终审**：`verify-sleep-app.mjs` 扩至 **10/10**（新增 Suites 7-10），终审 **96/100 (`strong`)**；同时记录下 2 处轻微细节（`SettingsSheet` 收到 `400` 时提示态、`settings` 接口 `reasonPresets` 禁词校验），并在下一波 Wave 4 顺手补齐。

---

## 第 5 章 `#30 v3.0.0`：安卓双通道试用交付与云端自动编签

- **日期与波次**：`2026-12-08`，Wave 4 `android-trial-v5`（参考发布提交 `f6f861d`，APK `v1.3.0 / versionCode 103`，独立盲审 **96/100 `strong`**）
- **痛点起因**：
  发网页链接给安卓同学时，微信内置浏览器容易误关、每次要重新找聊天记录，而国内应用商店上架周期长、门槛高。项目需要一个 **极轻、零隐私疑虑、点开就能装** 的安卓安装包，同时保留免安装 PWA 备选通道。
- **核心新增与修改文件**：
  1. **零依赖原生 Android 工程（`android-app/`，15 个纯 UTF-8 文本文件，零二进制）**
     - `android-app/app/build.gradle`：包名 `com.sjtu.wananxiaoji`，`compileSdk 34` / `minSdk 24`（Android 7.0-15）/ `targetSdk 34`，`versionCode 103` / `versionName "1.3.0"`，`dependencies {}` 为空（零第三方 Maven 库，产物体积约 **25 KB**）。
     - `AndroidManifest.xml`：**仅申请 `INTERNET` 与 `ACCESS_NETWORK_STATE`** 两条最小权限，绝不碰通讯录、定位、相机、麦克风、相册或存储。
     - `MainActivity.java`：加载 `https://sjtu-sleep-app.vercel.app/sleep?client=android-apk`，切后台自动 `CookieManager.flush()`，安全放行 `.ics` / `bark://` / `ntfy://` / `mailto:` 外链防闪退；宿舍断网自动呈现暖色离线安抚页（内置完整 15 秒 `4-4-7` 慢呼吸与重试按钮）。
     - 纯 XML 矢量图标（同时兼容 Android 7.0 兜底与 Android 8.0+ 自适应图标）。
  2. **云端自动编译与发布（`.github/workflows/build-android-apk.yml`）**
     - `JDK 17 + Gradle 8.7 + AGP 8.5.2`，推送 `main` 或手动 `workflow_dispatch` 自动构建、`zipalign` 对齐、签名（未配 Secret 时自动用 `ephemeral-trial` 临时密钥，配好 `ANDROID_KEYSTORE_*` 后切固定签名支持覆盖升级）、`apksigner` 校验、生成 `SHA-256` 并更新 `android-latest` Release 下的 `wanan-xiaoji.apk`。
  3. **Web 端安卓下载引导与 PWA 补全**
     - `web/src/lib/sleep-app/android-release.ts` + `web/src/app/api/sleep-app/android-apk/route.ts`（`GET` 默认 `302` 跳转 GitHub 最新 APK 直链且 `Cache-Control: no-store`；`GET ?meta=1` 返回 `200` 版本 JSON）。
     - `web/src/components/sleep-app/AndroidInstallSheet.tsx`：顶栏新增「安卓版」按钮（已在 APK / standalone 桌面态自动隐藏，支持 `?install=android` 自动弹出），集成微信/QQ 浏览器外跳提示、APK 下载、一键装桌面与微信群转发文案复制。
     - 3 个纯 TSX 动态 PNG 图标路由（`icon-192.png` / `icon-512.png` / `icon-maskable-512.png`，零二进制图片，`maskable` 跨度 `62.9%` 落在 `72%` 安全区内）+ `web/src/app/sleep/manifest.webmanifest/route.ts`。
     - `web/public/sleep-sw.js`：独立离线 Service Worker，严格网络优先、绝不缓存 `/api/*`、不干扰旧版 `sw.js`，断网显示暖色 `4-4-7` 离线页。
  4. **配套文档与遗留修复**
     - 新建 `docs/ANDROID_TRIAL_GUIDE.md`（含小米/华为/OPPO/vivo 安装放行步骤、维护者固定签名指引与微信群邀请话术）。
     - 顺手关闭 Wave 3 遗留的 2 处轻微细节：`SettingsSheet.tsx` 新增动作遇 `400` 改为真实提示不再误报成功；`settings/route.ts` 写入 `reasonPresets` 前补齐禁词与 `U+00B7` 拦截。
- **测试与终审**：`verify-sleep-app.mjs` 扩至 **12/12**（新增 Suites 11-12 校验 manifest、PNG 魔数、`sleep-sw.js` 隔离、APK 接口与 `reasonPresets` 禁词拦截）；9/9 Android XML 解析通过；终审 **96/100 (`strong`)**。

---

## 第 6 章 `#31 v3.1.0`：全链路触感微交互与安卓原生桥接升级

- **日期与波次**：`2026-12-08`，Wave 5 `tactile-ux-v6` + Wave 6 P2 细节收口（独立终审 **95/100 `strong`** + 3 项 Web P2 清零）
- **痛点起因**：
  功能闭环和安装包都通了，但在真机上点按时还偏像“普通网页”：切页缺少跟手阻尼、按钮按下去没有反馈、弹窗只能点右上角小叉关闭、每次操作要等接口返回才有反应；安卓端也缺少原生微震、夜间状态栏刺眼、侧滑返回容易直接退出 App。
- **Web 端全链路触感微交互**：
  - `web/src/lib/sleep-app/haptics.ts`：定义 `TactileFeedbackKind`（`light` / `medium` / `success` / `soft`）与 `WananNativeBridge` 接口；优先调用 `window.WananNative.hapticTick()`，网页端安全回退 `navigator.vibrate`，严格尊重系统 `prefers-reduced-motion: reduce`。
  - `web/src/app/sleep/tactile.css`：独立样式表（零修改旧版 `globals.css`），提供按压回弹、页面切换过渡、抽屉入场、轻提示动效与减弱动态降级规则。
  - `web/src/components/sleep-app/TactileSheetFrame.tsx`：统一 4 个业务抽屉（`NotificationFlowDrawer`、`SettingsSheet`、`ImportDdlModal`、`AndroidInstallSheet`），支持顶部拖拽条与下拉 `>72px` 自然关闭。
  - `web/src/components/sleep-app/SleepAppShell.tsx`：
    - 轴锁阻尼跟手横滑切页（防竖向滚动误触发）+ 键盘左右方向键切页。
    - 底部常驻三段胶囊导航（`今晚` / `日历` / `待办`），随时一眼定位。
    - 小于 `16ms` 乐观响应更新，后端失败时自动回滚状态并弹温和轻提示。
    - 注册 `window.__wananHandleBack()` 供安卓返回手势调用。
  - 视图细节打磨：开屏日历 `150ms` 平滑淡出；`NotificationFlowDrawer.tsx` 的 15 秒 `4-4-7` 呼吸升级为 **`100ms` 步进平滑双环 + 连续进度条**，结束后提供一键顺手收尾；日历页新增「回到近期」快捷按钮。
- **安卓原生 `WananNativeBridge` 升级（`MainActivity.java`）**：
  - 注入 `addJavascriptInterface(new WananNativeBridge(), "WananNative")`，带 `ALLOWED_HOST`（`sjtu-sleep-app.vercel.app`）域名校验，并在 `onDestroy()` 中安全移除防泄漏。
  - **零权限系统微震** `hapticTick(kind)`：全部通过 `View.performHapticFeedback(..., 0)` 触发（`success` 在 API 30+ 用 `CONFIRM`、API 24-29 回退 `VIRTUAL_KEY`；`medium` 用 `CONTEXT_CLICK`；`light`/`soft` 用 `CLOCK_TICK`），**不新增 `VIBRATE` 权限**，并加入 `45ms` `CLOCK_TICK` 去重避免侧滑返回双震。
  - **日夜状态栏自动联动** `setTheme(isNight)`：日间暖纸白 `0xFFFAF9F5` 配深色图标，夜间柔黑 `0xFF131519` 配浅色图标，同步更新 `rootLayout` / `webView` / `window` 背景（兼容 API 24-35）；切入离线页自动同步暖纸白。
  - **智能边缘返回与防误触退出**：按返回键或曲面屏侧滑时，按优先级执行：`window.__wananHandleBack()` 关抽屉或回「今晚」页 -> `webView.canGoBack()` -> 回到首页（或离线页）后首次提示「再按一次退出晚安小记」，**`1800ms`（1.8 秒）内** 再次按返回才退出。
  - 离线 `4-4-7` 呼吸页按钮补齐 `:active scale(0.97)` 回弹与轻触感。
- **Wave 6 P2 细节收口（3 项 Web P2 已实装清零）**：
  Wave 5 终审（95/100）指出 3 项不影响上线的 Web 手感细节，在 Wave 6（`l1-w6-p2-polish`，仅改 2 个文件）已全部清零并通过 `tsc` + `pnpm lint`（0 错 0 警告）：
  1. `TactileSheetFrame.tsx` 改为纵向 `flex` 布局，顶部拖拽条与关闭按钮固定置顶，内容区独立滚动并防滚动穿透；拖拽状态拆入仅 `open` 时挂载的内部组件，重开自动归零。
  2. `SleepAppShell.tsx` 轻提示 `Toast` 层级由 `z-40` 提升至 `z-[60]`，打开底部抽屉时不再被遮罩（`z-50`）挡住。
  3. `SleepAppShell.tsx` 新增 `shouldSnapBack` 状态（仅未翻页/取消时做 `220ms` 回弹，成功翻页立即归零，避免与入场滑页动画反向叠加），并放宽横滑起手区（不再拦截日历格等普通按钮与链接，仅排除输入框、可编辑区与 `data-no-page-swipe`，水平移动 `>= 10px` 且 `|dx| > |dy| * 1.25` 才锁定翻页）。
  *(注：另 2 项属环境/旧系统边界——本地沙箱无 Android SDK 实编译需推 GitHub Actions 验证，以及 Android 7.0-7.1 API 24-26 浅色导航栏图标系统限制，均已透明记录。)*
- **测试与真机视口验证**：`verify-sleep-app.mjs` 扩至 **13/13**（新增 Suite 13 验证触感钩子、三段底栏常显、`tactile.css` 产物与全路由零 `U+00B7`）；`390x844` 移动端视口实测 `0` 控制台报错、`0` 失败请求、三页与抽屉零横向溢出；旧版 `verify-api.mjs` 保持 **30/30**。

---

## 第 7 章 `#32 v3.2.0`：7 切面微心理承接、Stage 1 在线 Contextual Bandit 与 Stage 2 反事实评估管线

- **日期与波次**：`2026-12-08`，Wave 7 `micro-psych-bandit-v7`（前置蓝图 [22-micro-psychology-and-model-roadmap.md](./22-micro-psychology-and-model-roadmap.md)，由双并行 L1 分支 `l1-w7-psych-bandit-engine` 与 `l1-w7-trial-and-stage2-pipeline` 协同交付）
- **痛点起因**：
  1. 在进入校园试用前，团队明确否决了“微调深夜劝睡聊天大模型（LLM）”路线（睡前打字聊天会抬高认知唤醒、小样本易出塑料模板且存在深夜情绪安全边界），转向 **“零打字微心理精准承接 + 个体干预时机小模型”**。
  2. 既有代码中，`tonightCapsule` 已按上海 `05:00` 切日，但 `store.ts` 与 `winddown/route.ts` 仍残留 `00:00` 自然日逻辑，导致 `01:30` 点“完成了 / 记经验”会落入新一天日历格并让次日奖励错位。
  3. 不同同学在 22:30 自由补偿、23:30 DDL 反刍、00:30 刷屏瘫痪时卡点完全不同，需要个体在线学习卡片排序与静默退避，同时具备零隐私匿名导出与离线反事实评估（OPE）管线，把校园 7-14 天试用数据直接变成可答辩的实证证据。
- **四大核心升级内容**：
  1. **`05:00` 睡眠切日全链路统一**
     - 将 `store.ts`（`tonightPlan.date`）、`winddown/route.ts` 与 `plan/route.ts` 全部对齐至 `getSleepCycleDateStr(now, 5)`，过零点 `00:00 - 04:59` 的收尾动作、记经验、胶囊与 `usedLeisure20mTonight` / `snoozeCountTonight` 计数稳稳归属“今晚”周期日。
  2. **挂心 DDL 一键暂存明早（`park_ddl`，缓解蔡格尼克反刍）**
     - `AppDdlItem` 新增 `parkedForMorningDate` / `parkedFromCycleDate`；`POST /api/sleep-app/plan` 新增 `mode: "park_ddl"`（配合 `ddl/route.ts`），支持深夜 1 键把最挂心的未完成待办暂存交给明早，次日晨起卡片温和提醒（`isMorningParkedReminder`），无需写长复盘。
  3. **Stage 1 在线 Contextual Bandit 与静默退避**
     - `web/src/lib/sleep-app/types.ts` 新增全套可选向后兼容契约（`MicroPsychPhaseId`、`NightCardArmId`、`BanditContextBucket`、`WindowShiftDecision`、`SilenceMode`、`BetaArmPosterior`、`ZeroTypingPsychFeatures`、`BanditDecisionLog`、`MicroPsychRoutingRecommendation`、`AnonymousResearchExportBundle`）。
     - `web/src/lib/sleep-app/psychology-loop.ts` 落地零打字特征提取与在线分桶 Beta-Bernoulli Thompson Sampling 纯函数族：`extractZeroTypingFeatures`、`classifyMicroPsychPhase`、`evaluateMicroPsychRouting`、`ensureDecisionLogForRouting`、`settleBanditRewardsForDate`（`autonomy_window` / `ddl_rumination` / `scroll_paralysis` 三大探索桶 + 心理学强先验 `BANDIT_ARM_PRIORS` 和为 4 + 观测分量衰减 `BANDIT_DECAY_GAMMA = 0.92` + `BANDIT_EPSILON_FLOOR = 0.10` 保底探索 + 128 次采样估算 `propensity` + 同一 `cycleDate` 同桶确定性复用防刷新乱跳 + `decisionLogs` 60 条 FIFO 截断控制 KV 体积）。
     - `POST /api/sleep-app/plan` 新增 `mode: "log_micro_signal"`，并在 `record_morning_feel` 后幂等结算 `0..1` 延迟复合奖励；`push/test/route.ts` 接入 `silenceMode` / `silent_backoff` 静默退避保护；`copy-engine.ts`、`TonightHomeView.tsx`、`NotificationFlowDrawer.tsx`、`SleepAppShell.tsx` 接入 `psychRouting` 首屏主推排序与已解锁 `>=6` 且双组 `>=2` 个人体感晚间轻回显（`personalProofEcho`），全程守住三页零打字、零红格与“我们又积累了一次经验”兜底文案。
  4. **零隐私试用导出契约 + Stage 2 离线反事实评估管线 + 7 天试用手册**
     - 新增第 11 条后端路由 `GET /api/sleep-app/research-export`（契约 `wanan-stage2-anon-v1`，支持 `?download=1` 下载 `wanan-stage2-anon-<userHash>.json`、`Cache-Control: no-store`），采用加盐 `SHA-256` 12 位 `anon_` 哈希与严格字段白名单，彻底剥离 `displayName`、`barkUrl`、`ntfyTopic`、DDL 标题/课程/链接及所有自由文本（自定义原因折叠为 `custom_reason`）；`SettingsSheet.tsx` 新增 1 键按钮「导出匿名科研试用数据包（不含昵称与待办文字）」（自动下载并复制剪贴板）。
     - 新建纯 Python 3 标准库离线建模脚本 `scripts/stage2_offline_eval.py`（自动探测可选 `numpy` / `lightgbm` / `shap`，零强依赖）：
       - 递归 **PII 防火墙**（拒绝 `displayName` / `barkUrl` / `ntfyTopic` / `title` / `url` / `userId` / `courseOrGroup` 等敏感键及 URL/邮箱/Bearer Token 字符串值，违规退出码 `2`）；
       - **OPE 离线反事实评估**：基于真实日志 `propensity` 与按 `userHash` 跨折拟合奖励模型，计算 **IPS**、**SNIPS**、**截断 Doubly Robust（`w_max = 10`）**、**有效样本量 ESS** 及 **500 次按 `userHash` 聚类 Bootstrap 95% CI**，对比静态固定卡片基线 vs Stage 1 分桶 Thompson Sampling vs Stage 2 L2 逻辑回归 Contextual Bandit，并内置配对 DR 下界上线闸门；
       - **4 状态睡眠心理转移模型**：输出 `S0`（稳态顺轨）/ `S1`（自由补偿拖延）/ `S2`（DDL 应激熬夜）/ `S3`（倦怠疏离风险）的经验 4x4 Markov 矩阵与 log 空间 Baum-Welch EM 4x4 隐状态 HMM 矩阵，以及 **首次晚睡后 48h 温和回访率 / 恢复率 / 未滑入 S3 比例**；
       - **GroupKFold（by `userHash`）零泄漏交叉验证 + 特征归因表**：评估 `fresh` 与 `gentle_shift_win` 的折外 `ROC-AUC / LogLoss / Brier / BalAcc` 及标准化权重，支持 `--export-policy <path.json>` 导出 `wanan-stage2-policy-v1` 轻量权重 JSON 回灌 TypeScript；
       - **内置 `--self-test`**：内存中构造 `24` 名交大同学 x `14` 晚（`336` 条轨迹）仿真队列，11 项全自动校验。
     - 新建面向同学与组员的 [23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md)：3 条不同风格微信邀请文案（直带 `?install=android` 与 29KB 仅联网权限/不锁屏/不打分/随时卸载说明）、知情同意与字段白名单、Day 1 / Day 3-4 / Day 7 观测清单与 3 道 60 秒轻访谈问题、以及 1 行命令生成答辩实证报告的 SOP。
- **测试演进与验证状态**：
  - Web 端（`l1-w7-psych-bandit-engine` 实跑归档）：`tsc --noEmit`、`pnpm lint`、`pnpm build` 均退出码 `0`；`web/scripts/verify-sleep-app.mjs` 扩至 **15/15 PASS**（新增 Suites 14-15，见下方附录），旧版 `verify-api.mjs` 保持 **30/30 PASS**（合计 **45/45**），15 个改动文件 `0` 个 `U+00B7` 中点，`connectors.ts` 零改动。
  - Stage 2 离线管线（`l1-w7-trial-and-stage2-pipeline` 实跑归档）：`python3 -B -W error::ResourceWarning scripts/stage2_offline_eval.py --self-test` **11/11 PASS**（退出码 `0`），真实磁盘 `--input-dir` / 去重 / 多桶同夜 / `--export-policy` / PII 拦截（退出码 `2` 且不回显敏感值）全通，全部文档与脚本 `0` 个 `U+00B7`。
  - 独立盲审（Wave 7.1 `l1-w7-re-censor`）：初审 `86/100` 拦截 1 项 P1（无手环用户第 2 晚起晨起体感不传 `date` 时误覆盖第 1 晚且 Bandit 未结算）与 3 项 P2；定向修复后复审通过 **`96/100 (strong)`**（0 P0 / 0 P1）。
  - *已知局限*：奖励结算当前随晨起体感提交触发（暂未建后台定时补结任务），且尚未做真机截图录制。

---

## 第 8 章 `#33 v3.3.0`（Android `v1.5.0`）：国内离线优先统一版与 CI 自动打包

- **日期与波次**：`2026-12-08`，Wave 8 `offline-cn-apk-v8`（Android 客户端 **`v1.5.0`** / `versionCode 105`，包名保持 **`com.sjtu.wananxiaoji`**，最低系统要求升级至 **Android 8.0 / API 26**；由 `l1-w8-web-offline-engine`、`l1-w8-android-native-cn` 与 `l1-w8-docs-sync` 三路并行协同交付）
- **痛点起因**：
  早期 Android 试用版（`v1.0.0 - v1.3.0`）采用纯在线 WebView 壳直连 `sjtu-sleep-app.vercel.app`，虽然安装包极小（约 25-29 KB），但同学在国内校园网、移动蜂窝或宿舍夜间断网环境下打开时，容易受到 `vercel.app` 域名网络波动影响。与此同时，项目同学在实验分支 `1.4.0-cn` 中探索了内置离线页面、坚果云备份与小米睡眠云端同步，但实测存在 3 处关键缺陷且尚未接入主线 Wave 5-7 能力与统一 CI。Wave 8 将两者融合成一套可自动编译分发的 **国内离线优先统一版**。
- **一、吸收同学 `1.4.0-cn` 思路的 6 项核心优势**：
  1. **内置离线 SPA（`appassets.androidplatform.net`）+ 本地 API 引擎**：将完整 React / Wave 7 前端离线打包进 APK 资源目录，经系统同源虚拟域名 `https://appassets.androidplatform.net/` 加载，由本地 API 引擎直接处理状态读写、`05:00` 睡眠切日、跨夜胶囊、20 分钟纯玩倒计时、Stage 1 在线 Bandit 选臂与匿名科研导出——彻底摆脱国内 `vercel.app` 网络波动，**免翻墙、宿舍断网、飞行模式均可完整使用**。
  2. **SSRF 防护 `NativeHttp`**：对外网络请求（坚果云 WebDAV、小米运动健康云端同步等）统一经原生 `NativeHttp` 代理执行，内置严格协议/地址校验与内网段拦截（SSRF 防护），防止异常 URL 探测局域网或敏感地址；权限仍严格守在 **`INTERNET` + `ACCESS_NETWORK_STATE`** 两项最小权限。
  3. **硬件 `AndroidKeyStore` AES-GCM `SecureStore`**：坚果云应用密码、小米运动健康同步凭据等敏感信息不以明文存储，也不写入前端 `localStorage` 或任何导出文件，而是由 Android 系统硬件级 `AndroidKeyStore` 托管密钥、经 **AES-GCM** 认证加密后保存在本机 `SecureStore`。
  4. **坚果云 WebDAV 冲突安全同步**：支持同学使用自己的坚果云账号与独立「应用密码」备份与恢复个人记录，内置冲突安全同步策略，方便换机或卸载重装时安全接回历史日历，避免多端改动粗暴覆盖。
  5. **小米运动健康云端睡眠 15 分钟自动同步**：支持可选接入小米运动健康云端睡眠数据，联网时按 **15 分钟** 周期自动拉取并回写到晚安小记日历与体感闭环，减少手动填表负担。
  6. **原生 `ACTION_CREATE_DOCUMENT` 文件保存**：调用 Android 存储访问框架（SAF）`ACTION_CREATE_DOCUMENT` 弹出系统文件选择器，用户自行选择保存位置，**无需申请传统外部存储读写权限**即可落盘 `.json` 与 `.ics` 文件。
- **二、修复同学版 `1.4.0-cn` 的 3 处实测缺陷**：
  1. **修复飞行模式 / 宿舍断网被误踢到离线页**：`1.4.0-cn` 沿用了旧在线壳的断网拦截逻辑，即使应用已内置离线 SPA，开启飞行模式或宿舍断网时仍会被误判为断网并跳转到静态离线页。`v1.5.0` 修正后，本地 `appassets.androidplatform.net` 始终直接进入完整应用，仅在真正加载失败时才回退暖色 `4-4-7` 慢呼吸兜底页。
  2. **修复小米睡眠日期归属错位与 Wave 7 导出缺失**：`1.4.0-cn` 拉取小米云端睡眠时未对齐上海时间（`Asia/Shanghai`）**凌晨 `05:00` 睡眠周期**（导致 `00:00 - 04:59` 入睡错位到次日），且缺失 Wave 7 的 `wanan-stage2-anon-v1` 匿名科研导出与 `.json` 原生保存通路。`v1.5.0` 统一对齐 `05:00` 切日规则，并在离线引擎中补全零隐私白名单导出与 `ACTION_CREATE_DOCUMENT` 原生 `.json` 保存。
  3. **补齐 Wave 5-6 原生交互并清零 `U+00B7`**：`1.4.0-cn` 缺失了 Wave 5-6 `WananNativeBridge` 的零权限原生触感震动（`performHapticFeedback`）、昼夜模式状态栏/导航栏背景与图标亮暗同步、`__wananHandleBack()` 智能侧滑返回与 `1.8s` 双击防误触退出，且残留 **1 处 `U+00B7`** 中点字符。`v1.5.0` 完整恢复上述原生手感并清零 `U+00B7`。
- **三、CI 统一自动化打包（`.github/workflows/build-android-apk.yml`）**：
  - 每次推送到 `main` 分支（或手动 `workflow_dispatch`）时，GitHub Actions 自动先编译最新 React / Wave 7 前端离线包并注入 `android-app` 静态资源，再执行 Android Release 构建、`zipalign` 对齐、签名（支持 `ANDROID_KEYSTORE_*` 固定签名或 `ephemeral-trial` 临时试用签名）、`apksigner` 校验与 `SHA-256` 计算，自动发布签名产物 **`wanan-xiaoji.apk`**（**`v1.5.0`**, **`versionCode 105`**, 包名保持 **`com.sjtu.wananxiaoji`**）至 `android-latest` Release。
  - *包体说明*：因内置完整离线 SPA 与本地 API 引擎，APK 体积高于早期纯在线 WebView 壳（约 25-29 KB），实际字节数与 `SHA-256` 校验值以每次 `android-latest` Release 页面自动输出为准。
- **四、配套文档与 Wave 8.1 复审收口**：
  - 同步升级 [ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md)、[23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md)、[TEAM_PROGRESS_OVERVIEW.md](./TEAM_PROGRESS_OVERVIEW.md)、[evolution-log.md](./evolution-log.md) 与根目录 `README.md`。
  - **Wave 8.1 复审结论**：经 `l1-w8-censor` 初审定位 2 项 P1 与 4 项 P2（含无 `Buffer` 环境下中文 `ntfy` RFC 2047 编码、文档与 Java/UI 字面对齐、`NativeHttp` 路径穿越纵深加固、`XiaomiConnection` 同步时间戳与弹窗生命周期清理），修复后由 `l1-w8-re-censor` 独立复审通过 **`96/100 (strong)`**（0 P0 / 0 P1），`verify-sleep-app.mjs` 扩至 **`16/16`**，旧版 `verify-api.mjs` 保持 **`30/30`**，Stage 2 `--self-test` **`11/11`** 全绿。

---

## 第 9 章 `#34 v3.4.0`（Android `v1.7.0`）：校园生态统一、睡眠心理学防打扰提醒与双包发布

- **日期与波次**：`2026-12-11`，Wave 9 `w9-unified-campus-dual-apk`（Android 客户端 **`v1.7.0`** / `versionCode 110`，最低系统保持 **Android 8.0 / API 26**；由 `l1-w9-web-campus-and-ui`、`l1-w9-android-dual-apk` 与 `l1-w9-docs-sync` 三路并行协同交付）
- **协作背景与痛点起因**：
  协作同学 **`yule-shi`** 贡献了国内校园分支 **`1.6.3-cn`**（提交 `db5076227b`），在交大校园日常场景下率先打通了只读校园接入（Study@SJTU 早八课表与考试安排、交大体育场馆预约、超星学习通任务）、本机通知提醒、`ImportReview` 导入核对门禁、互斥分区待办视图以及 4x2 桌面日程小部件。但如果继续与主线（Wave 5-8 的离线 SPA、暖色触感 UI、坚果云 WebDAV、小米 `05:00` 睡眠同步、Stage 1 Contextual Bandit 与零隐私 Stage 2 科研导出）分叉演进，会带来双倍维护成本、老用户升级割裂，且原生弹窗风格、夜间提醒打扰和网络/WebView 安全边界都亟需按主线标准收口。Wave 9 将两条线彻底统一进主线 `web/` + `android-app/`，并完成 **6 项核心升级**。
- **Wave 9 六大核心升级**：
  1. **双包 CI 自动编译（“两个都有”）与 `android-cn/` 统一迁移**：
     - `.github/workflows/build-android-apk.yml` 升级为双风味自动构建流水线，每次推送自动在同一 `releases/tag/android-latest` 页面产出两份功能完全一致的签名安装包：
       - 标准版 **`wanan-xiaoji.apk`**（`com.sjtu.wananxiaoji`，应用名 `晚安小记`）-> Release 直链 `https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk`，Web 代理 `/api/sleep-app/android-apk`；
       - 国内版 **`wanan-xiaoji-cn.apk`**（`com.sjtu.wananxiaoji.cn`，应用名 `晚安小记 国内版`）-> Release 直链 `https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji-cn.apk`，Web 代理 `/api/sleep-app/android-apk?edition=cn`，为 `1.6.x-cn` 老用户保留原包名无缝升级路径，并支持可选 `CN_ANDROID_KEYSTORE_BASE64` 固定签名 Secret。
     - 在仓库新建 [android-cn/README.md](../android-cn/README.md)，正式致谢 `yule-shi` `1.6.3-cn` 贡献并指引后续改动全部合流至主线。
  2. **本机通知 4 重睡眠心理学防打扰护栏**：
     - 改造原有“到点即弹”的本机提醒机制，内置 4 条顺人性护栏：
       1. **`05:00` 周期已完成跳过**：当晚在睡眠周期内已完成睡前小动作或记下经验，自动跳过后续睡前催促；
       2. **连续忽略静默退避跳过**：当 `consecutiveIgnoredDays >= 2` 时自动退避不打扰；
       3. **`park_ddl` 认知卸载跳过**：已点击「先交给明早清醒的我」暂存给明早的 DDL，不再在当晚重复弹窗；
       4. **`Night Quiet Guard`（夜间免打扰自动前移）**：凡原定落在 **`22:30 - 07:29`** 区间的 DDL 闹钟（如交大高频出现的 `23:59` 截止提醒），自动提前至 **`20:00`** 触发，防止临睡前突然弹出任务告警导致皮质醇飙升。
  3. **真实 `08:00` 早八与核对考试信号喂入 Stage 1 Bandit（100% 零 PII 不变）**：
     - 未经人工核对的校园抓取条目严格挡在 **`ImportReview` 核对门禁** 之后，不污染互斥分区待办视图，也不进入模型特征。
     - 经同学确认导入后，仅提取两个零文字结构化特征输入 Stage 1 Contextual Bandit：明日是否有真实 `08:00` 早八（`hasEarlyClassTomorrow`）与未来 7 天核对考试计数（`verifiedExamDue7dCnt`）。
     - 全部课程名、考试地点、体育场馆位置、学习通任务标题与登录会话严格留在手机本机，`GET /api/sleep-app/research-export`（`wanan-stage2-anon-v1`）保持 100% 零 PII。
  4. **统一暖色 / 暗夜触感界面收口**：
     - 将校园只读同步、本机提醒护栏开关与 4x2 桌面小部件管理全部收入统一的日夜暖色触感 **`SettingsSheet`** 中，移除割裂的原生 `AlertDialog` 弹窗体验；
     - **`CampusLoginActivity`** 同步适配日夜暖色主题，睡前操作不刺眼。
  5. **安全纵深加固与 5 项最小权限**：
     - 权限清单严格收口至 **5 项最小权限**：`INTERNET`、`ACCESS_NETWORK_STATE`、`POST_NOTIFICATIONS`、`SCHEDULE_EXACT_ALARM`、`RECEIVE_BOOT_COMPLETED`——**明确不申请 `VIBRATE`**（继续复用零权限 `View.performHapticFeedback`），且做到 **零启动权限弹窗**（仅当用户主动开启本机通知/精确提醒时按需引导授权）。
     - 新增 **`CampusHttp`** 域名白名单 + DNS 公网 IP SSRF 防护（阻断重定向或恶意域名探测局域网/回环地址）；`CampusLoginActivity` 登录 WebView 零 `JavascriptInterface` 注入；全局启用 `allowBackup=false` 与 `usesCleartextTraffic=false`。
  6. **统一全栈自动化测试与文档同步**：
     - 新增 CI JVM 单元测试 **`Wave9UnitTest.java`** 覆盖防打扰护栏、双包与校园解析逻辑；Web 回归套件 `verify-sleep-app.mjs` 扩至 **`17/17`**，与旧版 `verify-api.mjs` **`30/30`** 及 Stage 2 `stage2_offline_eval.py --self-test` **`11/11`** 共同构成全栈自动化回归门禁。
     - 同步更新 `README.md`、`android-cn/README.md`、`docs/ANDROID_TRIAL_GUIDE.md`、`docs/21-wanan-xiaoji-iteration-chronicle.md`、`docs/23-campus-7day-trial-protocol.md`、`docs/TEAM_PROGRESS_OVERVIEW.md` 与 `docs/evolution-log.md` 共 7 份核心文档（全量 `0` 个 `U+00B7`）。
- **当前状态说明**：Wave 9 当前由 Web、Android 双包与文档三路并行推进，代码合并、CI JVM 实测 + 双包编译签名及独立终审将在合流后统一执行；`git push` 保持本地待批状态。

---

## 附录：17 套自动化验收套件清单（`web/scripts/verify-sleep-app.mjs`）

| 套件 | 引入版本 | 验证内容 |
|---|---|---|
| **1** | `v2.6.0` | 初始状态、示例日历记录与温和经验兜底文案 |
| **2** | `v2.6.0` | 穿戴数据上报：优质睡眠鼓励 vs 欠佳睡眠 + 已完成小动作的情绪支持 |
| **3** | `v2.6.0` | 早间零打字预设点选、午后静默更新与自定义小动作 |
| **4** | `v2.6.0` | Canvas `.ics` 与小米/苹果/华为 DDL 导入、划掉与删除 |
| **5** | `v2.6.0` | 睡前收尾更新、跨端 `.ics` 闹钟下载与导航方案 A/B 切换 |
| **6** | `v2.7.0` | 留存升级：10 分钟贪睡缓冲、自适应卡点归因与干净起步重置 |
| **7** | `v2.9.0` | 心理闭环：跨夜胶囊存/拆、20 分钟纯玩留白持久化与顺势阶梯窗 |
| **8** | `v2.9.0` | 晨起 1 秒体感点选、诚实统计门槛（总 `>=6` 晚且双组 `>=2` 晚）与零 `U+00B7` 检查 |
| **9** | `v2.9.0` | 上海 `05:00` 睡眠切日：`01:30` 胶囊在 `08:30` 自动结转并正常拆封 |
| **10** | `v2.9.0` | `update_preset` / `set_capsule` 禁词 `400` 拦截、过期缓冲清理与旧档文案自动柔化迁移 |
| **11** | `v3.0.0` | Android WebAPK manifest、3 个动态 PNG 图标真实魔数与 `/sleep-sw.js` 缓存隔离卫生 |
| **12** | `v3.0.0` | `/api/sleep-app/android-apk` `302` 直链 / `?meta=1` 元数据与 `settings.reasonPresets` 禁词拦截 |
| **13** | `v3.1.0` | 触感微交互钩子、常驻三段胶囊底栏、`tactile.css` 编译规则与全路由零 `U+00B7` |
| **14** | `v3.2.0` | `05:00` 睡眠切日全链路统一：过零点状态持久化、`01:30` 记经验日期归属与 `park_ddl` 次日晨起提醒 |
| **15** | `v3.2.0` | Stage 1 Contextual Bandit 同晚确定性复用、`silent_backoff` 推送拦截、延迟奖励结算与零 PII `research-export` 导出 |
| **16** | `v3.3.0` | 无 `Buffer` 环境下中文 `ntfy` RFC 2047 编码兼容与离线产物 `app.js` 守卫校验（Wave 8.1 补齐） |
| **17** | `v3.4.0` | 双包 APK 路由（`/api/sleep-app/android-apk?edition=cn`）、`ImportReview` 人工核对门禁、互斥分区待办、真实 `hasEarlyClassTomorrow` / `verifiedExamDue7dCnt` 特征接入与零 PII 导出校验（Wave 9） |
