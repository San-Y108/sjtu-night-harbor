# 团队进度总览与分工协作手册

> 面向上海交通大学「晚安小记 / 夜泊 Night Harbor」项目小组成员的一页式看板。打开这一份文档，就能知道现在做到哪一步、两代产品怎么共存、各角色改哪些文件，以及未来 7 天怎么带同学试用和访谈。

---

## 1. 当前状态快照（2026-12-08）

| 项目维度 | 当前状态 | 入口 / 依据 |
|---|---|---|
| **公开代码仓库** | `San-Y108/sjtu-night-harbor`（`main` 主分支） | https://github.com/San-Y108/sjtu-night-harbor |
| **当前主线产品** | **晚安小记**（`/sleep`，`v3.1.0`） | https://sjtu-sleep-app.vercel.app |
| **安卓轻量安装包** | `wanan-xiaoji.apk`，`v1.3.0` (`versionCode 103`)，包名 `com.sjtu.wananxiaoji`，约 25 KB，仅 2 项联网权限 | 引导页：https://sjtu-sleep-app.vercel.app/sleep?install=android <br> 直链：https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk <br> Release：https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest |
| **保留研究基线** | **夜泊 Night Harbor**（`/` 根目录，`v2.5.0`） | https://sjtu-harbor-v25.vercel.app |
| **自动化验收** | **43 / 43 全绿**（夜泊 `30/30` + 晚安小记 `13/13`） | `web/scripts/verify-api.mjs` + `web/scripts/verify-sleep-app.mjs` |
| **独立盲审与视口检查** | Wave 3 `96/100 strong` / Wave 4 `96/100 strong` / Wave 5 `95/100 strong` + Wave 6 3 项 P2 收口；`390x844` 零横向溢出 | 详见 [21-wanan-xiaoji-iteration-chronicle.md](./21-wanan-xiaoji-iteration-chronicle.md) |
| **当前所处阶段** | 主线功能、触感微交互与安卓 APK 工程已齐备，准备进入 **7 天校园小规模试用与访谈**（8-12 名交大同学） | 详见 [LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md) |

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
| **第二阶段成熟：顺人性闭环 + 原生手感** | `#28 v2.8.0` -> `#31 v3.1.0` | 不跟人性对抗：睡前允许先留 20 分钟纯玩、把想看的内容存成明早胶囊、每次只温和前移 15-20 分钟、攒够 6 晚用自己的体感说话；再配上安卓 25 KB 轻量 App 和顺手微交互，让同学“点着舒服、愿意多留一周”。 | 三个盲审波次均拿到 `95-96/100 strong`，核心心理断点与移动端溢出清零。 | 下一步交给真实交大同学跑 7 天内测，用 `M1-M5` 实测数据决定 Go / Fix / Pivot。 |

### 两套产品如何在同一仓库零干扰共存

- **域名自动分流**：`web/src/app/page.tsx` 读取请求 `host`，凡是 `sjtu-sleep-app.*` 或 `wanan-sjtu.*` 自动 `redirect("/sleep")`；`sjtu-harbor-v25.vercel.app` 与本地 `localhost:3000/` 保持渲染第一阶段「夜泊 `v2.5.0`」。
- **六层目录硬隔离**：
  - **页面与样式**：夜泊用 `web/src/app/globals.css`；晚安小记独立使用 `web/src/app/sleep/` + `web/src/app/sleep/tactile.css`。
  - **组件目录**：夜泊在 `web/src/components/*.tsx`；晚安小记全部在 `web/src/components/sleep-app/*.tsx`。
  - **业务与存储**：夜泊在 `web/src/lib/*.ts`；晚安小记全部在 `web/src/lib/sleep-app/*.ts`（共用只读访客 Cookie ID `nh_uid`，存储 key 彼此独立）。
  - **后端接口**：夜泊用 `/api/*`；晚安小记全部收在 `/api/sleep-app/*`。
  - **PWA 离线缓存**：夜泊用 `web/public/sw.js` + `/manifest.webmanifest`；晚安小记用 `web/public/sleep-sw.js` + `/sleep/manifest.webmanifest`（均不缓存 `/api/*`）。
  - **回归测试**：夜泊跑 `verify-api.mjs`（30 套）；晚安小记跑 `verify-sleep-app.mjs`（13 套），互不覆盖。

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
    Dock --> Todo["待办 DdlTodoView (Canvas与手机待办 / 划掉 / 置顶先做)"]
  end

  subgraph Drawers["4. 4 类下拉触感抽屉 (TactileSheetFrame >72px 关闭)"]
    TopBar --> D1["NotificationFlowDrawer (4时段 / 20m纯玩 / 15s 4-4-7双环呼吸)"]
    TopBar --> D2["SettingsSheet (预设动作 / 提醒渠道 / 导航方案 / 清空示例)"]
    Todo --> D3["ImportDdlModal (Canvas Token 或 .ics / 手机待办导入)"]
    TopBar --> D4["AndroidInstallSheet (APK直链 / 桌面PWA / 微信转发文案)"]
  end

  subgraph Backend["5. 持久化与安卓原生桥接"]
    Shell <-->|"GET/POST"| API["/api/sleep-app/* (10条路由 + validation禁词校验)"]
    API <--> Store["store.ts (Upstash Redis / 本地 JSON + 旧档自动清洗)"]
    API --> Psych["psychology-loop.ts (05:00切日 / 阶梯窗 / 双组>=2统计)"]
    Shell <-->|"haptics.ts / __wananHandleBack"| Bridge["window.WananNative (WananNativeBridge)"]
    Bridge --> APK["MainActivity.java (零权限微震 / 日夜状态栏 / 1.8s双击退出 / 离线呼吸页)"]
  end
```

---

## 4. 小组成员分工入口表

| 分工方向 | 负责事项 | 主要改哪些文件 | 先看哪几份文档 | 改完后怎么自检 |
|---|---|---|---|---|
| **产品文案与心理护栏** | 4 时段提醒语气、预设小动作、小确幸胶囊文案、禁词表、去红化检查 | `web/src/lib/sleep-app/copy-engine.ts`<br>`web/src/lib/sleep-app/seed.ts`<br>`web/src/lib/sleep-app/psychology-loop.ts`<br>`web/src/lib/sleep-app/validation.ts` | [SLEEP_PSYCHOLOGY_LOOP_ATLAS.md](./SLEEP_PSYCHOLOGY_LOOP_ATLAS.md)<br>[ANTI_WILLPOWER_CRITIQUE.md](./ANTI_WILLPOWER_CRITIQUE.md)<br>[22-micro-psychology-and-model-roadmap.md](./22-micro-psychology-and-model-roadmap.md) | 确认无 `U+00B7` 中点、保留“我们又积累了一次经验”、跑 `verify-sleep-app.mjs` |
| **前端交互与视觉手感** | 三主屏布局、横滑切页、抽屉下拉手感、双环 `4-4-7` 呼吸动效、日夜配色与 `390px` 窄屏适配 | `web/src/components/sleep-app/*.tsx`<br>`web/src/app/sleep/tactile.css`<br>`web/src/lib/sleep-app/haptics.ts` | [21 编年史 第 4/6 章](./21-wanan-xiaoji-iteration-chronicle.md)<br>[07-ui-design-system.md](./07-ui-design-system.md) | `pnpm lint && pnpm build` + 手机 `390x844` 零横向溢出 + `verify-sleep-app.mjs` |
| **后端接口 / Canvas 与穿戴** | 状态读写、Upstash Redis、`05:00` 切日逻辑、Canvas/小米/苹果/华为导入、`.ics` 闹钟 | `web/src/app/api/sleep-app/**/route.ts`<br>`web/src/lib/sleep-app/store.ts`<br>`web/src/lib/sleep-app/connectors.ts`<br>`web/src/lib/sleep-app/types.ts` | [03-tech-feasibility-canvas-wearables.md](./03-tech-feasibility-canvas-wearables.md)<br>[21 编年史 第 1/2/4 章](./21-wanan-xiaoji-iteration-chronicle.md) | `node scripts/verify-sleep-app.mjs`（13/13）+ `node scripts/verify-api.mjs`（30/30，确保零误伤旧版） |
| **安卓客户端与分发** | APK WebView 壳、原生微震/状态栏/返回键、离线页、GitHub Actions 固定签名、品牌手机安装指引 | `android-app/app/src/main/java/com/sjtu/wananxiaoji/MainActivity.java`<br>`android-app/app/build.gradle`<br>`.github/workflows/build-android-apk.yml`<br>`web/src/lib/sleep-app/android-release.ts` | [ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md) | 确认 `AndroidManifest.xml` 仅留 2 项权限、版本号四处一致、推送后核验 Actions 与 `SHA-256` |
| **校园试用与用户访谈** | 招募 8-12 名同学、协助安装 APK/PWA、跟踪 7 天指标 `M1-M5`、完成 `Q1-Q5` 访谈与速记卡 | 记录归档至 `docs/` 或团队共享访谈表（勿把同学隐私 Token 或作业标题提交公开仓库） | [LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md)<br>[ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md) | 对照 `Go / Fix / Pivot` 闸门输出一页结论 |

---

## 5. 接下来 7 天校园同学试用与访谈推进步骤

严格衔接 [ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md)（发包安装）与 [LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md)（指标与访谈提纲）：

1. **Day 0（准备与招募，目标 8-12 名同学）**
   - 尽量覆盖 4 类作息画像：常赶 DDL 型、睡前刷手机型、规律偏晚型、有/无手环混搭。
   - 使用 [ANDROID_TRIAL_GUIDE.md 第 6 节](./ANDROID_TRIAL_GUIDE.md#6-转发给微信群的邀请话术模板) 的微信群文案发送，安卓同学给 `https://sjtu-sleep-app.vercel.app/sleep?install=android`，iOS 同学给 `https://sjtu-sleep-app.vercel.app/sleep`（Safari 添加到主屏幕）。
   - **零剧透原则**：提前只说“这是轻陪伴早睡小工具，哪怕晚睡也不会扣分”，不要剧透“胶囊 / 4-4-7 / 6 晚证据”设计意图，让同学自然体验。记录每人的入组前 5 晚大致入睡中位数 `B0` 和早睡受苦感自评（1-5 分）。
2. **Day 1（盯紧第 1 晚零剥夺入口）**
   - 协助安卓同学按小米/华为/OPPO/vivo 步骤放行自签名安装（如微信传 APK 变成 `.apk.1`，提醒改名或改用直链/QQ）。
   - 提醒同学在设置页点一次“清空示例，从今晚开始”（或确认是否想先看 8 天示例），观察 **M1（第 1 晚零剥夺接纳率，目标 `>= 80%`）**：打开睡前抽屉后是否愿意完成任一出口（呼吸去睡 / 先纯玩 20m / 存胶囊 / 记下经验）。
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

> **协作提醒**：如需把多轮内测 APK 升级为“直接覆盖安装、不用先卸载旧版”，请维护同学按 [ANDROID_TRIAL_GUIDE.md 第 5 节](./ANDROID_TRIAL_GUIDE.md#5-给维护同学云端自动编译与固定签名配置) 配置一次 GitHub Secrets 固定签名密钥即可。
