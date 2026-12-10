# 晚安小记 / 夜泊 Night Harbor

**上海交通大学大学生早睡陪伴项目（公开仓库：https://github.com/San-Y108/sjtu-night-harbor ）**

> **给小组成员的一句话**：本仓库完整记录了从 `v0.1.0` 到 `v3.4.0` 共 **34 个版本** 的连续迭代。现在直接发给同学体验的是第二阶段主线 **「晚安小记」**（`/sleep`，**`#34 v3.4.0` / 安卓统一双包版 `v1.7.0`**，已完整融合协作同学 `yule-shi` `1.6.3-cn` 校园生态能力与主线离线心理闭环），第一阶段完整图表版 **「夜泊 Night Harbor」**（`/` 根目录，`v0.1.0 - v2.5.0`）也原样保留在仓库和独立网址中，方便对照汇报和复盘。

---

## 一、 一分钟看懂当前进度、双包下载与在线体验入口

项目包含两个连续演进阶段，在同一套代码库内按目录隔离、互不干扰：

- **当前主线 - 第二阶段「晚安小记」**：路由 `/sleep`，最新版本 **`#34 v3.4.0`**（Wave 9 `w9-unified-campus-dual-apk`，安卓签名 APK **`v1.7.0`** / `versionCode 110`，Android 8.0 / API 26+，校园生态统一双包版）。完整合并协作同学 `yule-shi` 在 `1.6.3-cn`（`db5076227b`）贡献的只读交大校园接入（Study@SJTU 早八课表与考试、交大体育场馆预约、超星学习通任务）、本机通知提醒、`ImportReview` 导入核对门禁、互斥分区待办与 4x2 桌面日程小部件，并与主线 Wave 5-8（飞行模式可用的内置离线 SPA、日夜暖色触感交互、凌晨 `05:00` 切日、坚果云 WebDAV、小米睡眠同步、Stage 1 Contextual Bandit 与零隐私 Stage 2 科研导出）统一为单一代码库，并由 CI 自动构建标准版与国内版双 APK。
- **保留基线 - 第一阶段「夜泊 Night Harbor」**：路由 `/` 根目录，版本 `v0.1.0 - v2.5.0`（25 个历史版本 + 7 个独立部署对比站）。保留 24 小时精力与褪黑素曲线、咖啡因半衰期、14 天 DDL 热力图、午睡计时器、确定性睡眠教练与 `?pilot=1` 科研量表。

### 1.1 安卓双包下载（`v1.7.0` / `versionCode 110`，两个都有）与在线体验入口

所有线上地址均已关闭登录保护，手机和电脑点开就能用；GitHub Releases `android-latest` 页面同时提供标准版与国内版两份签名安装包（同一套主线代码，功能完全一致）：

| 入口用途 / 安装包版本 | 包名 / 标识 | 免登录直达链接 | 适用人群与说明 |
|---|---|---|---|
| **安卓标准版 APK（新同学首选）** | `wanan-xiaoji.apk`<br>`com.sjtu.wananxiaoji`（`晚安小记`） | Release 直链：https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk <br>网页代理：https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk | Android 8.0+，离线优先免翻墙，适合所有新试用同学及 `v1.0.0 - v1.5.0` 主线用户（`?meta=1` 返回版本元数据） |
| **安卓国内版 APK（`1.6.x-cn` 无缝升级）** | `wanan-xiaoji-cn.apk`<br>`com.sjtu.wananxiaoji.cn`（`晚安小记 国内版`） | Release 直链：https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji-cn.apk <br>网页代理：https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk?edition=cn | Android 8.0+，为已安装 `yule-shi` `1.6.x-cn` 的同学保留原包名无缝承接，功能与标准版完全一致 |
| **GitHub Releases 汇总页（含 `SHA-256`）** | `android-latest` | https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest | 同时列出 `wanan-xiaoji.apk` 与 `wanan-xiaoji-cn.apk` 的实时体积、签名方式与 `SHA-256` 校验值 |
| **主力在线体验（iOS / 电脑 / 网页备选）** | `/sleep` 主线 | https://sjtu-sleep-app.vercel.app/sleep | 手机/电脑免登录直开（访问根域名 https://sjtu-sleep-app.vercel.app 也会自动直达 `/sleep`；国内网络有波动时安卓优先装离线 APK） |
| **安卓同学一站式安装引导页** | `?install=android` | https://sjtu-sleep-app.vercel.app/sleep?install=android | 含双包下载入口、3 秒放到桌面引导、微信群转发文案 |
| **早期阶段对比入口（夜泊 `v2.5.0`）** | `/` 基线 | https://sjtu-harbor-v25.vercel.app | 第一阶段完整图表版（可附 `?density=studio` / `?density=zen` / `?pilot=1`） |

### 1.2 当前版本进度卡片（`#34 v3.4.0` / Wave 9 `w9-unified-campus-dual-apk` / Android `v1.7.0`）

| 维度 | 最新状态（`2026-12-11`） |
|---|---|
| **核心版本** | **`#34 v3.4.0`**（Wave 9 `w9-unified-campus-dual-apk`，Android **`v1.7.0`** / `versionCode 110` / `minSdk 26`，同步构建 `com.sjtu.wananxiaoji` 标准版与 `com.sjtu.wananxiaoji.cn` 国内版双 APK） |
| **协作融合致谢** | 完整吸收并统一协作同学 **`yule-shi`** 贡献的 **`1.6.3-cn`**（`db5076227b`）校园能力（Study@SJTU 早八与考试、交大体育场馆预约、超星学习通、本机通知、`ImportReview` 导入核对、互斥分区待办与 4x2 桌面小部件）；原目录保留统一迁移说明 [android-cn/README.md](android-cn/README.md)。 |
| **Wave 9 六大核心升级** | 1. **双包 CI 自动构建（“两个都有”）**：`.github/workflows/build-android-apk.yml` 同时编签并发布 `wanan-xiaoji.apk` 与 `wanan-xiaoji-cn.apk`（`?edition=cn` 代理直通，支持可选 `CN_ANDROID_KEYSTORE_BASE64`）。<br>2. **睡眠心理学防打扰本机提醒**：内置 `05:00` 周期已完成跳过、`consecutiveIgnoredDays >= 2` 静默退避跳过、`park_ddl` 认知卸载跳过，以及 **`Night Quiet Guard`**（将 `22:30 - 07:29` 区间如 `23:59` 的 DDL 闹钟自动前移至 `20:00`，避免睡前皮质醇骤升）。<br>3. **真实早八与核对考试信号进 Bandit（零隐私）**：经 `ImportReview` 人工核对后，向 Stage 1 Bandit 注入真实 `08:00` 早八信号 `hasEarlyClassTomorrow` 与未来 7 天核对考试计数 `verifiedExamDue7dCnt`；未核对抓取严格挡在门禁之后，`research-export` 保持 100% 零 PII。<br>4. **统一暖色 / 暗夜触感设置与登录主题**：校园同步、本机提醒与 4x2 桌面小部件全部收纳进统一 `SettingsSheet`（告别割裂原生 `AlertDialog`），`CampusLoginActivity` 同步适配日夜暖色主题。<br>5. **安全加固与 5 项最小权限**：仅申请 `INTERNET`、`ACCESS_NETWORK_STATE`、`POST_NOTIFICATIONS`、`SCHEDULE_EXACT_ALARM`、`RECEIVE_BOOT_COMPLETED`（**无 `VIBRATE`，零启动权限弹窗**）；`CampusHttp` 域名白名单 + DNS 公网 IP SSRF 防护、登录 WebView 零 `JavascriptInterface`、`allowBackup=false`、`usesCleartextTraffic=false`。<br>6. **全栈自动化校验**：CI JVM 单元测试 `Wave9UnitTest.java` + Web `verify-sleep-app.mjs` **`17/17`** + 旧版 `verify-api.mjs` **`30/30`** + Stage 2 `--self-test` **`11/11`**。 |
| **已过审基线与当前状态** | `#33 v3.3.0`（Wave 8.1 复审）已通过独立复审 **`96/100 (strong)`**（`verify-sleep-app.mjs` **`16/16`** + `verify-api.mjs` **`30/30`** + Stage 2 **`11/11`**）；Wave 9（`#34 v3.4.0` / Android `v1.7.0`）三路并行开发与文档同步推进中，待合流终审与 CI 双包编签发布。 |
| **当前推进重点** | 完成 Wave 9 合流复验与 `v1.7.0` 双包发布，按 [docs/23-campus-7day-trial-protocol.md](docs/23-campus-7day-trial-protocol.md) 推进 7 天交大同学轻试用与零隐私数据回收。 |

> 团队进度与架构图见 [docs/TEAM_PROGRESS_OVERVIEW.md](docs/TEAM_PROGRESS_OVERVIEW.md)；Android `v1.7.0` 双包选择、校园只读登录核对、各品牌夜间防打扰提醒放行、坚果云换机与小米睡眠同步见 [docs/ANDROID_TRIAL_GUIDE.md](docs/ANDROID_TRIAL_GUIDE.md)；7 天校园试用文案、零隐私字段白名单与 1 行跑数命令见 [docs/23-campus-7day-trial-protocol.md](docs/23-campus-7day-trial-protocol.md)。

---

## 二、 为什么从复杂图表转向「晚安小记」顺人性陪伴（7 大核心机制大白话速览）

前期调研和同学实测暴露了一个很现实的问题：**大学生深夜 00:15 刷手机不想睡，不是不懂早睡的道理，也不是缺一张褪黑素曲线图。** 相反，一旦 App 在第一晚赶 DDL 后把连续打卡清零、标满刺眼红格子，或者弹出长篇大论的“睡眠评分不及格”，同学就会本能逆反，3 到 7 天内直接卸载。

所以第二阶段「晚安小记」把所有“靠意志力硬扛、靠内疚逼自己睡”的设计全拆掉，改成了 **7 大顺人性核心机制**：

1. **每日 4 时段轻陪伴 + 一行预设睡前小动作（零打字、不弹窗打扰）**
   按 `05:00-08:59`（晨起安抚与体感）、`09:00-11:59`（早间选今晚小动作）、`12:00-21:29`（午后静默 DDL 轻提醒）、`21:30-04:59`（睡前收尾）4 个时段温和衔接。小动作全是一行话免打字点选（对应 4 类常见晚睡原因，内置 12 个一行预设短动作并支持自定义，核心快捷动作精简直白，不强行弹窗打扰）。就算今晚没完成，界面也只固定给一句 **“我们又积累了一次经验”**，绝不扣分说教。
2. **全链路凌晨 `05:00` 睡眠周期切日 + 跨夜「明早小确幸胶囊」**
   大学生熬到 `01:30` 很常见，按自然日 `00:00` 切日会把昨晚和今早搅乱。晚安小记全链路统一采用上海时间 **凌晨 `05:00` 切日**：`00:00-04:59` 的计划、收尾、记经验、留白计时与胶囊全部归属昨晚睡眠周期。睡前把没刷够的视频、热早饭、喜欢的歌或 5 分钟赖床额度存进「明早小确幸胶囊」，熬过零点不翻篇，早上 `05:00` 以后自动转到晨起待拆区——用“明早有好东西拆”的正向诱惑，替代“现在必须结束快乐”的剥夺感。
3. **睡前「先留 20 分钟纯玩留白」+ 15 秒 `4-4-7` 双环慢呼吸降频**
   想玩手机时越禁止越上头。睡前抽屉允许你光明正大先点 **「先留 20 分钟纯玩」**（倒计时写入状态，关掉抽屉重开也会按截止时间继续倒数，不丢失）或 **「10 分钟贪睡缓冲」**，全程不锁屏；准备收尾时跟着 **15 秒完整一轮 `4-4-7` 双环慢呼吸**（吸气 4 秒、停稳 4 秒、慢呼 7 秒，随时可停）把兴奋度降下来，呼吸完一键顺手收尾。
4. **顺势前移阶梯窗口 + 零红格三态日历 + 诚实个人证据账本**
   如果你最近 5 晚中位数是 `00:45` 睡，逼你今晚 `23:00` 上床只会失败。系统按近 5 晚中位数 **每次只温和前移 15-20 分钟**，给出跳一跳够得着的阶梯窗口。全站彻底清零 `#EF4444` 红色警告，日历和开屏门禁统一用 **三态暖色**（早睡达标柔绿 / 顺势前移或已收尾暖琥珀配绿边 / 记下经验柔陶暖沙色）。早上花 1 秒点一下体感（精神 / 还行 / 发沉），**总样本满 6 晚且早收尾与晚睡两组各满 2 晚** 才出本人对照百分比并在晚间轻回显，样本不够就老实显示进度条，绝不用 1 晚对 2 晚的假数据糊弄同学。
5. **交大只读校园生态、人工核对门禁、一键暂存明早与 4x2 桌面小部件（`v3.4.0` 升级）**
   在原有 Canvas（`oc.sjtu.edu.cn` Token / `.ics` 订阅）与多品牌穿戴同步基础上，吸收并加固了 `yule-shi` `1.6.3-cn` 的 **交大只读校园接入**：支持只读抓取 **Study@SJTU 早八课表与考试安排**、**交大体育场馆预约** 与 **超星学习通任务**；所有新抓取条目先过 **`ImportReview` 人工核对门禁** 才进入 **互斥分区待办视图**，并可添加 **4x2 桌面日程小部件** 一眼查看；首页继续支持把最挂心的 DDL 一键点 **「先交给明早清醒的我」**（`park_ddl`），把“怕忘事不敢睡”的压力卸在睡前；没有手环也能靠 1 秒体感完整使用。
6. **全链路触感微交互 + 睡眠心理学防打扰本机提醒 + 离线优先双包安卓 App（`v1.7.0`）**
   Web 端配备轴锁阻尼跟手横滑切页、底部常驻三段胶囊导航（`今晚` / `日历` / `待办`）、小于 `16ms` 乐观响应与下拉关闭抽屉（复用 `TactileSheetFrame`），校园/提醒/小部件控制统一收纳在日夜暖色 `SettingsSheet` 中，`CampusLoginActivity` 同步适配日夜暖色主题。安卓 **`v1.7.0`**（`versionCode 110`，Android 8.0+，同时提供 `wanan-xiaoji.apk` 标准版与 `wanan-xiaoji-cn.apk` 国内版）内置离线 SPA（`appassets.androidplatform.net`）+ 本地 API，**免翻墙、宿舍断网与飞行模式均可直接打开使用**；本机通知内置 **4 条睡眠防打扰护栏**（`05:00` 周期已完成跳过、连续忽略 `>= 2` 天静默退避跳过、`park_ddl` 暂存跳过、**`Night Quiet Guard`** 将 `22:30 - 07:29` 的 DDL 闹钟如 `23:59` 自动前移到 `20:00`）；提供 `CampusHttp` 域名白名单 + DNS 公网 IP SSRF 防护、登录页零 `JavascriptInterface`、`AndroidKeyStore` AES-GCM 硬件加密、坚果云 WebDAV、小米睡眠 `05:00` 周期自动同步与原生 `ACTION_CREATE_DOCUMENT` 文件保存；仅申请 **5 项最小权限**（**无 `VIBRATE`，零启动权限弹窗**），`allowBackup=false`、`usesCleartextTraffic=false`。
7. **Stage 1 零打字微心理路由（接入真实早八/核对考试信号）+ 零隐私 Stage 2 离线评估闭环**
   明确否决“深夜劝睡聊天大模型”（睡前打字反而提神），改用 7 切面微心理路由与分桶在线 **Contextual Thompson Sampling** 选臂（同夜确定性复用不乱跳，晨起体感触发延迟奖励结算）；`v3.4.0` 进一步接入经 `ImportReview` 核对后的真实 `08:00` 早八信号 `hasEarlyClassTomorrow` 与未来 7 天考试计数 `verifiedExamDue7dCnt`（未核对条目绝不污染特征），凌晨 `01:30` 后或连续忽略 `>= 2` 天自动进入 `silent_backoff`。设置页提供一键零隐私试用导出（`GET /api/sleep-app/research-export`，`wanan-stage2-anon-v1`，校园标题与地点严格留在手机本机），配合 [scripts/stage2_offline_eval.py](scripts/stage2_offline_eval.py) 直接产出反事实评估与心理转移证据。

---

## 三、 完整 34 步迭代总览与对应文档索引

### 第二阶段主线：「晚安小记」9 步连续迭代（`#26 v2.6.0` -> `#34 v3.4.0`）

| 迭代序号与版本 | 日期与阶段 | 解决的核心问题与上线功能 | 关键代码路径 | 对应详录文档 |
|---|---|---|---|---|
| **#26 `v2.6.0`** | `2026-12-06` (`c268e0a`) | 告别复杂图表与 AI 腔，搭建 `/sleep` 三页极简移动端底座、4 时段陪伴抽屉、零打字预设小动作、多源 DDL（Canvas `.ics` / 手机待办）与穿戴接入、`.ics` 睡前闹钟、方案 A/B 导航切换。 | `web/src/app/sleep/page.tsx`, `web/src/components/sleep-app/*`, `web/src/lib/sleep-app/*`, `web/src/app/api/sleep-app/*` | [21 晚安小记编年史 第1章](docs/21-wanan-xiaoji-iteration-chronicle.md#第-1-章-26-v260极简无-ai-感移动端底座与多源同步) / [evolution-log](docs/evolution-log.md) |
| **#27 `v2.7.0`** | `2026-12-06` (`7f32a8b`) | 抗心理逆反（Anti-Reactance）留存升级：每日首次开屏日历门禁（Cookie 防重复打扰）、三态零红格日历、10 分钟贪睡缓冲、自适应晚睡卡点归因、Upstash Redis 云端持久化、零样本干净起步、独立上线 `sjtu-sleep-app.vercel.app`。 | `SplashCalendarGate.tsx`, `SleepCalendarView.tsx`, `NotificationFlowDrawer.tsx`, `web/src/lib/sleep-app/store.ts`, `deploy-sleep-app.sh` | [21 晚安小记编年史 第2章](docs/21-wanan-xiaoji-iteration-chronicle.md#第-2-章-27-v270抗心理逆反留存升级与独立上线) / [evolution-log](docs/evolution-log.md) |
| **#28 `v2.8.0`** | `2026-12-07 ~ 12-08` (Waves 1-2) | 深度心理学与 18 款跨行业软件闭环调研：拆解大学生 `00:15` 划掉提醒的 4 大断点、制定防臃肿红线与「第 1 晚到第 30 晚」三阶自愿接受飞轮及 7 天内测访谈执行单。 | 调研与设计规格文档（零侵入代码基线） | [心理学闭环图谱](docs/SLEEP_PSYCHOLOGY_LOOP_ATLAS.md) / [反意志力审计](docs/ANTI_WILLPOWER_CRITIQUE.md) / [长期接受手册](docs/LONG_TERM_ACCEPTANCE_PLAYBOOK.md) / [21 第3章](docs/21-wanan-xiaoji-iteration-chronicle.md#第-3-章-28-v280心理学机制与跨行业软件回环深研) |
| **#29 `v2.9.0`** | `2026-12-08` (Wave 3 `psych-loop-v4`, 终审 `96/100`) | 四大顺人性闭环落地并清零 6 项盲审缺陷：上海 `05:00` 睡眠切日 + 跨夜明早小确幸胶囊、持久化 20 分钟纯玩留白 + 完整 15 秒 `4-4-7` 慢呼吸、顺势前移阶梯窗口（每次 15-20m）、晨起 1 秒体感 + `>=6` 晚且双组 `>=2` 晚诚实证据账本、旧档后悔词自动清洗、开屏日历彻底去红。验收 `10/10`。 | `web/src/lib/sleep-app/psychology-loop.ts`, `store.ts`, `validation.ts`, `seed.ts`, `SplashCalendarGate.tsx`, `TonightHomeView.tsx`, `NotificationFlowDrawer.tsx` | [21 晚安小记编年史 第4章](docs/21-wanan-xiaoji-iteration-chronicle.md#第-4-章-29-v290四大顺人性闭环与-6-项盲审缺陷清零) / [evolution-log](docs/evolution-log.md) |
| **#30 `v3.0.0`** | `2026-12-08` (Wave 4 `android-trial-v5`, APK `v1.3.0`, 终审 `96/100`) | 安卓双通道试用交付：零依赖 25 KB 签名 WebView 壳（15 个纯文本文件，仅 2 项权限）、暖色离线 `4-4-7` 呼吸页、GitHub Actions 云端自动编签发布 `android-latest`、`/api/sleep-app/android-apk` 直链、`AndroidInstallSheet` 一站式分享页、动态 PNG 图标路由与 `/sleep-sw.js`。验收 `12/12`。 | `android-app/*`, `.github/workflows/build-android-apk.yml`, `web/src/app/api/sleep-app/android-apk/route.ts`, `AndroidInstallSheet.tsx`, `web/public/sleep-sw.js`, `icon-*.png/route.tsx` | [安卓试用与分发指南](docs/ANDROID_TRIAL_GUIDE.md) / [21 晚安小记编年史 第5章](docs/21-wanan-xiaoji-iteration-chronicle.md#第-5-章-30-v300安卓双通道试用交付与云端自动编签) / [evolution-log](docs/evolution-log.md) |
| **#31 `v3.1.0`** | `2026-12-08` (Wave 5 `tactile-ux-v6` + Wave 6 P2 收口, 终审 `95/100`) | 全链路触感微交互 + 原生桥接升级：轴锁跟手横滑切页、常驻三段胶囊底栏、`<16ms` 乐观响应与失败回滚、`TactileSheetFrame` 下拉关闭与置顶拖拽条、`z-[60]` 顶层轻提示、100ms 平滑双环呼吸与一键收尾；安卓 `WananNativeBridge` 零权限系统微震、日夜状态栏同步、边缘返回手势与 `1.8s` 双击退出。验收 `13/13` + `390x844` 零溢出。 | `web/src/lib/sleep-app/haptics.ts`, `web/src/app/sleep/tactile.css`, `TactileSheetFrame.tsx`, `SleepAppShell.tsx`, `NotificationFlowDrawer.tsx`, `android-app/.../MainActivity.java` | [21 晚安小记编年史 第6章](docs/21-wanan-xiaoji-iteration-chronicle.md#第-6-章-31-v310全链路触感微交互与安卓原生桥接升级) / [安卓指南 第7节](docs/ANDROID_TRIAL_GUIDE.md#7-安卓客户端迭代记录v100---v170) / [evolution-log](docs/evolution-log.md) |
| **#32 `v3.2.0`** | `2026-12-08` (Wave 7 `micro-psych-bandit-v7`, 复审 `96/100 strong`) | `05:00` 睡眠切日全链路统一、挂心 DDL 一键「先交给明早清醒的我」（`park_ddl`）、Stage 1 零打字微心理路由与在线 Contextual Thompson Sampling（含 `01:30`/连续忽略 `>=2` 天静默退避与延迟奖励结算）、设置页一键零隐私试用导出（`GET /api/sleep-app/research-export`, `wanan-stage2-anon-v1`）与 Stage 2 离线反事实评估管线。Web 回归 `45/45`（`15/15` + `30/30`）+ `--self-test` `11/11` PASS。 | `psychology-loop.ts`, `store.ts`, `types.ts`, `api/sleep-app/plan`, `api/sleep-app/research-export`, `TonightHomeView.tsx`, `SettingsSheet.tsx`, [scripts/stage2_offline_eval.py](scripts/stage2_offline_eval.py) | [21 第7章](docs/21-wanan-xiaoji-iteration-chronicle.md#第-7-章-32-v3207-切面微心理承接stage-1-在线-contextual-bandit-与-stage-2-反事实评估管线) / [22 微心理蓝图](docs/22-micro-psychology-and-model-roadmap.md) / [23 7天试用方案](docs/23-campus-7day-trial-protocol.md) / [evolution-log](docs/evolution-log.md) |
| **#33 `v3.3.0`** | `2026-12-08` (Wave 8 `offline-cn-apk-v8`, Android `v1.5.0`, Wave 8.1 复审 `96/100 strong`) | **国内离线优先统一版**：吸收 `1.4.0-cn` 离线 SPA（`appassets.androidplatform.net`）+ 本地 API 引擎、SSRF 防护 `NativeHttp`、硬件 `AndroidKeyStore` AES-GCM `SecureStore`、坚果云 WebDAV 冲突安全同步、小米运动健康云端睡眠 15 分钟自动同步、原生 `ACTION_CREATE_DOCUMENT` 保存；修复 3 处实测缺陷并清零无 `Buffer` 环境中文 `ntfy` 编码问题。Web `16/16` + 旧版 `30/30` + Stage 2 `11/11` PASS。 | `android-app/`, `.github/workflows/build-android-apk.yml`, `web/src/sleep-apk/`, `web/scripts/build-android-bundle.mjs` | [21 第8章](docs/21-wanan-xiaoji-iteration-chronicle.md#第-8-章-33-v330android-v150国内离线优先统一版与-ci-自动打包) / [安卓指南](docs/ANDROID_TRIAL_GUIDE.md) / [evolution-log](docs/evolution-log.md) |
| **#34 `v3.4.0`** | `2026-12-11` (Wave 9 `w9-unified-campus-dual-apk`, Android `v1.7.0`, `versionCode 110`) | **校园生态统一、防打扰提醒与双包发布**：融合协作同学 `yule-shi` `1.6.3-cn`（`db5076227b`）只读交大校园接入（Study@SJTU 早八/考试、体育场馆预约、超星学习通）、本机通知、`ImportReview` 核对门禁、互斥待办与 4x2 桌面小部件；新增 **4 重睡眠心理学防打扰提醒护栏**（含 `Night Quiet Guard` 将 `22:30-07:29` DDL 闹钟前移至 `20:00`）、真实早八/核对考试信号进 Stage 1 Bandit（零 PII 导出不变）、统一暖色/暗夜 `SettingsSheet` 与 `CampusLoginActivity`、5 项最小权限（无 `VIBRATE`、零启动弹窗）+ `CampusHttp` SSRF 加固，CI 自动构建 **`wanan-xiaoji.apk` + `wanan-xiaoji-cn.apk` 双包** 并跑 `Wave9UnitTest.java` + Web `17/17` + API `30/30` + Stage 2 `11/11`。 | `android-app/`, `android-cn/README.md`, `.github/workflows/build-android-apk.yml`, `web/src/components/sleep-app/`, `web/src/lib/sleep-app/`, `web/src/app/api/sleep-app/android-apk/route.ts` | [21 第9章](docs/21-wanan-xiaoji-iteration-chronicle.md#第-9-章-34-v340android-v170校园生态统一睡眠心理学防打扰提醒与双包发布) / [android-cn 统一说明](android-cn/README.md) / [安卓指南 v1.7.0](docs/ANDROID_TRIAL_GUIDE.md) / [23 7天试用方案](docs/23-campus-7day-trial-protocol.md) / [evolution-log](docs/evolution-log.md) |

<details>
<summary>点击展开：第一阶段「夜泊 Night Harbor」25 个历史版本演进总表与 7 个对比网址（v0.1.0 -> v2.5.0）</summary>

### 1. 7 个免登录在线实测对比入口（可直接发队友对比）

> 已关闭 Vercel SSO 登录保护，以下 7 个不同阶段的在线独立部署全部可直接打开并排对比：

| 对比路线 | 在线体验网址（`200 OK`） | 界面形态与核心看点 | 对应演进阶段 |
|---|---|---|---|
| **1. 终版三层渐进集大成版（第一阶段主力）** | 完整：https://sjtu-harbor-v25.vercel.app/?density=studio <br> 极简：https://sjtu-harbor-v25.vercel.app/?density=zen <br> 试点：https://sjtu-harbor-v25.vercel.app/?pilot=1 | 白天完整精力曲线 + 14 天热力图 + 午睡倒计时 + 睡眠教练，次要功能收纳进「校园工具箱」抽屉；支持中英与暗夜/暖纸白。（主域名：https://web-inky-eta-97.vercel.app ） | `#25 v2.5.0` |
| **2. 功能全平铺对照版** | https://sjtu-harbor-v10.vercel.app/?density=studio | 将咖啡因半衰期、What-If 推演、7 天实验台与 Canvas Token 直连卡片直接摊在主屏，未收入抽屉，适合对比“信息密度阈值”。 | `#10 v1.0.0` |
| **3. 清爽双语 + 暖白轻量版** | https://sjtu-harbor-v05.vercel.app | 保留 24h 曲线 + 7 天洞察 + 4 张核心行动卡，刚加入中英切换与暖纸白主题，无额外计算器工具。 | `#05 v0.5.0` |
| **4. 曲线基线起步版** | https://sjtu-harbor-v04.vercel.app | 纯中文暗夜 24h 昼夜精力曲线与 3 枚状态卡（睡眠债 / 建议泊岸 / 待停靠 DDL），无双主题切换。 | `#04 v0.4.0` |
| **5. 呼吸光球极端极简版** | https://sjtu-harbor-minimal.vercel.app | 砍掉全部图表与卡片，全屏只保留居中发光呼吸球、3 项时段文字切换与「开始今夜泊岸」主按钮。 | `#03 v0.3.0` (UI v3) |
| **6. 星空圆环睡眠表盘版** | https://sjtu-harbor-v2.vercel.app | 无精力曲线；主体为 24h 睡眠圆弧表盘 + 15 分钟无负罪倒计时环 + 当晚 DDL 卸载卡片。 | `#02 v0.2.0` (UI v2) |
| **7. 初代单栏清单雏形版** | https://sjtu-harbor-v1.vercel.app | 窄屏单栏直接呈现今夜卡点、15m 计时条与 4 Tab 底部导航，用于对照早期基础形态。 | `#01 v0.1.0` (UI v1) |

### 2. 第一阶段 25 个历史版本演进总表（`#01 v0.1.0` -> `#25 v2.5.0`）

> `#01`-`#03` 为建库打 Tag 前的三代完整原型（已记录于调研/验收报告并保留独立 Vercel 线上预览）；`#04`-`#25` 为独立提交与 Git Tag 归档（`v0.4.0`-`v2.5.0`）。

| 序号 | 版本 | Git Tag / 来源 | 里程碑主题 | 关键功能演进与产品决策说明 | 验收证据与在线预览 / 文档索引 |
|---|---|---|---|---|---|
| **01** | `v0.1.0` | 早期原型 UI v1 | **单栏 MVP 闭环** | 确立核心 4 步闭环：卡点归因、15 分钟无负罪倒计时、DDL 明早第一步停靠、10 秒晨间校准、Canvas `.ics` 与 Apple Health Webhook 入口。 | [docs/09](docs/09-phase2-verification-report.md)（8/8 API 套件）；线上：https://sjtu-harbor-v1.vercel.app |
| **02** | `v0.2.0` | 早期原型 UI v2 | **星空圆环视觉重塑** | 升级暮夜星空渐变背景、玻璃拟态卡片、24h 睡眠圆弧表盘与渐进停靠环，明确去 `#EF4444` 红色零羞辱红线；补齐 Vercel Serverless 多访客 Cookie 隔离与 Dela 只读桥接。 | [docs/10](docs/10-dela-integration-verification.md) / [docs/11](docs/11-ui-v2-and-vercel-verification.md)（9/9 API 套件）；线上：https://sjtu-harbor-v2.vercel.app |
| **03** | `v0.3.0` | 早期原型 UI v3 | **极端组件减法避风港** | 执行 [docs/12](docs/12-ui-minimalism-audit.md) 减法审计：组件代码由 15 文件 3,808 行缩减至 9 文件 2,662 行（-30.1%），改为呼吸光球单屏，验证极简极限。 | [docs/12](docs/12-ui-minimalism-audit.md) / [docs/14](docs/14-ui-v3-verification-report.md)（10/10 API 套件）；线上：https://sjtu-harbor-minimal.vercel.app |
| **04** | `v0.4.0` | `v0.4.0` (`3fc6989`) | **UI v4 精力曲线基线** | 根据“需呈现更多个人数据与精力曲线”反馈重构：恢复 24h 昼夜精力与褪黑素曲线、7 天交大示例数据、3 Tab 悬浮导航、Dela 只读联动与 `?uid=` 快捷指令隔离，15 条路由。 | [docs/15](docs/15-ui-v4-verification-report.md)（10/10 API 套件）；线上：https://sjtu-harbor-v04.vercel.app |
| **05** | `v0.5.0` | `v0.5.0` (`2c488f2`) | **中英双语 & 暗夜/暖纸白双主题** | 实现全站 ZH/EN 切换、Night Obsidian 暗夜 (`#090B12`) 与 Claude 暖纸白 (`#FAF9F5`) CSS 变量主题，接入 `nh_locale` / `nh_theme` SSR Cookie 持久化。 | 11/11 API 套件 + 双主题浏览器 QA；线上：https://sjtu-harbor-v05.vercel.app |
| **06** | `v0.6.0` | `v0.6.0` (`53aefda`) | **Borbély 咖啡因衰变 & What-If 推演** | 上线 `/api/caffeine` 5 小时咖啡因半衰期虚线曲线、就寝/咖啡因 What-If 交互模拟、课间空档智能小睡推荐与 90 分钟恢复周期测算，`notranslate` 水合修复。 | [docs/16](docs/16-deep-exploration-roadmap.md)（12/12 API 套件，16 路由） |
| **07** | `v0.7.0` | `v0.7.0` (`b2b9eb3`) | **学业-睡眠日程桥接 & 助眠声景** | 新增按精力峰值自动排期的明日 DDL 时间块（`/api/planner/blocks`）、4 通道 WebAudio 程序化混音台、2-1-6 生理叹息呼吸引导与 32 张双语睡前思维漫游卡。 | [docs/16](docs/16-deep-exploration-roadmap.md) / [docs/17](docs/17-deep-exploration-wave2.md)（13/13 API 套件） |
| **08** | `v0.8.0` | `v0.8.0` (`c68ef0c`) | **习惯实验室、症状雷达 & 3 类交大画像** | 上线 7 天习惯实验台（`/api/experiments`）、7 种生活习惯标签归因、温和症状雷达、周末作息漂移防护、3 套交大角色预设与 15 秒语音卸载。 | [docs/17](docs/17-deep-exploration-wave2.md)（14/14 API 套件，18 路由） |
| **09** | `v0.9.0` | `v0.9.0` (`2df2da8`) | **探索版 / 极简睡前双密度 & 周报故事** | 引入 `Full Studio` <-> `Bedtime Zen`（`nh_density` Cookie，`22:30` 自动进入 `<=3` 控件极简护航）与支持 SVG / 2x PNG 导出的周报故事卡片。 | [docs/17](docs/17-deep-exploration-wave2.md)（15/15 API 套件，`390x844` 零溢出） |
| **10** | `v1.0.0` | `v1.0.0` (`4826564`) | **SJTU Canvas API Token 直连代理** | 上线锁定 `oc.sjtu.edu.cn` 的无状态 Canvas Bearer Token 同步代理（`Link` 自动分页、单课 `401/403` 跳过、`502` 回退 `.ics`），Token 仅存浏览器 `localStorage`，不落盘。 | [docs/03](docs/03-tech-feasibility-canvas-wearables.md) / [docs/18](docs/18-deep-exploration-wave3.md)（16/16 套件）；线上：https://sjtu-harbor-v10.vercel.app |
| **11** | `v1.1.0` | `v1.1.0` (`ce3b443`) | **期末锚点模式、光照锚点 & 宿舍公约** | 新增期末周锚点模式（`4.5h`/`6.0h` 急救窗口 + 预防性小睡）、早间 10m 日照与睡前 90m 调暗提示、宿舍静音模式与微信友好版交大宿舍作息公约卡。 | [docs/18](docs/18-deep-exploration-wave3.md)（17/17 API 套件） |
| **12** | `v1.2.0` | `v1.2.0` (`ecdec2b`) | **确定性睡眠教练 & 全量数据可迁移** | 上线零外部 LLM Key 的数据引用式睡眠教练（`/api/coach/ask`）、结构校验 JSON 全量备份/恢复与 `ios-kit` 快捷指令 #3/#4。 | [docs/18](docs/18-deep-exploration-wave3.md) / [docs/08](docs/08-iphone-shortcuts-and-canvas-guide.md)（18/18 API 套件，7/7 iOS 冒烟） |
| **13** | `v1.3.0` | `v1.3.0` (`c00abab`) | **`?pilot=1` 科研量表电池 & A11y 加固** | 将 `BPS-9 / WSPS-6 / ISI-3` 验证量表严格隔离于 `?pilot=1`（含 CSV 导出一致性校验）；所有弹窗支持 `Escape` 关闭与 `:focus-visible` 键盘焦点高亮。 | [docs/06](docs/06-pilot-validation-kit.md)（19/19 API 套件，4 矩阵 Playwright QA） |
| **14** | `v1.4.0` | `v1.4.0` (`44334f4`) | **45 秒昼夜节律问卷 & 进食/运动窗** | 新增 5 题快速作息时型测验，动态平移 24h Borbély 精力曲线（`-60m..+75m`），并计算最佳运动窗与晚餐截止线胶囊提示。 | [docs/19](docs/19-deep-exploration-wave4.md)（20/20 API 套件，22 路由） |
| **15** | `v1.5.0` | `v1.5.0` (`2d73b57`) | **14 天 DDL 热力图 & 提前蓄水睡眠** | 聚合未来 14 天 Canvas/Dela DDL 与早八课表负荷生成 `2x7` 睡眠风险雷达，命中高压簇前自动触发 `+30m/+45m` Sleep Banking 建议；修复移动端 Bento 横向溢出。 | [docs/19](docs/19-deep-exploration-wave4.md)（21/21 API 套件） |
| **16** | `v1.6.0` | `v1.6.0` (`a023e63`) | **可定制睡前 3 步流 & `Today` 一键同步** | 支持自选顺序的 3 步顺序执行极简夜泊流、个性化 `winddown.ics` 清单生成，并在今日主页增加一键 Sync Canvas 刷新条。 | [docs/19](docs/19-deep-exploration-wave4.md)（22/22 API 套件） |
| **17** | `v1.7.0` | `v1.7.0` (`798b178`) | **7d vs 14d 基线进步对比透镜** | 新增早期基线与近期状态对比卡片（支持 `7D / 14D` 切换），用非羞辱文案呈现入睡提前分钟数、护住睡眠时长与节律稳定度变化。 | [docs/19](docs/19-deep-exploration-wave4.md)（23/23 API 套件） |
| **18** | `v1.8.0` | `v1.8.0` (`0e4ba73`) | **实时 `20m/26m/90m` 小睡与咖啡午睡计时** | 新增带 15:30 防护的 Coffee Nap / NASA Nap / 90m 周期 SVG 倒计时环，完成后自动打标 `"afternoon_nap"` 并实时抬升下午精力曲线恢复值。 | [docs/19b](docs/19b-deep-exploration-wave5.md)（24/24 API 套件，23 路由） |
| **19** | `v1.9.0` | `v1.9.0` (`96e64a7`) | **隐私安全结案海报、PWA v2 & 环境诊断** | 上线不含作业隐私标题的 `"Tonight Docked"` SVG/PNG 打卡海报、不缓存认证 Cookie 的 `sw.js` v2、只读 `/api/health` 探针与 [ios-kit/doctor.sh](ios-kit/doctor.sh)。 | [docs/19b](docs/19b-deep-exploration-wave5.md)（25/25 API 套件，24 路由） |
| **20** | `v2.0.0` | `v2.0.0` (`9b08c3e`) | **收拢减法：三层渐进信息架构终成型** | 引入 Tier-2 [ToolkitSheet.tsx](web/src/components/ToolkitSheet.tsx) 校园工具箱抽屉收敛 What-If、实验台、睡眠银行、宿舍公约等次级工具，释放 `Today` 首屏呼吸感；修复移动端多处视觉拥挤与 `?uid=` 脚本回归。 | [docs/19b](docs/19b-deep-exploration-wave5.md)（25/25 API 套件 + 4 矩阵 Playwright QA） |
| **21** | `v2.1.0` | `v2.1.0` (`b3d8015`) | **30 秒导览 & Obsidian/Notion 周报导出** | 新增用户主动触发的 30 秒新生引导卡片及支持一键复制/下载的脱敏 Markdown 周报导出（`/api/export/weekly-markdown`）。 | 26/26 API 套件（25 路由） |
| **22** | `v2.2.0` | `v2.2.0` (`4d5a55d`) | **零记录空态加固、打印 PDF 样式 & WCAG 审计** | 加固新用户/清空示例后的零日志空态（虚线参考基线、6 类零数据教练问答保护）；新增 `@media print` 与全量双主题对比度审计（主字对比度 `>= 15.96:1`）。 | 27/27 API 套件 |
| **23** | `v2.3.0` | `v2.3.0` (`937d12f`) | **桌面键盘快捷键、打印周报 & 全生命周期 E2E** | 增加桌面快捷键（`1/2/3/Z/T/Esc`）、1 键 `Print / PDF` 周报输出，并用 Suite 28 串测完整学生一天闭环与无损 `replace` 导入往返。 | 28/28 API 套件 + 桌面 `1280x800` QA |
| **24** | `v2.4.0` | `v2.4.0` (`023cbb5`) | **Canvas Token 非破坏性 `dryRun` 测活 & 总编年史** | 支持 `POST /api/canvas/sync` `{ dryRun: true }` 仅测活 `oc.sjtu.edu.cn` 连通性而不覆盖现有数据，完成 [docs/20](docs/20-product-evolution-chronicle.md) 编年史汇总。 | [docs/20](docs/20-product-evolution-chronicle.md)（29/29 API 套件） |
| **25** | `v2.5.0` | `v2.5.0` (`ad69dad`) | **一键同学分享矩阵 & 30/30 全栈终验封版** | 新增 `ShareAppSheet.tsx`（含 Demo / Zen / Pilot 快捷链接与微信邀测话术复制）、`/api/health` 升级 `2.5.0` (`suitesCount: 30`) 与 PWA Manifest SSR 终验。 | 30/30 API + 7/7 iOS + 4 矩阵 Playwright 全绿；线上：https://sjtu-harbor-v25.vercel.app |

### 3. 第一阶段 23 份早期文档导航

- **前期调研与产品定义**：[01 学术文献机制综述](docs/01-academic-research.md) | [02 社媒与竞品拆解](docs/02-social-competitor-research.md) | [03 Canvas 与穿戴可行性](docs/03-tech-feasibility-canvas-wearables.md) | [04 需求澄清与路线图](docs/04-requirements-clarification-and-roadmap.md) | [05 锁定版 PRD](docs/05-prd-v1-locked.md) | [06 校园试点验证套件](docs/06-pilot-validation-kit.md) | [07 UI 设计系统](docs/07-ui-design-system.md) | [08 Mac+iPhone 上手指南](docs/08-iphone-shortcuts-and-canvas-guide.md)
- **阶段验收与减法审计**：[00 Phase-1 验收](docs/00-verification-report.md) | [09 Phase-2 验收](docs/09-phase2-verification-report.md) | [10 Dela 只读联动验收](docs/10-dela-integration-verification.md) | [11 UI v2 与 Vercel 验收](docs/11-ui-v2-and-vercel-verification.md) | [12 UI 极简减法审计](docs/12-ui-minimalism-audit.md) | [13 产品留存与可用性审计](docs/13-product-optimization-audit.md) | [14 UI v3 验收](docs/14-ui-v3-verification-report.md) | [15 UI v4 验收](docs/15-ui-v4-verification-report.md)
- **连续探索演进归档**：[16 第一波路线图](docs/16-deep-exploration-roadmap.md) | [17 第二波探索](docs/17-deep-exploration-wave2.md) | [18 第三波探索](docs/18-deep-exploration-wave3.md) | [19 第四波探索](docs/19-deep-exploration-wave4.md) | [19b 第五波封装](docs/19b-deep-exploration-wave5.md) | [20 第一阶段总编年史](docs/20-product-evolution-chronicle.md) | [Evolution Log 工程日志](docs/evolution-log.md)

</details>

---

## 四、 小组成员分工导航：代码目录地图与关键资产

| 路径 | 一句话职责说明 |
|---|---|
| `web/src/app/sleep/` | 「晚安小记」页面入口（`page.tsx`）、独立触感样式表（`tactile.css`）、PWA Manifest 与 3 个动态 PNG 图标路由（`icon-192` / `icon-512` / `icon-maskable-512`）。 |
| `web/src/components/sleep-app/` | 全部前端视图与抽屉组件：主壳 `SleepAppShell`、开屏门禁 `SplashCalendarGate`、三主屏（`TonightHomeView` 含 `psychRouting` 与「先交给明早清醒的我」/ `SleepCalendarView` / `DdlTodoView` 含 `ImportReview` 核对门禁与互斥分区待办）、复用下拉抽屉外壳 `TactileSheetFrame` 与 4 个业务抽屉（`NotificationFlowDrawer` / `SettingsSheet` 统一收纳校园只读同步、本机提醒、小部件与一键匿名导出 / `ImportDdlModal` / `AndroidInstallSheet` 支持双包切换）。 |
| `web/src/lib/sleep-app/` | 核心业务与数据引擎：`psychology-loop.ts`（`05:00` 切日、胶囊、阶梯窗、诚实体感统计、Stage 1 Contextual Thompson Sampling 接入真实 `hasEarlyClassTomorrow` 与 `verifiedExamDue7dCnt`、`silent_backoff` 静默退避）、`copy-engine.ts`、`store.ts`、`connectors.ts`、`validation.ts`、`haptics.ts`、`android-release.ts`（标准版 + 国内版双包元数据）、`seed.ts`、`types.ts`。 |
| `web/src/app/api/sleep-app/` | **11 条**独立后端 API：`state`、`plan`（含 `park_ddl` 与 `log_micro_signal`）、`winddown`、`ddl`、`ddl/import`、`wearables/ingest`、`settings`、`push/alarm.ics`、`push/test`（含静默退避拦截）、`android-apk`（支持默认标准版、`?edition=cn` 国内版与 `?meta=1` 元数据）、`research-export`（`wanan-stage2-anon-v1` 100% 零隐私匿名导出）。 |
| `web/scripts/verify-sleep-app.mjs` | 「晚安小记」自动化验收套件（**17/17**），覆盖全链路 `05:00` 切日、`park_ddl`、Stage 1 Bandit 同夜复用、静默退避、零 PII 导出、无 `Buffer` 中文 `ntfy` 编码、双包 APK 接口、`ImportReview` 核对门禁、互斥待办、真实早八/考试 Bandit 特征与全路由零中点检查。 |
| [scripts/stage2_offline_eval.py](scripts/stage2_offline_eval.py) | Stage 2 离线反事实评估脚本（纯 Python 3 标准库，自动探测可选 `numpy`/`lightgbm`/`shap`）：内置递归 PII 防火墙、IPS/SNIPS/截断 DR 反事实评估（500 次聚类 Bootstrap 95% CI）、4 状态心理转移矩阵（Markov + EM HMM）与 GroupKFold 零泄漏归因，`--self-test` **11/11 PASS**。 |
| [docs/23-campus-7day-trial-protocol.md](docs/23-campus-7day-trial-protocol.md) | **7 天交大同学试用方案与微信邀请模板**：含双包选择与 3 套微信文案、知情同意与字段白名单（明确校园标题/地点严禁出本机）、Day 1 / 3-4 / 7 观测清单、3 道 60 秒轻访谈问题与 1 行命令跑数 SOP。 |
| `android-app/` | Android **`v1.7.0`**（`versionCode 110`, Android 8.0 / API 26+）统一双包原生工程（standard `com.sjtu.wananxiaoji` + cn `com.sjtu.wananxiaoji.cn`）：内置 `appassets.androidplatform.net` SPA + 本地 API、只读交大校园接入（`CampusHttp` 域名白名单 + DNS 公网 IP SSRF 防护、日夜主题 `CampusLoginActivity` 零 `JavascriptInterface`）、4 重睡眠防打扰本机提醒（含 `Night Quiet Guard`）、4x2 桌面小部件、硬件 `AndroidKeyStore` AES-GCM `SecureStore`、坚果云 WebDAV、小米睡眠 `05:00` 周期自动同步、`ACTION_CREATE_DOCUMENT` 保存、`WananNativeBridge` 零权限微震，仅 5 项最小权限（无 `VIBRATE`、零启动弹窗），含 JVM 单元测试 `Wave9UnitTest.java`。 |
| [android-cn/README.md](android-cn/README.md) | 致谢协作同学 `yule-shi` `1.6.3-cn`（`db5076227b`）并说明全部校园/提醒/小部件能力已统一合并进主线 `web/` + `android-app/` 与双包 CI 的迁移指引。 |
| `.github/workflows/build-android-apk.yml` | GitHub Actions 统一自动化构建：每次推送先编译最新离线 SPA、运行 JVM 单元测试 `Wave9UnitTest.java`，再同时构建、对齐、签名并校验 **`wanan-xiaoji.apk`** 与 **`wanan-xiaoji-cn.apk`** 双包（支持 `ANDROID_KEYSTORE_*` 与可选 `CN_ANDROID_KEYSTORE_BASE64`），同步发布至 `android-latest` Release。 |
| `docs/` | 全量 **31 份** 项目文档（第一阶段 23 份 + 第二阶段 8 份：进度总览、编年史 `#26-#34`、`22` 微心理与小模型蓝图、`23` 7 天校园试用方案、心理学图谱、反意志力审计、长期接受手册、安卓 `v1.7.0` 双包与校园生态试用指南）。 |
| `ios-kit/` & `web/src/components/*.tsx` | 保留的 Mac + iPhone 局域网预览/快捷指令工具包，以及第一阶段「夜泊 `v2.5.0`」完整源码与 `web/scripts/verify-api.mjs`（**30/30**）。 |

---

## 五、 本地 3 步跑起来、自动化验收与云端自动编双包 APK

环境要求：Node.js `20+` 与 `pnpm`（运行 Stage 2 离线评估仅需 Python `3` 标准库，零额外依赖）。

```bash
# 1. 安装依赖并启动本地开发服务
cd web && pnpm install && pnpm dev
# 浏览器打开 http://localhost:3000/sleep 体验「晚安小记」
# 浏览器打开 http://localhost:3000 对比第一阶段「夜泊 v2.5.0」

# 2. 类型、规范检查与生产构建
pnpm lint && pnpm build

# 3. Web 自动化全量回归验收（建议针对本地运行中的服务执行，合计 47/47）
node scripts/verify-sleep-app.mjs   # 第二阶段「晚安小记」17/17 套件
node scripts/verify-api.mjs         # 第一阶段「夜泊」30/30 套件

# 4. Stage 2 离线反事实评估自检（仓库根目录执行，11/11 PASS）
cd .. && python3 scripts/stage2_offline_eval.py --self-test
# 回收真实匿名试用 JSON 后（./trial_exports 仅存本地，严禁提交公开仓库）：
# python3 scripts/stage2_offline_eval.py --input-dir ./trial_exports --export-policy ./stage2_policy.json
```

**云端自动编安卓 `v1.7.0` 双包 APK（无需本地装 Android Studio）**：
- 每次推送到 `main` 分支且改动命中 `android-app/**`、`web/**` 或 `.github/workflows/build-android-apk.yml`，GitHub Actions 会自动编译最新离线 SPA 并打包进 `android-app`，运行 JVM 单元测试 `Wave9UnitTest.java`，随后使用 `JDK 17 + Gradle` 同时编译、签名、校验并发布 `android-latest` 下的 **`wanan-xiaoji.apk`**（`com.sjtu.wananxiaoji`）与 **`wanan-xiaoji-cn.apk`**（`com.sjtu.wananxiaoji.cn`）两份安装包（`v1.7.0`, `versionCode 110`）。
- 也可以在 GitHub 网页点 `Actions -> Build Android APK -> Run workflow` 手动触发。标准版与国内版可选固定签名密钥配置方法见 [docs/ANDROID_TRIAL_GUIDE.md](docs/ANDROID_TRIAL_GUIDE.md#5-给维护同学云端自动编译与双包固定签名配置)。

---

## 六、 小组成员推荐阅读顺序（按角色直达）

- **刚进仓库的所有同学（3 分钟）**：本 `README.md` -> [团队进度与分工总览](docs/TEAM_PROGRESS_OVERVIEW.md) -> [晚安小记逐步编年史（`#26-#34`）](docs/21-wanan-xiaoji-iteration-chronicle.md)
- **产品调研 / 校园访谈同学**：[7 天交大同学试用方案与微信邀请模板](docs/23-campus-7day-trial-protocol.md) -> [早睡心理学与跨行业闭环图谱](docs/SLEEP_PSYCHOLOGY_LOOP_ATLAS.md) -> [反意志力深度审计](docs/ANTI_WILLPOWER_CRITIQUE.md) -> [长期自愿接受操作手册（15 分钟深访版 `Q1-Q5`）](docs/LONG_TERM_ACCEPTANCE_PLAYBOOK.md)
- **算法建模 / 科研答辩同学**：[微心理图谱与个性化小模型演进蓝图](docs/22-micro-psychology-and-model-roadmap.md) -> [Stage 2 离线反事实评估脚本](scripts/stage2_offline_eval.py)（`--self-test` `11/11` PASS）-> [7 天交大同学试用方案与数据回收 SOP](docs/23-campus-7day-trial-protocol.md)
- **前端交互与视觉同学**：[团队进度总览（架构图）](docs/TEAM_PROGRESS_OVERVIEW.md) -> [晚安小记编年史 第 4/6/7/9 章](docs/21-wanan-xiaoji-iteration-chronicle.md) -> `web/src/components/sleep-app/` 与 `web/src/app/sleep/tactile.css`
- **后端数据 / 校园只读接入与穿戴同学**：[Canvas 与穿戴可行性](docs/03-tech-feasibility-canvas-wearables.md) -> `web/src/lib/sleep-app/`（`psychology-loop.ts` / `store.ts` / `connectors.ts` / `validation.ts`）-> `web/src/app/api/sleep-app/research-export/route.ts` -> `web/scripts/verify-sleep-app.mjs`（`17/17`）
- **安卓试用分发 / 群内邀测同学**：[安卓 `v1.7.0` 双包试用与校园提醒指南](docs/ANDROID_TRIAL_GUIDE.md) -> [android-cn 统一迁移说明](android-cn/README.md) -> [7 天交大同学试用方案与微信邀请模板](docs/23-campus-7day-trial-protocol.md) -> 直接转发 Release 链接 https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest （或引导页 https://sjtu-sleep-app.vercel.app/sleep?install=android ）
- **课程汇报 / 追溯早期基线**：[第一阶段演进编年史 (v0.1-v2.5)](docs/20-product-evolution-chronicle.md) -> [全量工程日志](docs/evolution-log.md)
