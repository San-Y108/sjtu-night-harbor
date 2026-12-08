# 晚安小记（`/sleep`）第二阶段完整迭代编年史（`#26 v2.6.0` -> `#31 v3.1.0`）

> 本文档延续 `docs/00` - `docs/20` 编号体系，接续 [20-product-evolution-chronicle.md](./20-product-evolution-chronicle.md)（第一阶段「夜泊 Night Harbor」`#01 v0.1.0` -> `#25 v2.5.0`），完整记录第二阶段主线 **「晚安小记」** 从立项到触感交互与安卓原生 App 落地的每一步迭代。
>
> - **公开仓库**：https://github.com/San-Y108/sjtu-night-harbor
> - **线上主入口**：https://sjtu-sleep-app.vercel.app （自动跳转 `/sleep`）
> - **安卓安装引导页**：https://sjtu-sleep-app.vercel.app/sleep?install=android
> - **配套进度手册**：[TEAM_PROGRESS_OVERVIEW.md](./TEAM_PROGRESS_OVERVIEW.md) | **工程流水账**：[evolution-log.md](./evolution-log.md)

---

## 六步演进总览表（`#26 v2.6.0` -> `#31 v3.1.0`）

| 序号 / 版本 | 日期与波次 | 参考提交 / 产物 | 核心里程碑 | 测试与终审 |
|---|---|---|---|---|
| **#26 `v2.6.0`** | `2026-12-06` | `c268e0a`（本地 Git 已归档） | 极简无 AI 感 `/sleep` 三页移动端底座、4 时段陪伴流、多源 DDL 与穿戴接入 | `verify-sleep-app.mjs` **5/5** + 旧版 **30/30** |
| **#27 `v2.7.0`** | `2026-12-06` | `7f32a8b`（本地 Git 已归档） | 抗心理逆反（Anti-Reactance）留存升级、Upstash Redis 持久化、独立上线 `sjtu-sleep-app.vercel.app` | `verify-sleep-app.mjs` **6/6** + 旧版 **30/30** |
| **#28 `v2.8.0`** | `2026-12-07 ~ 12-08` (Waves 1-2) | 3 份深度研究手册（共 1,309 行） | 逆人性机制 + 18 款跨行业软件闭环图谱、深夜 `00:15` 断点审计、30 天长期接受飞轮 | 静态核验全通、零 `U+00B7` 中点 |
| **#29 `v2.9.0`** | `2026-12-08` (Wave 3 `psych-loop-v4`) | `b8517a1` / `4647af5` / `e1b277b`（发布流水） | 四大顺人性闭环落地（`05:00` 切日、跨夜胶囊、20m 纯玩、15s `4-4-7` 呼吸、阶梯窗、诚实 6 晚体感账本）+ 6 项盲审缺陷清零 | `verify-sleep-app.mjs` **10/10** / 终审 **96/100 (`strong`)** |
| **#30 `v3.0.0`** | `2026-12-08` (Wave 4 `android-trial-v5`) | `f6f861d`（发布流水）/ APK `v1.3.0` | 安卓双通道试用交付：25 KB 零依赖签名 WebView 壳、离线呼吸页、GitHub Actions 云端自动编签、动态 PNG 图标与 `/sleep-sw.js` | `verify-sleep-app.mjs` **12/12** / 终审 **96/100 (`strong`)** |
| **#31 `v3.1.0`** | `2026-12-08` (Wave 5 `tactile-ux-v6` + Wave 6 P2 收口) | 已同步 `main` 主分支 | 全链路触感微交互（轴锁横滑、三胶囊底栏、`<16ms` 乐观更新、下拉抽屉）+ 安卓 `WananNativeBridge` 零权限微震/状态栏/返回手势 + 3 项 P2 清零 | `verify-sleep-app.mjs` **13/13** / 终审 **95/100 (`strong`)** + `390x844` 零溢出 |

> **版本记录说明**：`#26`（`c268e0a`）与 `#27`（`7f32a8b`）已归档于仓库历史提交；`#28`-`#31` 的提交号（`b8517a1` / `4647af5` / `e1b277b` / `f6f861d`）对应各波次独立发布记录，当前仓库主分支已整合全部最新源码、团队文档与验证脚本，旧版「夜泊」基线保持零侵入。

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
  Wave 5 终审（95/100）指出 3 项不影响上线的 Web 手感细节，在 Wave 6（`l1-w6-p2-polish`，仅改 2 个文件）已全部清零并通过 `tsc` + `pnpm lint` + `pnpm build`（0 错 0 警告）：
  1. `TactileSheetFrame.tsx` 改为纵向 `flex` 布局，顶部拖拽条与关闭按钮固定置顶，内容区独立滚动并防滚动穿透；拖拽状态拆入仅 `open` 时挂载的内部组件，重开自动归零。
  2. `SleepAppShell.tsx` 轻提示 `Toast` 层级由 `z-40` 提升至 `z-[60]`，打开底部抽屉时不再被遮罩（`z-50`）挡住。
  3. `SleepAppShell.tsx` 新增 `shouldSnapBack` 状态（仅未翻页/取消时做 `220ms` 回弹，成功翻页立即归零，避免与入场滑页动画反向叠加），并放宽横滑起手区（不再拦截日历格等普通按钮与链接，仅排除输入框、可编辑区与 `data-no-page-swipe`，水平移动 `>= 10px` 且 `|dx| > |dy| * 1.25` 才锁定翻页）。
  *(注：另 2 项属环境/旧系统边界——本地沙箱无 Android SDK 实编译需推 GitHub Actions 验证，以及 Android 7.0-7.1 API 24-26 浅色导航栏图标系统限制，均已透明记录。)*
- **测试与真机视口验证**：`verify-sleep-app.mjs` 扩至 **13/13**（新增 Suite 13 验证触感钩子、三段底栏常显、`tactile.css` 产物与全路由零 `U+00B7`）；`390x844` 移动端视口实测 `0` 控制台报错、`0` 失败请求、三页与抽屉零横向溢出；旧版 `verify-api.mjs` 保持 **30/30**。

---

## 附录：13 套自动化验收套件清单（`web/scripts/verify-sleep-app.mjs`）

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
