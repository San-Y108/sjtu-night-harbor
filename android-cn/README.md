# `android-cn/` 统一说明（已并入主线 `#34 v3.4.0` / Android `v1.7.0`）

本目录原为协作同学 **`yule-shi`** 贡献的 **`1.6.3-cn`**（提交 `db5076227b`）国内校园版安卓源码，率先在交大场景下探索并跑通了以下核心能力：

- **交大校园只读同步**：Study@SJTU 早八课表与考试安排、交大体育场馆预约、超星学习通任务
- **本机提醒与桌面小部件**：本机日程通知提醒、4x2 桌面日程小部件
- **防误导待办整理**：`ImportReview` 导入人工核对门禁、互斥分区待办视图

---

## 一、 现已全面融合、加固并统一至主线

在 **Wave 9（`#34 v3.4.0` / Android `v1.7.0`, `versionCode 110`）** 中，上述来自 `yule-shi` `1.6.3-cn` 的全部实用能力已完成代码融合、安全加固、睡眠心理学防打扰改造与界面统一，**正式合入仓库主线 `web/` + `android-app/`**，与主线 Wave 5-8 能力（断网/飞行模式离线 SPA、日夜暖色触感界面、坚果云 WebDAV 冲突安全同步、小米运动健康 `05:00` 睡眠周期同步、Stage 1 Contextual Bandit、零隐私 Stage 2 科研导出）合二为一：

1. **统一双包 CI 自动编译（“两个都有”）**：`.github/workflows/build-android-apk.yml` 现已自动同时编译、测试（含 JVM 单元测试 `Wave9UnitTest.java`）、签名并发布两份安装包至 `releases/tag/android-latest`，**无需再在 `android-cn/` 维护分叉副本**：

| 安装包版本 | 文件名 | 包名 (`applicationId`) | 桌面名称 | 适用人群与直链 |
|---|---|---|---|---|
| **标准版（新同学首选）** | `wanan-xiaoji.apk` | `com.sjtu.wananxiaoji` | `晚安小记` | 新试用同学及 `v1.0.0 - v1.5.0` 主线用户<br>Release 直链：https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk <br>网页代理：https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk |
| **国内版（`1.6.x-cn` 无缝升级）** | `wanan-xiaoji-cn.apk` | `com.sjtu.wananxiaoji.cn` | `晚安小记 国内版` | 已装过 `yule-shi` `1.6.x-cn` 的同学（沿用同包名无缝承接，功能与标准版完全一致）<br>Release 直链：https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji-cn.apk <br>网页代理：https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk?edition=cn |

2. **睡眠心理学防打扰提醒护栏**：
   - `05:00` 睡眠周期内已完成收尾时自动跳过睡前提醒；
   - 连续忽略 `consecutiveIgnoredDays >= 2` 自动进入静默退避不连环催促；
   - 已通过 `park_ddl` 暂存给明早的 DDL 不在夜间重复弹窗；
   - **`Night Quiet Guard`（夜间免打扰前移）**：原定落在 `22:30 - 07:29` 区间的 DDL 闹钟（如 `23:59` 截止提醒）自动前移至 **`20:00`**，避免睡前皮质醇骤升导致越看越清醒。
3. **真实早八与考试信号接入 Bandit，同时保持 100% 零隐私导出**：
   - 未核对的校园抓取条目严格停留在 `ImportReview` 核对门禁之后，不污染待办列表也不进入模型特征；
   - 经本人核对后，仅将纯结构化信号（明日真实 `08:00` 早八布尔位 `hasEarlyClassTomorrow` 与未来 7 天核对考试计数 `verifiedExamDue7dCnt`）输入 Stage 1 Bandit；
   - 全部课程名、作业标题、考场地点、体育场馆位置与学习通任务名称严格留在手机本机，**绝不进入** Day-7 `research-export` 匿名科研 JSON。
4. **统一暖色 / 暗夜触感界面**：
   - 校园同步、本机提醒与 4x2 桌面小部件开关全部收拢至统一的日夜暖色触感 `SettingsSheet` 中，替代原有割裂的原生 `AlertDialog` 弹窗；
   - `CampusLoginActivity` 同步适配日夜暖色主题。
5. **安全纵深加固与 5 项最小权限**：
   - 仅保留 5 项最小权限：`INTERNET`、`ACCESS_NETWORK_STATE`、`POST_NOTIFICATIONS`、`SCHEDULE_EXACT_ALARM`、`RECEIVE_BOOT_COMPLETED`（**无 `VIBRATE` 权限**，且 **零启动权限弹窗**，仅在用户主动开启通知/精确闹钟时按需授权）；
   - `CampusHttp` 强制域名白名单 + DNS 公网 IP SSRF 防护；登录页 WebView 零 `JavascriptInterface` 注入；全局启用 `allowBackup=false` 与 `usesCleartextTraffic=false`。

---

## 二、 后续开发与维护指引

- **请勿再向 `android-cn/` 提交新功能代码**：所有前端、离线引擎、校园解析、本机提醒、小部件与双包构建改动请统一在主线 `web/`、`android-app/` 与 `.github/workflows/build-android-apk.yml` 中进行。
- **安装、双包选择、校园只读登录核对与各品牌夜间提醒放行步骤**：见 [../docs/ANDROID_TRIAL_GUIDE.md](../docs/ANDROID_TRIAL_GUIDE.md)。
- **完整演进记录（含 Wave 9 第 9 章）与仓库总览**：见 [../docs/21-wanan-xiaoji-iteration-chronicle.md](../docs/21-wanan-xiaoji-iteration-chronicle.md) 与 [../README.md](../README.md)。
