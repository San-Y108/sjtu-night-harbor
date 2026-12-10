# 晚安小记 7 天校园试用与数据回收手册

> **文档编号**：`docs/23-campus-7day-trial-protocol.md`  
> **适用版本**：晚安小记 `/sleep` **`v3.4.0`**（Wave 9） | Android 校园生态统一双包版 **`v1.7.0`**（`versionCode 110`，Android 8.0 / API 26+）  
> **面向读者**：参与 7 天试用的交大同学、负责招募与跑数的项目组员  
> **配套参考**：[ANDROID_TRIAL_GUIDE.md](./ANDROID_TRIAL_GUIDE.md)（双包选择、校园只读核对与各品牌夜间提醒放行） | [22-micro-psychology-and-model-roadmap.md](./22-micro-psychology-and-model-roadmap.md)（微心理与算法蓝图） | [LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md)（15 分钟深访版 `Q1-Q5` 与完整指标定义）

---

## 0. 一句话说明

这份手册拿来就能直接用：前面 3 段文案直接复制发微信，中间是给同学看的透明隐私白名单和 7 天关键观察点，最后是组员 **1 行命令** 跑出答辩实证报告的完整流程。

**试用硬原则**：整个 7 天内**不要在群里天天催打卡**。我们想测的是同学在赶 DDL、刷手机、真犯困的夜晚，会不会**自愿**留着它，而不是为了应付朋友才点两下。

---

## 1. 微信群 / 私聊邀请文案（3 种风格，直接复制）

> **双包版本说明**：安卓 `v1.7.0`（`versionCode 110`，需 Android 8.0 / API 26 及以上）内置离线 SPA 与本地引擎（免翻墙、宿舍断网/飞行模式可用，仅 5 项最小权限、无 `VIBRATE`、零启动权限弹窗），在 `android-latest` Release 同页提供两份功能完全一致的安装包：
> - **标准版 `wanan-xiaoji.apk`**（`com.sjtu.wananxiaoji`，**新同学首选**）：https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk （网页代理：https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk ）
> - **国内版 `wanan-xiaoji-cn.apk`**（`com.sjtu.wananxiaoji.cn`，**`1.6.x-cn` 老同学无缝升级**）：https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji-cn.apk （网页代理：https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk?edition=cn ）
>
> 若校园网打开 `vercel.app` 较慢，可直接发汇总页 `https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest` 或把对应 `.apk` 发进 QQ/微信群；iOS 与 Android 7.x 老机型打开 `https://sjtu-sleep-app.vercel.app/sleep` 添加到主屏幕即可免装使用。

### 风格 A：熟人 / 宿舍私聊版（轻松顺手）

```text
哈喽，帮我们顺手试 7 天一个自己写的小工具「晚安小记」(v1.7.0) 可以不？
不是那种天天弹红叉催命的早睡打卡，它免翻墙离线直开（宿舍断网/飞行模式都能用）、仅 5 项最小权限且启动零权限弹窗、不锁屏、不打分、随时卸载。
熬夜了也不会扣分或清零，凌晨 5 点才切日，睡前实在不想睡也能先领 20 分钟纯玩，或者把挂心的 DDL 一键挂到明早；还能可选只读同步交大早八/考试/体育场馆/学习通（需你核对才导入，标题和地点绝不出手机），22:30-07:29 的 DDL 提醒还会自动提前到 20:00 防睡前焦虑。
安卓 (Android 8.0+) 直接点这里下安装包（新同学选 wanan-xiaoji.apk；之前装过 1.6.x-cn 的选 wanan-xiaoji-cn.apk，也可找我发群文件）：
https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest
一站式引导页 / 苹果 Safari 免安装版：
https://sjtu-sleep-app.vercel.app/sleep?install=android
不用特意早睡，按你平时作息随便用，第 7 天帮我回 3 个小问题再点一下匿名导出就行（不含昵称、待办标题与校园地点）！
```

### 风格 B：课题组 / 课程大群版（克制简洁，适合 DDL 多的同学）

```text
大家好，我们小组在做交大同学作息支持项目「晚安小记」(v3.4.0 / Android v1.7.0)，现招募 8-20 位同学做 7 天轻试用（不耽误写代码/赶实验，每天操作不到 10 秒）。

特点就四句：离线优先免翻墙（断网/飞行模式可用）、仅 5 项最小权限（无 VIBRATE、零启动弹窗）、不锁屏不打分、随时卸载。
- 赶 DDL 晚睡没有红格和断签清零，支持把最挂心的 1 条待办先暂存到明早；可选只读同步交大 Study@SJTU 早八/考试、体育场馆预约与超星学习通（人工核对门禁后导入，课程名/考场/场馆地点严格留在手机本机，绝不进入匿名导出）；
- 按凌晨 05:00 切日，过零点记录不会乱翻篇；可选本机防打扰提醒（22:30-07:29 如 23:59 的 DDL 闹钟自动前移到 20:00，已完成或暂存或连续忽略 2 天自动跳过）、小米手环睡眠自动同步（回到 App 或网络恢复时每 15 分钟最多静默同步一次，不保存小米账号密码）与坚果云备份（凭据本机硬件加密）；
- 连续几天没空理它会自动静默退避，不连环轰炸通知。

安卓双包 APK 下载（Android 8.0+；新同学选 wanan-xiaoji.apk，1.6.x-cn 老同学选 wanan-xiaoji-cn.apk）：
https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest
引导页与免安装网页版（iOS / Android 7.x / 电脑）：
https://sjtu-sleep-app.vercel.app/sleep?install=android
（安卓提示「未知来源/未上架」属于校园自签名内测正常提醒，放心放行即可。试用结束可一键导出 100% 零隐私匿名 JSON 协助分析，安卓端优先调起系统文件保存器保存，不可用时自动回退到剪贴板复制，纯自愿参与。）
```

### 风格 C：极简两行直给版（朋友圈 / 小群快发）

```text
写了个人性化一点的睡前小工具「晚安小记」(v1.7.0 校园离线双包版)，断网/飞行模式都能用、启动零权限弹窗、不锁屏不打分、晚睡不标红也不说教，23:59 DDL 提醒还会提前到 20:00 不吵睡前觉。
求几位交大同学帮忙随便用 7 天给点真话反馈：https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest （新同学下 wanan-xiaoji.apk，1.6.x-cn 下 wanan-xiaoji-cn.apk；苹果/网页版：https://sjtu-sleep-app.vercel.app/sleep ）
```

---

## 2. 透明知情同意与零隐私说明

把下面这段直接发给同意参与的同学确认（口头/微信回个「好」即可留档）：

> **知情同意简版**：你参加的是上海交通大学课程/科研小组的「晚安小记」7 天校园试用。日常使用**完全免注册、不强制绑学号、不收集聊天内容或手机 App 使用明细**。第 7 天导出的数据包仅在**你本人手动点击导出并发送**后才会交给小组，用于统计早睡工具的真实接受度与改进干预时机。你可以随时停止使用、在设置页一键清空数据或直接卸载，不需要任何理由。  
> **适用边界提醒**：本工具仅面向日常睡前拖延或作息偏晚的同学，不属于医疗或心理诊疗工具。若持续数周出现「早躺下仍严重失眠/早醒」或明显情绪困扰，请优先联系校医院或上海交通大学心理健康教育与咨询中心。

### 2.1 `GET /api/sleep-app/research-export` 导出字段白名单

同学点一键导出时，后端只按严格白名单组装 JSON（契约版本 `wanan-stage2-anon-v1`，带 `Cache-Control: no-store`；加 `?download=1` 自动下载 `wanan-stage2-anon-<userHash>.json`）：

| 顶层模块 | 允许导出的具体字段 | 含义与格式 |
| --- | --- | --- |
| **元信息** | `ok`, `schemaVersion`, `userHash`, `exportedAt`, `privacyGuarantee` | `userHash` 为加盐 `SHA-256` 截断的 `anon_xxxxxxxxxxxx`（12 位十六进制），无法反推个人身份 |
| **概览计数** `summary` | `totalRecordedNights`, `ratedMorningNights`, `decisionLogCount`, `settledBanditCount` | 纯整数计数，统计记录了多少晚、评了多少次晨起体感 |
| **睡眠轨迹** `sleepTrajectories[]` | `cycleDate`, `dayIndex`, `bedtime`, `wakeTime`, `isEarlySleep`, `isGentleShiftWin`, `actionCompleted`, `reasonId`, `experienceBlocker`, `morningEnergy` | 凌晨 `05:00` 切日后的周期日期、相对第几天、`HH:mm` 入睡/起床时刻、布尔标记与固定枚举；**任何自定义晚睡原因会被折叠为 `"custom_reason"`** |
| **策略轨迹** `banditTrajectories[]` | `cycleDate`, `phase`, `contextBucket`, `chosenArm`, `propensity`, `windowShift`, `silenceMode`, `rewardSettled`, `rewardValue` | 当晚微心理时段、卡片路由枚举、真实选择概率 `propensity`（供反事实评估）、静默退避模式与 `0..1` 延迟复合奖励 |
| **零打字特征** `features` | 必填：`openNightMin`, `medianBed7dMin`, `iqrBed7dMin`, `ddlDue12hCnt`, `ddlDue48hCnt`, `usedLeisure20m`, `snoozeCount`, `lateStreakDays`, `consecutiveIgnoredDays`, `hasPersonalProof`<br>可选：`ddlUrgencyScore`, `daysSinceLastOpen`, `isWeekendNight`, `hasEarlyClassTomorrow`（经 `ImportReview` 核对后的明日 `08:00` 早八布尔位）, `verifiedExamDue7dCnt`（经 `ImportReview` 核对后的未来 7 天考试整数计数）, `capsuleSavedTonight` | 全部是时间分钟数、纯整数计数与布尔位，**没有任何文字**；未核对的校园抓取条目绝不进入特征 |
| **个体后验** `banditPosteriors` | 键严格匹配 `桶:卡片臂`；值仅含 `obsSuccess`, `obsFail`, `pulls`, `updatedAt` | 衰减后的 Beta 分布成功/失败计数与拉取次数 |

### 2.2 严格剥离的字段（绝不会出现在导出文件中）

后端导出白名单会丢弃以下全部信息；离线分析脚本 `scripts/stage2_offline_eval.py` 在读盘前也会再过一遍 **PII 防火墙**，一旦扫到敏感键或网址/邮箱/Token 立即拒绝加载（退出码 `2`）：

- **身份与账号**：`displayName`（昵称）、原始 `userId` / `nh_uid` Cookie、邮箱、手机号、学号 / jAccount
- **推送与外部凭证**：`barkUrl`、`ntfyTopic`、Canvas Token、快捷指令 Token、Webhook URL，以及 Android `v1.7.0` 可选的坚果云第三方应用密码与小米官方浏览器确认后生成的本机续期凭据（本应用不获取也不保存小米账号密码；所有凭据均由本机硬件 `AndroidKeyStore` AES-GCM `SecureStore` 加密托管，绝不进入导出 JSON）
- **交大只读校园数据与地点明细（严格留在手机本机）**：Study@SJTU 课程名称、教室号、考试名称与考场地点、交大体育场馆预约标题与具体场馆/场地位置、超星学习通任务名称与课程名，以及 `CampusLoginActivity` 本机登录会话/Cookie——**全部严格留在手机本机，绝不上传项目组服务器，也绝不会进入第 7 天匿名科研导出 JSON**（导出白名单中仅允许经 `ImportReview` 核对后的纯布尔位 `hasEarlyClassTomorrow` 与纯整数 `verifiedExamDue7dCnt`）
- **待办与课程明细**：DDL `title`（作业/任务标题）、`courseOrGroup`（课程名/群名）、`url`（作业链接）
- **一切自定义自由文本**：`actionLabel`（自定义睡前小动作文字）、`statusNote`、明早小确幸胶囊自定义文字、自定义原因名称

### 2.3 导出文件长什么样（最小真实示例）

```json
{
  "ok": true,
  "schemaVersion": "wanan-stage2-anon-v1",
  "userHash": "anon_a1b2c3d4e5f6",
  "exportedAt": "2026-12-08T10:00:00.000Z",
  "privacyGuarantee": "已严格剥离昵称、推送地址（Bark/ntfy）、待办标题与链接及所有自定义自由文本，仅保留匿名哈希与结构化节律指标。",
  "summary": { "totalRecordedNights": 7, "ratedMorningNights": 6, "decisionLogCount": 7, "settledBanditCount": 6 },
  "sleepTrajectories": [
    { "cycleDate": "2026-12-01", "dayIndex": 1, "bedtime": "23:40", "wakeTime": "07:35", "isEarlySleep": false, "isGentleShiftWin": true, "actionCompleted": true, "reasonId": "depleted_revenge", "experienceBlocker": null, "morningEnergy": "fresh" }
  ],
  "banditTrajectories": [
    {
      "cycleDate": "2026-12-01",
      "phase": "autonomy_reclaim",
      "contextBucket": "autonomy_window",
      "chosenArm": "guilt_free_20m",
      "propensity": 0.48,
      "windowShift": "shift_earlier_15",
      "silenceMode": "deliver_normal",
      "features": { "openNightMin": 1365, "medianBed7dMin": 1485, "iqrBed7dMin": 35, "ddlDue12hCnt": 0, "ddlDue48hCnt": 1, "usedLeisure20m": true, "snoozeCount": 0, "lateStreakDays": 1, "consecutiveIgnoredDays": 0, "hasPersonalProof": true },
      "rewardSettled": true,
      "rewardValue": 0.85
    }
  ],
  "banditPosteriors": {}
}
```

---

## 3. 7 天观测清单（组员照表勾）

建议招募 **8 - 12 名**（扩量阶段 **20 - 50 名**）交大同学，尽量混搭 4 类作息：常赶 DDL 型、睡前刷手机停不下型、规律偏晚型、有/无手环混搭。

### 第 1 天：装包与破冰（重点盯「零剥夺入口」）

- [ ] **协助安装不卡壳（双包任选）**：
  - 安卓同学（**Android 8.0 / API 26+**）安装离线统一版 **`v1.7.0`**（`versionCode 110`，Release 页面 `https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest` 或引导页 `?install=android`）：**新试用同学选标准版 `wanan-xiaoji.apk`**（`com.sjtu.wananxiaoji`），**此前装过 `1.6.x-cn` 的老同学选国内版 `wanan-xiaoji-cn.apk`**（`com.sjtu.wananxiaoji.cn`）。两份包功能完全一致，装好后免翻墙、宿舍断网与飞行模式直接可用，且**启动零权限弹窗**。小米/华为/OPPO/vivo 拦截未知来源时，按 [ANDROID_TRIAL_GUIDE.md 第 3 节](./ANDROID_TRIAL_GUIDE.md#3-各品牌安卓手机安装步骤) 放行。
  - 若直接通过微信群传 APK 文件，后缀变成 `.apk.1` 时提醒用「文件管理」改回 `.apk` 再点安装，或改用直链/QQ 发送。
  - iOS 或 Android 7.x 老机型同学用 Safari / Chrome 打开 `/sleep` -> 「添加到主屏幕」。
- [ ] **干净起步**：提醒同学先花 10 秒看一眼示例数据，确认明白后在顶栏「设置」里点一次 **「清空示例，开始真实记录」**（以免 8 晚示例数据混入真实导出）。
- [ ] **记 2 个基线数（不剧透设计意图）**：私聊顺手问一句「你最近 5 晚大概几点睡（`B0`）？」以及「现在想到早睡是偏受苦还是偏照顾自己（1-5 分）？」。不要提前解释“胶囊/阶梯窗/Bandit”。
- [ ] **可选导入校园日程、防打扰提醒与云同步（`v1.7.0`）**：
  - 有兴趣体验校园联动的安卓同学，可在统一 `SettingsSheet` 中按需登录只读 Study@SJTU（早八/考试）、交大体育场馆预约或超星学习通，并在 **`ImportReview` 核对门禁** 中亲自确认导入（未核对条目不会污染待办或进入特征；课程/考场/体育场馆标题与地点全部留在手机本机，绝不出导出文件），也可顺手体验 4x2 桌面日程小部件或按 [ANDROID_TRIAL_GUIDE.md 第 4 节](./ANDROID_TRIAL_GUIDE.md) 开启本机防打扰提醒。
  - 有 Canvas 账号的同学可自愿导入 `.ics` 或本地 Token，测试「挂心 DDL 一键暂存明早」。
  - 戴小米手环/手表的安卓同学可自愿在「设置 -> 手机离线保存与同步（安卓端） -> 小米睡眠自动同步」开启同步（本应用不获取也不保存小米账号密码，点击后跳转系统浏览器打开 `account.xiaomi.com` 确认本人登录，回到 App 或网络恢复时每 15 分钟最多静默同步一次并按 `05:00` 上海周期归档）；怕重装/换机丢数据的同学可在同一卡片点「坚果云同步与换机」，仅填写「坚果云注册邮箱」和「坚果云第三方应用密码」即可开启 WebDAV 冲突安全同步（固定使用 HTTPS 路径 `/dav/wanan-xiaoji-state-v1.json`，凭据由本机 `AndroidKeyStore` 硬件加密，详见 [ANDROID_TRIAL_GUIDE.md 第 4 节](./ANDROID_TRIAL_GUIDE.md)）。
- [ ] **Day 1 观测点（`M1`）**：第 1 晚打开后，是否愿意点至少 1 个低阻力出口（`先纯玩 20 分钟` / `暂存 1 条 DDL 给明早` / `15 秒 4-4-7 慢呼吸` / `存明早小确幸胶囊` / `记下经验`）？如果卡在某一步立刻记下机型和截图。

### 第 3 - 4 天：首次熬夜悬崖观察点（最关键！）

> 这两天**绝对不要发群消息催打卡**。同学大概率会在这两天第一次遇到硬 DDL、实验室晚归或刷手机到 1 点多——这正是普通打卡软件卸载率最高的地方。

- [ ] **盯 48 小时温和回访（`M3`）**：同学第一次晚睡（或漏记一整晚）后，48 小时内有没有自己点回来？哪怕只点了一下晨起体感或「记下经验」都算回访成功。
- [ ] **盯凌晨 `05:00` 睡眠切日与断网稳定性**：
  - 如果有人在 `00:00 - 04:59` 之间点了「完成了」「记下经验」「存胶囊」「暂存 DDL」，或通过安卓 `v1.7.0` 自动同步了小米手环睡眠记录，确认这些记录稳稳落在**昨晚这一格**，没有提前错位到明天；早上 `05:00` 后胶囊与暂存的 DDL 正常弹出提醒。
  - 顺便确认宿舍夜间断网或开启飞行模式时，安卓 `v1.7.0` 能直接正常进入完整应用，不会被误踢到离线兜底页。
- [ ] **盯去红化与兜底文案**：确认开屏月历与完整月历全程**零红格**；未完成小动作只显示柔和暖色与 **`我们又积累了一次经验`**，没有引发愧疚或敷衍感。
- [ ] **盯睡眠防打扰本机提醒、静默退避与纯玩倒计时**：
  - 领完 20 分钟纯玩后把抽屉关掉再重开，倒计时有没有准确续上？
  - 若开启了安卓 `v1.7.0` 本机提醒，核对落在 `22:30 - 07:29` 的 DDL 闹钟（如 `23:59`）是否经 **`Night Quiet Guard`** 自动前移至 **`20:00`**；当晚 `05:00` 周期已完成、已 `park_ddl` 暂存或连续忽略 `>= 2` 天时，是否自动跳过不打扰？
  - 超过 `01:30` 或连续忽略 `>= 2` 天时，是否自动切入 `silent_backoff` 不再发外部催睡提醒？

### 第 7 天：3 道 60 秒轻访谈问题 + 1 键导出回收

#### A. 3 道 60 秒轻访谈问题（直接发微信，语音/打字回几句就行）

```text
谢谢帮忙试满 7 天！抽 60 秒随便回 3 句大实话就行，越吐槽越有帮助：
1. 【最真实的一晚】这周最晚睡或最想划掉提醒的那晚，你在干嘛？当时点了哪个按钮（还是直接关了）？
2. 【别扭/没压力的点】看到晚睡暖色格子和「我们又积累了一次经验」时第一反应是什么？有没有哪句话或哪个按钮让你觉得像在被管/说教？
3. 【真实去留】不算帮我内测的话，下周一晚上你还会留着它吗？最想留住哪一个功能，或者最想砍掉/改掉哪一点？
```

> 若同学愿意多聊 10-15 分钟，可改用 [LONG_TERM_ACCEPTANCE_PLAYBOOK.md](./LONG_TERM_ACCEPTANCE_PLAYBOOK.md) 的 5 题完整深访提纲（`Q1-Q5`）与速记卡模板。

#### B. 同学端 1 键匿名导出（3 步，约 10 秒）

1. 打开「晚安小记」（安卓 `v1.7.0` 标准版/国内版 App 或浏览器桌面入口），点右上角 **「设置」**。
2. 划到页面底部，点击按钮：**`导出匿名科研试用数据包（不含昵称与待办文字）`**（安卓 `v1.7.0` 离线/飞行模式下也能本地生成；所有只读校园课程名、考场地点、体育场馆预约与学习通标题严格留在手机本机，**绝不会进入导出文件**）。
   - **安卓 `v1.7.0` App（推荐）**：安卓端优先调起系统文件保存器（`ACTION_CREATE_DOCUMENT`，无需申请全盘存储权限）保存 JSON（`wanan-stage2-anon-<userHash>.json`）；若系统保存不可用则自动回退到剪贴板复制，可直接粘贴进微信发给组员。
   - **网页版 / iOS PWA**：点击后会自动下载 `wanan-stage2-anon-<userHash>.json`，同时尝试复制到剪贴板；若个别机型浏览器拦截下载，直接把剪贴板粘贴发给组员，或在浏览器打开 `/api/sleep-app/research-export?download=1` 即可。
3. 把 `wanan-stage2-anon-*.json` 文件（或粘贴的 JSON 文本）私发给负责汇总的组员；导出后同学可自行决定继续使用、清空数据或卸载。

#### C. 组内复盘闸门速查（衔接 `LONG_TERM_ACCEPTANCE_PLAYBOOK.md`）

| 档位 | 核心参考线 | 下一步动作 |
| --- | --- | --- |
| **Go（扩至 20-50 人 14-30 天）** | `M1` 首晚接纳 `>= 80%`、`M3` 首次晚睡后 48h 回访 `>= 75%`、`D6/D7` 留存 `>= 70%`，无切日/统计 Bug | 保持三页零打字结构，攒够 `280 - 700` 条轨迹跑正式 Stage 2 建模 |
| **Fix（单点微调后复测 7 天）** | 整体不反感（`M3 >= 60%`），但局部掉队（如晨起体感填不满 6 晚、4-4-7 停气略长、纯玩结束没注意） | 只修对应单点，不堆新页面或花哨积分 |
| **Pivot（重检核心假设）** | `M1 < 60%` 或 `M3 < 50%`，或纯玩留白普遍让入睡推迟 `>= 20` 分钟 | 暂停扩量，优先排查触达时机与夜间入口阻力 |

---

## 4. 组员 1 行命令生成答辩实证报告 SOP

### 4.1 环境与目录准备

- **零额外依赖**：`scripts/stage2_offline_eval.py` 仅用 **Python 3 标准库** 即可完整零报错运行（如果电脑恰好装了 `numpy` / `lightgbm` / `shap`，脚本会自动识别并附带浅树交叉验证参考，不装也完全不影响主结果）。
- **回收目录切勿提交公开 Git**：在仓库根目录本地新建 `./trial_exports/`（建议放 `.gitignore` 或跑完挪出工作区），把每位同学发来的 `wanan-stage2-anon-*.json` 放进去。
  - 若有同学发了两次同一周的导出文件，脚本会自动按 `(userHash, cycleDate)` 与 `(userHash, cycleDate, contextBucket)` 去重，不会重复计数。
  - **正式跑数前先剔除仍含示例数据（未清空示例）的文件**，或单独放到 `./demo_exports/` 对照。

### 4.2 先跑一次内置自检（确认环境完好，约 2 秒）

```bash
python3 scripts/stage2_offline_eval.py --self-test
```

会在内存中构造 **24 名匿名同学 x 14 晚（336 条轨迹）** 的仿真队列，自动校验 PII 防火墙拦截、OPE 估计与 500 次聚类 Bootstrap 95% CI、DR `w_max = 10` 截断、4x4 转移矩阵行和为 1、GroupKFold 零用户泄漏、策略 JSON 导出与零 `U+00B7` 中点，全部通过后退出码为 `0`。

### 4.3 1 行命令跑真实试用队列并导出策略权重

```bash
python3 scripts/stage2_offline_eval.py --input-dir ./trial_exports --export-policy ./stage2_policy.json
```

如需同时落盘 Markdown/文本报告和完整结构化 JSON（方便画答辩图表）：

```bash
python3 scripts/stage2_offline_eval.py \
  --input-dir ./trial_exports \
  --export-policy ./stage2_policy.json \
  --report-md ./trial_report.md \
  --report-json ./trial_report.json
```

常用可选参数：
- `--input-file <path.json>`：加载单个文件（可重复传多次）。
- `--bootstrap 500`：按 `userHash` 聚类 Bootstrap 重采样次数（默认 `500`，正式论文/答辩可调到 `1000`）。
- `--w-max 10.0`：Doubly Robust 重要性权重截断上限（默认 `10.0`）。
- `--folds 5`：GroupKFold 折数（默认 `5`，人数少于 5 人时自动降为人数，至少需 2 名同学）。
- `--static-arm breath_447`：静态固定卡片基线臂（可选 `guilt_free_20m` / `park_one_ddl` / `breath_447` / `morning_capsule`）。

### 4.4 如何读懂输出的 3 张答辩核心表

1. **表 `[1]` 离线反事实策略评估（OPE）**
   - 直接对比 3 套策略：**静态固定卡片基线** vs **Stage 1 分桶 Thompson Sampling** vs **Stage 2 L2 逻辑回归 Contextual Bandit**（后者的奖励模型与策略均经 GroupKFold 跨折拟合，防止过拟合自夸）。
   - 看 **SNIPS**、**截断 DR（`w_max = 10`）**、**有效样本量 ESS**（ESS 过低说明探索覆盖不足，结论需保守），以及 **配对 DR 差值的 95% 聚类 Bootstrap CI**。
   - **上线闸门建议**：只有当 `L2 Bandit` 相对静态基线与 Stage 1 的配对 DR 差值 **95% CI 下界均 `> 0`** 时，才提示 `promote_stage2_weights`（把 `./stage2_policy.json` 回灌 TypeScript）；否则老实提示 `keep_stage1_and_collect_more_data`，避免小样本硬上新模型。
2. **表 `[2]` 4 状态睡眠心理转移模型（Markov + 轻量 EM 隐状态 HMM）**
   - 展示 `S0`（稳态顺轨）、`S1`（自由补偿拖延）、`S2`（DDL 应激熬夜）、`S3`（倦怠疏离风险）的经验 4x4 转移矩阵与 Baum-Welch EM 4x4 隐状态转移矩阵（每行和严格等于 `1.0000`）。
   - 直接给出答辩最硬核的防流失三项指标：**首次晚睡后 48h 温和回访率**、**48h 睡眠/动作恢复率**、**48h 未滑入 `S3` 倦怠风险比例**。
3. **表 `[3]` GroupKFold 交叉验证与标准化特征归因表**
   - 严格按 `userHash` 分组切分（打印 `零用户泄漏=True`），分别评估 **次日晨起清爽（`fresh`）** 与 **当晚阶梯窗胜利（`gentle_shift_win`）** 的折外 `ROC-AUC / LogLoss / Brier / BalAcc`。
   - 列出 10 项原始零打字特征 + `deltaToMedianBedMin` 派生偏移的标准化权重、折间标准差（看稳定性）、`OR/1SD` 优势比与平均绝对线性贡献 `mean(|beta * z|)`。

### 4.5 常见报错与 10 秒排查

| 提示信息 / 退出码 | 原因 | 解决方法 |
| --- | --- | --- |
| `[ERROR] PII firewall blocked ...`（退出码 `2`） | 某个 JSON 文件里混入了敏感键（如 `displayName`、`barkUrl`、`ntfyTopic`、`title`、`url`、`userId`）或网址/邮箱/Token（常见于误放了原始备份文件而非匿名导出文件） | 按报错给出的 JSON 路径移出该文件，请同学改用设置页「导出匿名科研试用数据包」重新导出 |
| `[ERROR] expected schemaVersion 'wanan-stage2-anon-v1'`（退出码 `2`） | 放进了旧版备份或非导出 JSON 文件 | 检查 `./trial_exports/` 是否混入 `package.json` 或 Stage 2 策略产物文件 |
| `[ERROR] Need at least 8 settled bandit rows`（退出码 `2`） | 有效已结算（`rewardSettled: true`）决策轨迹少于 8 条 | 先用 `--self-test` 确认流程，等同学们累计至少 8 个已结算睡眠夜后再跑真实队列 |
| `GroupKFold requires at least 2 distinct userHash`（退出码 `2`） | 目录下只有 1 名同学的数据 | 至少收集 2 名不同同学的导出文件（建议 `>= 10` 名以上再解读置信区间） |
