# 团队进度总览与分工协作手册

> 面向上海交通大学「晚安小记 / 夜泊 Night Harbor」项目小组成员的一页式看板。打开这一份文档，就能知道现在做到哪一步、两代产品怎么共存、各角色改哪些文件，以及未来 7 天怎么带同学试用和访谈。

---

## 1. 当前状态快照（2026-12-11）

| 项目维度 | 当前状态 | 入口 / 依据 |
|---|---|---|
| **公开代码仓库** | `San-Y108/sjtu-night-harbor`（`main` 主分支） | https://github.com/San-Y108/sjtu-night-harbor |
| **当前主线产品** | **晚安小记**（`/sleep`，**`#34 v3.4.0`** / Wave 9 `w9-unified-campus-dual-apk`） | https://sjtu-sleep-app.vercel.app/sleep |
| **安卓双包统一发布（`v1.7.0`）** | **`v1.7.0` (`versionCode 110`)**，Android 8.0 (API 26)+，CI 自动同时产出两份同代码签名包（“两个都有”）：<br>1. 标准版 `wanan-xiaoji.apk`（`com.sjtu.wananxiaoji`，`晚安小记`）<br>2. 国内版 `wanan-xiaoji-cn.apk`（`com.sjtu.wananxiaoji.cn`，`晚安小记 国内版`，无缝承接 `yule-shi` `1.6.x-cn`）<br>融合交大只读校园接入、4 重睡眠防打扰本机提醒（含 `Night Quiet Guard`）、4x2 桌面小部件与主线离线 SPA；仅 5 项最小权限（无 `VIBRATE`、零启动弹窗），`allowBackup=false`、`usesCleartextTraffic=false` | Release 汇总：https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest <br>标准版代理：https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk <br>国内版代理：https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk?edition=cn <br>引导页：https://sjtu-sleep-app.vercel.app/sleep?install=android |
| **保留研究基线** | **夜泊 Night Harbor**（`/` 根目录，`v2.5.0`） | https://sjtu-harbor-v25.vercel.app |
| **自动化验收** | **已过审基线（Wave 8.1）**：Web **`46 / 46`**（晚安小记 `16/16` + 夜泊 `30/30`）+ Stage 2 **`11/11`** 全绿；<br>**Wave 9 全栈回归矩阵（合流验证中）**：CI JVM 单元测试 `Wave9UnitTest.java` + 晚安小记 **`17/17`** + 夜泊 **`30/30`** + Stage 2 **`11/11`** | `android-app/` (`Wave9UnitTest.java`) + `web/scripts/verify-sleep-app.mjs` + `web/scripts/verify-api.mjs` + `scripts/stage2_offline_eval.py` + `.github/workflows/build-android-apk.yml` |
| **独立盲审与视口检查** | Wave 3 `96/100 strong` / Wave 4 `96/100 strong` / Wave 5 `95/100 strong` + Wave 6 P2 清零 / Wave 7.1 `96/100 strong` / **Wave 8.1 复审 `96/100 strong`**（0 P0 / 0 P1）；`390x844` 零横向溢出；**Wave 9 待合流终审** | 详见 [21-wanan-xiaoji-iteration-chronicle.md](./21-wanan-xiaoji-iteration-chronicle.md) |
| **当前所处阶段** | 协作同学 `yule-shi` `1.6.3-cn` 校园能力已与主线 Wave 5-8 统一为 `#34 v3.4.0` / Android `v1.7.0` 双包版（原目录留存 [android-cn/README.md](../android-cn/README.md) 迁移说明），待 Wave 9 合流复验与 CI 双包编签后推进 **7 天校园试用与零隐私数据回收** | 详见 [ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md) 与 [23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md) |

**全站不可破的 4 条设计底线**（改任何文案或页面前务必确认）：
1. **零红格羞耻**：全站禁用 `#EF4444` 红色警告，日历和开屏门禁统一三态暖色；未完成睡前小动作固定提示 **“我们又积累了一次经验”**。
2. **凌晨 `05:00` 睡眠切日**：`00:00-04:59` 归属昨晚睡眠周期，熬夜后存的「明早小确幸胶囊」在 `05:00` 后自动结转进晨起待拆区。
3. **不锁屏、不截断、不丢失**：15 秒 `4-4-7` 慢呼吸完整走完且随时可停；20 分钟纯玩留白和 10 分钟缓冲按截止时间戳持久化，关掉抽屉重开不归零。
4. **诚实体感统计与干净中文**：晨起体感对照必须满足 **总样本 `>= 6` 晚且早收尾与晚睡两组各 `>= 2` 晚** 才出百分比；全站禁用 `U+00B7` 中点字符与 AI 腔套话（如“睡眠评分 / 连续记录清零 / 抓手 / 颗粒度 / 建议您”）。

---

## 2. 两次产品认知跃迁与双阶段零干扰共存

### 两次认知跃迁

| 阶段 | 版本区间 | 我们当时的核心假设 | 实测后发现的真相 | 带来的产品转向 |
|---|---|---|---|---|
| **第一阶段：夜泊 Night Harbor** | `#01 v0.1.0` -> `#25 v2.5.0` | 把昼夜节律曲线、咖啡因半衰期、14 天 DDL 热力图、午睡计时和睡眠教练都做好，同学看懂数据就会早睡。 | 白天看很专业，适合课程答辩与科研试点；但 **深夜 `00:15` 同学脑子已经累了**，面对图表和工具箱只会想关掉页面。 | 先在 `v2.0.0` 做三层收拢，随后决定开辟极简主线 `/sleep` 重新出发。 |
| **第二阶段起步：极简反逆反** | `#26 v2.6.0` -> `#27 v2.7.0` | 砍掉全部图表，只留 `今晚 / 日历 / 待办` 3 页 + 4 时段免打字陪伴，就能降低使用门槛。 | 门槛降下来了，但还是偏向“管自己少玩手机”；深夜点去睡等于“快乐立刻清零”，一旦熬过零点还容易翻篇丢记录。 | 引入 Wave 1-2 心理学与 18 款跨行业软件深度拆解，转向顺人性正反馈闭环。 |
| **第二阶段成熟：顺人性闭环 + 原生手感** | `#28 v2.8.0` -> `#31 v3.1.0` | 不跟人性对抗：睡前允许先留 20 分钟纯玩、把想看的内容存成明早胶囊、每次只温和前移 15-20 分钟、攒够 6 晚用自己的体感说话；再配上安卓轻量 App 和顺手微交互，让同学“点着舒服、愿意多留一周”。 | 三个盲审波次均拿到 `95-96/100 strong`，核心心理断点与移动端溢出清零。 | 进一步追问“要不要微调深夜聊天大模型”，形成 7 切面微心理与零打字小模型路线。 |
| **第二阶段智能闭环：微心理路由 + Stage 2 实证管线** | `#32 v3.2.0` (`Wave 7`) | 深夜反聊天（打字反而提神），把智能藏进时机、睡眠窗、4 臂低阻力卡片排序与静默退避，用零隐私脱敏轨迹支撑离线反事实评估与答辩。 | 统一全链路 `05:00` 切日，落地 `park_ddl` 暂存明早、Stage 1 分桶 Thompson Sampling、`research-export` 白名单导出与纯 Python `stage2_offline_eval.py`（`--self-test` 11/11，Wave 7.1 复审 `96/100 strong`）。 | 具备可答辩的微心理与反事实评估底座，进入安卓国内网络可用性升级。 |
| **第二阶段国内离线统一：离线优先 APK + 安全同步** | `#33 v3.3.0` (`Wave 8-8.1` / Android `v1.5.0`) | 国内校园网与宿舍夜间断网下，依赖 `vercel.app` 的在线 WebView 壳会成为真实留存瓶颈；吸收 `1.4.0-cn` 离线思路并补齐主线能力才能稳定做 7 天试用。 | 内置离线 SPA（`appassets.androidplatform.net`）+ 本地 API、`NativeHttp` SSRF 防护、硬件 `SecureStore`、坚果云 WebDAV、小米睡眠 15m 节流同步与 `ACTION_CREATE_DOCUMENT` 导出；清零无 `Buffer` 中文 `ntfy` 编码等缺陷，Wave 8.1 复审通过 **`96/100 strong`**（Web `16/16` + `30/30` + Stage 2 `11/11`）。 | 离线底座稳固，进一步把协作同学 `yule-shi` `1.6.3-cn` 校园生态与主线合二为一。 |
| **第二阶段校园统一双包：只读校园 + 防打扰提醒 + 双 APK** | **`#34 v3.4.0`** (`Wave 9` / Android `v1.7.0`, `versionCode 110`) | 交大早八课表/考试/体育场馆/学习通与本机提醒能大幅提升日常黏性，但必须先过人工核对门禁、补齐防睡前焦虑护栏并保持零隐私与单代码库双包发布。 | 融合 `yule-shi` `1.6.3-cn`（`db5076227b`）进主线，新增 4 重防打扰提醒（含 `Night Quiet Guard` 将 `22:30-07:29` 闹钟前移到 `20:00`）、真实 `hasEarlyClassTomorrow` / `verifiedExamDue7dCnt` 喂入 Stage 1 Bandit（零 PII 不变）、统一日夜暖色 `SettingsSheet` 与 `CampusLoginActivity`、5 项最小权限 + `CampusHttp` SSRF 加固，CI 自动产出标准版 + 国内版双包并跑 `Wave9UnitTest.java`。 | 按 [23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md) 发双包招募交大同学试用，回收零隐私匿名 JSON 跑 1 行命令产出答辩实证。 |

### 两套产品如何在同一仓库零干扰共存

- **域名自动分流**：`web/src/app/page.tsx` 读取请求 `host`，凡是 `sjtu-sleep-app.*` 或 `wanan-sjtu.*` 自动 `redirect("/sleep")`；`sjtu-harbor-v25.vercel.app` 与本地 `localhost:3000/` 保持渲染第一阶段「夜泊 `v2.5.0`」。
- **六层目录硬隔离**：
  - **页面与样式**：夜泊用 `web/src/app/globals.css`；晚安小记独立使用 `web/src/app/sleep/` + `web/src/app/sleep/tactile.css`。
  - **组件目录**：夜泊在 `web/src/components/*.tsx`；晚安小记全部在 `web/src/components/sleep-app/*.tsx`。
  - **业务与存储**：夜泊在 `web/src/lib/*.ts`；晚安小记全部在 `web/src/lib/sleep-app/*.ts`（共用只读访客 Cookie ID `nh_uid`，存储 key 彼此独立）。
  - **后端接口**：夜泊用 `/api/*`；晚安小记全部收在 `/api/sleep-app/*`。
  - **PWA 离线缓存**：夜泊用 `web/public/sw.js` + `/manifest.webmanifest`；晚安小记用 `web/public/sleep-sw.js` + `/sleep/manifest.webmanifest`（均不缓存 `/api/*`）。
  - **回归测试与离线评估**：夜泊跑 `verify-api.mjs`（30 套）；晚安小记跑 `verify-sleep-app.mjs`（17 套）；Android 跑 JVM 单元测试 `Wave9UnitTest.java`；Stage 2 离线评估独立位于仓库根目录 `scripts/stage2_offline_eval.py`（纯 Python 3 标准库，互不覆盖）。

---

## 3. 页面与交互架构图

```mermaid
flowchart LR
  subgraph Entry["1. 入口与开屏门禁"]
    URL["sjtu-sleep-app.vercel.app / APK"] -->|"Host 重定向"| SleepPage["/sleep SSR (page.tsx)"]
    SleepPage -->|"当日首次且非 ?install=android"| Splash["SplashCalendarGate (三态暖色日历 150ms 淡出)"]
    SleepPage -->|"已看过或 ?install=android"| Shell["SleepAppShell 主壳"]
    Splash -->|"自动/点击进入"| Shell
  end

  subgraph Nav["2. 导航与手势"]
    Shell --> TopBar["顶栏 (日夜主题 / 通知预览 / 安卓版 / 设置)"]
    Shell --> Dock["底部常驻三段胶囊 + 轴锁横滑 + 左右方向键"]
    Shell --> Toast["顶层轻提示 Toast (z-[60], 乐观更新与失败回滚)"]
  end

  subgraph Screens["3. 三个主页面"]
    Dock --> Tonight["今晚 TonightHomeView (4时段卡片 / 小动作 / 胶囊 / 体感)"]
    Dock --> Calendar["日历 SleepCalendarView (零红格三态月历 / 阶梯窗 / 6晚证据账本)"]
    Dock --> Todo["待办 DdlTodoView (ImportReview 核对门禁 / 互斥分区待办 / 置顶先做)"]
  end

  subgraph Drawers["4. 4 类下拉触感抽屉 (TactileSheetFrame >72px 关闭)"]
    TopBar --> D1["NotificationFlowDrawer (4时段 / 20m纯玩 / 15s 4-4-7双环呼吸)"]
    TopBar --> D2["SettingsSheet (统一收纳校园只读同步 / 防打扰提醒 / 4x2小部件 / 匿名导出)"]
    Todo --> D3["ImportDdlModal (Canvas Token 或 .ics / 手机待办导入)"]
    TopBar --> D4["AndroidInstallSheet (标准版与国内版双包直链 / 桌面PWA / 微信转发文案)"]
  end

  subgraph Backend["5. 持久化、离线引擎、校园只读接入、在线 Bandit 与双包安卓原生能力 (v1.7.0)"]
    Shell <-->|"Web 在线 GET/POST"| API["/api/sleep-app/* (11条路由, 含 ?edition=cn 与 research-export)"]
    API <--> Store["store.ts (Upstash Redis / 本地 JSON + 05:00 切日统一)"]
    API --> Psych["psychology-loop.ts (05:00切日 / 真实早八与考试信号 / Stage 1 Bandit / 静默退避)"]
    API -.->|"wanan-stage2-anon-v1 零PII"| Stage2["scripts/stage2_offline_eval.py (PII防火墙 / IPS-SNIPS-DR / 4态HMM / GroupKFold)"]
    Shell <-->|"APK 离线 SPA (appassets.androidplatform.net)"| LocalEngine["本地 API 引擎 + ACTION_CREATE_DOCUMENT 原生 .json 导出"]
    LocalEngine <-->|"CampusHttp 域名白名单+DNS公网IP / NativeHttp + AES-GCM SecureStore"| CloudSync["可选: 交大只读校园(早八/考试/场馆/学习通) / 坚果云 WebDAV / 小米睡眠 15m 同步"]
    LocalEngine --> Reminder["4重睡眠防打扰本机提醒 (Night Quiet Guard 22:30-07:29->20:00) + 4x2 桌面小部件"]
    Shell <-->|"haptics.ts / __wananHandleBack"| Bridge["window.WananNative (WananNativeBridge)"]
    Bridge --> APK["Android v1.7.0 双包 (5项最小权限无VIBRATE / 零启动弹窗 / 日夜CampusLoginActivity)"]
  end
```

---

## 4. 小组成员分工入口表

| 分工方向 | 负责事项 | 主要改哪些文件 | 先看哪几份文档 | 改完后怎么自检 |
|---|---|---|---|---|
| **产品文案与心理护栏** | 4 时段提醒语气、预设小动作、小确幸胶囊文案、禁词表、去红化检查 | `web/src/lib/sleep-app/copy-engine.ts`<br>`web/src/lib/sleep-app/seed.ts`<br>`web/src/lib/sleep-app/psychology-loop.ts`<br>`web/src/lib/sleep-app/validation.ts` | [SLEEP_PSYCHOLOGY_LOOP_ATLAS.md](./SLEEP_PSYCHOLOGY_LOOP_ATLAS.md)<br>[ANTI_WILLPOWER_CRITIQUE.md](./ANTI_WILLPOWER_CRITIQUE.md) | 确认无 `U+00B7` 中点、保留“我们又积累了一次经验”、跑 `verify-sleep-app.mjs` |
| **前端交互与视觉手感** | 三主屏布局、横滑切页、抽屉下拉手感、双环 `4-4-7` 呼吸动效、日夜配色与 `390px` 窄屏适配 | `web/src/components/sleep-app/*.tsx`<br>`web/src/app/sleep/tactile.css`<br>`web/src/lib/sleep-app/haptics.ts` | [21 编年史 第 4/6 章](./21-wanan-xiaoji-iteration-chronicle.md)<br>[07-ui-design-system.md](./07-ui-design-system.md) | `pnpm lint && pnpm build` + 手机 `390x844` 零横向溢出 + `verify-sleep-app.mjs` |
| **后端接口 / 校园同步与穿戴** | 状态读写、Upstash Redis、`05:00` 切日统一、`park_ddl` 暂存明早、`ImportReview` 核对门禁、互斥分区待办、`/api/sleep-app/android-apk?edition=cn`、`research-export` 零 PII 导出 | `web/src/app/api/sleep-app/**/route.ts`<br>`web/src/lib/sleep-app/store.ts`<br>`web/src/lib/sleep-app/connectors.ts`<br>`web/src/lib/sleep-app/types.ts` | [03-tech-feasibility-canvas-wearables.md](./03-tech-feasibility-canvas-wearables.md)<br>[21 编年史 第 1/2/4/7/9 章](./21-wanan-xiaoji-iteration-chronicle.md) | `node scripts/verify-sleep-app.mjs`（17 套）+ `node scripts/verify-api.mjs`（30/30，确保零误伤旧版） |
| **算法建模与离线反事实评估** | Stage 1 分桶 Thompson Sampling（接入真实 `hasEarlyClassTomorrow` 与 `verifiedExamDue7dCnt`）与静默退避、Stage 2 OPE（IPS/SNIPS/截断 DR）、4 状态 Markov/EM HMM、GroupKFold 特征归因与权重导出 | `web/src/lib/sleep-app/psychology-loop.ts`<br>`scripts/stage2_offline_eval.py` | [22-micro-psychology-and-model-roadmap.md](./22-micro-psychology-and-model-roadmap.md)<br>[23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md) | `python3 scripts/stage2_offline_eval.py --self-test`（11/11 全绿，退出码 0，零 `U+00B7`） |
| **安卓双包客户端与分发 (`v1.7.0`)** | 标准版 (`com.sjtu.wananxiaoji`) + 国内版 (`com.sjtu.wananxiaoji.cn`) 双风味构建、`CampusHttp` 域名白名单 + DNS 公网 IP SSRF 防护、日夜主题 `CampusLoginActivity`（零 `JavascriptInterface`）、4 重防打扰本机提醒（含 `Night Quiet Guard`）、4x2 桌面小部件、坚果云 WebDAV、小米睡眠 `05:00` 同步、`Wave9UnitTest.java` 与双包 CI（含可选 `CN_ANDROID_KEYSTORE_BASE64`） | `android-app/`<br>`.github/workflows/build-android-apk.yml`<br>`android-cn/README.md`<br>`web/src/lib/sleep-app/android-release.ts` | [ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md)<br>[android-cn/README.md](../android-cn/README.md)<br>[21 编年史 第 5/6/8/9 章](./21-wanan-xiaoji-iteration-chronicle.md) | 确认仅 5 项最小权限（无 `VIBRATE`、零启动弹窗）、`allowBackup=false`、`usesCleartextTraffic=false`、`v1.7.0` (`versionCode 110`)、推送后核验 CI `Wave9UnitTest.java` 与双包 `SHA-256` |
| **校园试用与用户访谈** | 招募 8-20 名同学、指导选装标准版/国内版 `v1.7.0` APK 或 PWA、协助可选校园核对/防打扰提醒/小米同步/坚果云备份、跟踪 7 天指标 `M1-M5`、60 秒轻访谈 / `Q1-Q5` 深访、回收零隐私 JSON 并跑 1 行命令报告 | 本地 `./trial_exports/`（**严禁提交公开仓库**，勿存姓名/Token/应用密码/作业或校园标题地点） | [23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md)<br>[LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md)<br>[ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md) | 跑 `python3 scripts/stage2_offline_eval.py --input-dir ./trial_exports --export-policy ./stage2_policy.json` 并对照 `Go / Fix / Pivot` 输出结论 |

---

## 5. 接下来 7 天校园同学试用与访谈推进步骤

严格衔接 [23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md)（可直接转发的 3 套微信文案、透明隐私白名单、Day 1/3-4/7 清单、60 秒轻访谈与 1 行跑数 SOP）、[ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md)（发包安装）与 [LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md)（完整 15 分钟 `Q1-Q5` 访谈提纲）：

1. **Day 0（准备与招募，目标 8-12 名同学）**
   - 尽量覆盖 4 类作息画像：常赶 DDL 型、睡前刷手机型、规律偏晚型、有/无手环混搭。
   - 使用 [ANDROID_TRIAL_GUIDE.md 第 6 节](./ANDROID_TRIAL_GUIDE.md#6-转发给微信群的邀请话术模板) 或 [23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md) 的微信群文案发送；安卓同学（Android 8.0+）推荐直接装 **`v1.7.0`** 统一双包版（新同学选 `wanan-xiaoji.apk`，此前装过 `1.6.x-cn` 的老同学选 `wanan-xiaoji-cn.apk`；GitHub Releases 或群文件直传，免翻墙/宿舍断网可用），iOS 与 Android 7.x 同学给 `https://sjtu-sleep-app.vercel.app/sleep`（添加到主屏幕）。
   - **零剧透原则**：提前只说“这是轻陪伴早睡小工具，哪怕晚睡也不会扣分”，不要剧透“胶囊 / 4-4-7 / 6 晚证据”设计意图，让同学自然体验。记录每人的入组前 5 晚大致入睡中位数 `B0` 和早睡受苦感自评（1-5 分）。
2. **Day 1（盯紧第 1 晚零剥夺入口）**
   - 协助安卓同学按小米/华为/OPPO/vivo 步骤放行自签名安装（如微信传 APK 变成 `.apk.1`，提醒改名或改用直链/QQ）。
   - 提醒同学在设置页点一次“清空示例，开始真实记录”（或确认是否想先看 8 天示例），观察 **M1（第 1 晚零剥夺接纳率，目标 `>= 80%`）**：打开睡前抽屉后是否愿意完成任一出口（呼吸去睡 / 先纯玩 20m / 存胶囊 / 记下经验）。
3. **Day 2 - Day 5（自然使用，不催打卡）**
   - **禁止** 在群里天天催促“大家今晚记得打卡”，否则测不出真实自愿留存。
   - 重点观察两个真实节点：
     - **M2**：点完「先纯玩 20 分钟」后，倒计时结束 15 分钟内主动收尾的比例。
     - **M3（关键防流失指标，目标 `>= 75%`）**：同学第一次晚睡或整晚漏记后，48 小时内是否还会自己点回来。
     - 顺便收集零点 `00:00-04:59` 存的胶囊在早上是否正常转入待拆区。
4. **Day 6 - Day 7（解锁个人体感账本 + 15 分钟深访）**
   - 统计 **M4（D6/D7 主动留存与满 6 晚体感达标率）** 与 **M5（入睡中位数前移量 `B0 - B1` 与受苦感净变化）**。
   - 抽至少 5 位同学（包含用得顺的 + 中途晚睡/断更的），按 [LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md) 的 **Q1-Q5** 做 15 分钟 1v1 访谈：
     - `Q1` 深夜 `00:15` 真实一瞬间回溯
     - `Q2` 有没有感到被管、别扭或说教的地方（要截图）
     - `Q3` 首次晚睡看到暖沙色日历与“我们又积累了一次经验”的第一反应
     - `Q4` 跨夜「明早小确幸胶囊」有没有真的让人愿意早点放下手机
     - `Q5` 对 6 晚体感对照账本的信任度，以及下周一还会不会继续用
5. **Day 7 晚（小组 30 分钟复盘与 Go / Fix / Pivot 拍板）**
   - **Go（扩到 30-50 人 30 天测试）**：`M1 >= 80%`、`M3 >= 75%`、`M4 留存 >= 70%`，无切日/统计 Bug，晚睡组受苦感自评明显好转（`>= +0.7`）。
   - **Fix（单点微调后复测 7 天）**：整体不反感（`M3 >= 60%`），但局部环节掉队（如体感点不满 6 晚、纯玩结束缺提醒、4-4-7 停气觉得略长）。
   - **Pivot（重检核心假设）**：`M1 < 60%` 或 `M3 < 50%`，或纯玩留白反而导致入睡推迟 `>= 20` 分钟，先暂停扩量并排查触达方式。

> **1 键回收与 1 行跑数**：第 7 天请同学在「设置」页点 **`导出匿名科研试用数据包（不含昵称与待办文字）`**（安卓 `v1.7.0` 优先调起系统原生文件保存器 `ACTION_CREATE_DOCUMENT` 保存 `wanan-stage2-anon-*.json`；若系统保存不可用则自动回退到剪贴板复制；全部校园标题与地点严格留在手机本机，绝不出文件），将回收文件放进本地 `./trial_exports/`（切勿提交 Git），运行：
> `python3 scripts/stage2_offline_eval.py --input-dir ./trial_exports --export-policy ./stage2_policy.json`
>
> **协作提醒**：如需把多轮内测标准版/国内版 APK 升级为“直接覆盖安装、不用先卸载旧版”，请维护同学按 [ANDROID_TRIAL_GUIDE.md 第 5 节](./ANDROID_TRIAL_GUIDE.md#5-给维护同学云端自动编译与双包固定签名配置) 配置一次 GitHub Secrets 固定签名密钥即可（国内版支持可选 `CN_ANDROID_KEYSTORE_BASE64`）。

---

## 6. 核心文档快速导航

| 文档 | 定位 | 适合什么时候打开 |
| --- | --- | --- |
| [23-campus-7day-trial-protocol.md](./23-campus-7day-trial-protocol.md) | 7 天校园试用与数据回收手册 | 拉同学试用、发双包微信文案、说明校园零隐私白名单、第 7 天回收 JSON 跑答辩报告 |
| [22-micro-psychology-and-model-roadmap.md](./22-micro-psychology-and-model-roadmap.md) | 7 切面微心理图谱与个性化小模型演进蓝图 | 准备科研/课程答辩、理解为何不做劝睡聊天 LLM、调整 Bandit 先验与特征 |
| [21-wanan-xiaoji-iteration-chronicle.md](./21-wanan-xiaoji-iteration-chronicle.md) | 晚安小记第二阶段逐步编年史（`#26 v2.6.0` -> `#34 v3.4.0`） | 查某个功能在哪一版上线（含 Wave 8.1 复审 `96/100` 与 Wave 9 校园统一/防打扰提醒/双包发布）、17 套验收套件 |
| [evolution-log.md](./evolution-log.md) | 全周期工程流水账（`v0.4.0` -> `v3.4.0`） | 按版本快速查里程碑、总索引表与历史验证快照 |
| [ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md) | 安卓双包试用与校园生态安装指南（`v1.0.0` -> `v1.7.0`） | 双包选择、5 项最小权限、只读校园核对、各品牌夜间防打扰提醒放行、坚果云换机、小米同步与双包 CI 固定签名 |
| [android-cn/README.md](../android-cn/README.md) | `android-cn/` 统一迁移说明 | 致谢 `yule-shi` `1.6.3-cn` 贡献，确认所有校园/提醒/小部件代码已并入主线与双包 CI |
| [LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md) | 长期自愿接受飞轮与 15 分钟深访手册 | 需要做完整 5 题 `Q1-Q5` 1v1 访谈与速记卡时 |
| [SLEEP_PSYCHOLOGY_LOOP_ATLAS.md](./SLEEP_PSYCHOLOGY_LOOP_ATLAS.md) | 18 款跨行业软件闭环与心理学图谱 | 查阅底层心理学文献机制与竞品劝退教训 |
| [ANTI_WILLPOWER_CRITIQUE.md](./ANTI_WILLPOWER_CRITIQUE.md) | `00:15` 断点审计与 6 条防臃肿护栏 | 评审新功能是否违背极简顺人性底线 |
| [20-product-evolution-chronicle.md](./20-product-evolution-chronicle.md) | 第一阶段「夜泊 Night Harbor」编年史（`#01` -> `#25`） | 追溯 `/` 旧版基线功能与早期演进 |
