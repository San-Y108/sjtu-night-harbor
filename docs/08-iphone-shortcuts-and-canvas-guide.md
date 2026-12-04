# Mac + iPhone 上手指南：本机 Dela 一键同步、SJTU Canvas 日历、PWA 安装与 iOS 快捷指令桥接

> **适用对象**：使用 Mac + iPhone 进行本地开发调试或参加交大校园内测的同学  
> **配套脚本与示例载荷目录**：[`ios-kit/`](file:///Users/yanshuo/Desktop/syl睡眠项目/ios-kit)  
> **后端接口对齐基准**：[`web/src/lib/types.ts`](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/lib/types.ts)、[`web/src/lib/dela-bridge.ts`](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/lib/dela-bridge.ts)、[`POST /api/dela/sync`](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/app/api/dela/sync/route.ts)、[`POST /api/health/apple-shortcut`](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/app/api/health/apple-shortcut/route.ts)、[`POST /api/evening/shutdown`](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/app/api/evening/shutdown/route.ts)、[`POST /api/caffeine`](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/app/api/caffeine/route.ts)、[`GET /api/calendar/winddown.ics`](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/app/api/calendar/winddown.ics/route.ts)

---

## 总览：5 分钟完成全链路打通

| 步骤 | 作用 | 预计耗时 | 依赖工具 |
|---|---|---|---|
| **0. 方式 0（推荐交大 Dela 用户）** | 从本机 Dela 只读同步真实 Canvas 作业提交状态 + 交大早八课表 | 10 秒 | Mac Dela / [`sync-from-dela.sh`](file:///Users/yanshuo/Desktop/syl睡眠项目/ios-kit/sync-from-dela.sh) |
| **1. 获取 SJTU Canvas `.ics`（非 Dela 用户）** | 免 OAuth 审批只读导入作业与实验 DDL | 30 秒 | `oc.sjtu.edu.cn` / 密院 Canvas |
| **2. Mac 启动并让 iPhone 安装 PWA** | 局域网扫码访问 + Safari 添加到主屏幕（解锁 iOS 16.4+ Web Push） | 1 分钟 | [`start-iphone-preview.sh`](file:///Users/yanshuo/Desktop/syl睡眠项目/ios-kit/start-iphone-preview.sh) |
| **3. 快捷指令 #1：晨间睡眠与 HRV 同步** | 零 App Store 审核读取 Apple 健康，兼容 Apple Watch (Tier A) 与小米/华为/Garmin (Tier B) | 2 分钟 | iPhone「快捷指令」App |
| **4. 快捷指令 #2：23:00 10 秒正念停顿门** | 打开小红书/B站/抖音时触发 10 秒呼吸停顿 +「放下手机，明早再看」退出按钮（*PNAS* Grüning et al., 2023） | 2 分钟 | iPhone「快捷指令」个人自动化 |
| **5. 快捷指令 #3 (v2)：睡前自动变暗与 Zen 启动** | 22:45 或开启睡眠专注模式时自动开启灰度+降低白点值，并直达 `/?density=zen` | 1 分钟 | iPhone「快捷指令」个人自动化 |
| **6. 快捷指令 #4 (v2)：2 秒锁屏一键记咖啡因** | 锁屏/操作按钮 1 键记录美式 140mg / 奶茶 65mg / 抹茶 50mg，免开 App | 1 分钟 | iPhone 锁屏小组件 / Action Button |
| **7. Layer-2 兜底：订阅日历睡前提醒** | 即使推送被静音，也能通过 iOS 原生系统日历在睡前稳定弹窗 | 30 秒 | iPhone「设置 → 日历」 |

---

## 方式 0（推荐交大 Dela 用户）：本机 Dela 一键同步真实 Canvas 作业状态 + 交大早八课表

如果你在 Mac 上安装了交大校园工具 **Dela**（本地数据库位于 `~/Library/Application Support/dela/dela.db`），**「夜泊（Night Harbor）」无需你手动复制 `.ics` 链接，也无需生成高权限 Canvas PAT**，即可直接获得两项关键能力：

1. **真实 Canvas 提交状态与个人 TODO**：区分 `未完成`、`已提交`、`已批改`、`线下 / 无需在线提交`，自动把已提交任务从深夜待办列表中收起，避免无意义的半夜焦虑；同时保留你在夜泊中写下的「明早第一步」与停泊状态。
2. **交大课表与自动「早八」检测**：自动提取各周 `08:00` 第一节早课（更新 `morning8amDays`，例如 `[1, 4, 5]` 代表周一/周四/周五有早八），并在「今夜泊岸」与「晨间校准」中动态生成 **「明日首节课 · 入睡建议」**。

### 0.1 严格只读与隐私安全承诺

- 无论是网页端后端（[`dela-bridge.ts`](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/lib/dela-bridge.ts)）还是推送脚本（[`sync-from-dela.sh`](file:///Users/yanshuo/Desktop/syl睡眠项目/ios-kit/sync-from-dela.sh)），均以**严格只读模式**（`{ readOnly: true }` / SQLite URI `?mode=ro`）打开 `dela.db`；
- **仅读取 4 张表**：`timetable_sync`、`timetable_lessons`、`canvas_courses`、`todo_items`，并在导出/推送时显式剔除 `bodyHtml` 等大体积正文，绝不触碰任何凭据、会话或消息表。

### 0.2 两种使用方式

- **方式 A：Mac 本地运行网页端（推荐，1 次点击）**
  1. 用 `./ios-kit/start-iphone-preview.sh` 启动本地服务后，打开 **夜泊（Night Harbor）→「连接同步」** 标签页；
  2. 在顶部的 **「本机 Dela 一键同步」** 卡片中点击 **「从 Dela 同步真实 DDL 与课表」**（调用 `POST /api/dela/sync`，参数 `{ "mode": "local" }`），即可秒级导入。
- **方式 B：脚本推送至云端部署（Vercel 等外网地址适用）**
  当夜泊部署在 Vercel 等云端环境（无法直接访问你 Mac 本机磁盘）时，可在 Mac 终端执行配套只读推送脚本：
  ```bash
  cd /Users/yanshuo/Desktop/syl睡眠项目
  # 1. 先本地只读预览提取数量（不发送网络请求）
  ./ios-kit/sync-from-dela.sh --dry-run

  # 2. 推送到本地服务（默认 http://127.0.0.1:3000）
  ./ios-kit/sync-from-dela.sh

  # 3. 推送到云端部署实例（带上个人令牌）
  SLEEP_TOKEN=<你的个人令牌> ./ios-kit/sync-from-dela.sh https://<你的夜泊域名>
  ```
  脚本会以 `?mode=ro` 读取上述 4 张表并携带 `x-sleep-token` 请求头调用 `POST /api/dela/sync`（`{ "mode": "push", "payload": ... }`），将脱敏后的作业与课表同步到你的账号。

---

## 第一步（无 Dela 同学）：30 秒获取真实 SJTU Canvas 日历 `.ics` 订阅链接

### 1.1 主校区 Canvas (`oc.sjtu.edu.cn`) 与密院 Canvas（JI Canvas）操作步骤

1. 在电脑或手机浏览器登录 **SJTU Canvas**：
   - 主校区：`https://oc.sjtu.edu.cn`
   - 密院（Joint Institute）：登录对应的密院 Canvas 实例域名
2. 点击左侧导航栏的 **「日历 (Calendar)」**。
3. 在页面**右下角**（桌面端，移动端需滑到页面底部）点击 **「日历订阅 (Calendar Feed)」**。
4. 复制弹出框中的 `.ics` 链接，格式通常为：
   ```text
   https://oc.sjtu.edu.cn/feeds/calendars/user_xxxxxxxxxxxxxxxxxxxx.ics
   ```
5. 打开「夜泊（Night Harbor）」网页端：
   - 粘贴该 `.ics` 链接并点击同步（调用 `POST /api/canvas/sync`，参数 `{ "icsUrl": "..." }`）；
   - 如果暂时手边没有 `.ics` 链接，也可先点击 **「一键导入交大示例 DDL」**（调用 `POST /api/canvas/sync`，参数 `{ "useDemo": true }`），立即体验 CS2309 / MATH1202 / PHYS1601 / ICE2604 的夜间停泊流程。

### 1.2 SJTU Canvas `.ics` 已知边界与应对方式

- **最多导出 1,000 条记录（过去 30 天 ~ 未来 366 天）**：建议只保留本学期在修课程的收藏（Star），避免旧学期课程占满配额。
- **未设截止时间的任务 / 微信群临时布置的实验**：不会出现在 `.ics` 中，可直接在 PWA 内用「快速添加 DDL」（`POST /api/canvas/deadlines`）手动补充。
- **在 Canvas 提交作业后，`.ics` 中该事件不会自动消失**：请在晚间「Safe Harbor 睡前停泊」界面点击 **「已完成 (Done)」** 或 **「写下明早第一步并停泊 (Park)」**（`PATCH /api/canvas/deadlines/[id]`）。后端会根据日历事件 `UID` 保留你的停泊/完成状态，下次 `.ics` 刷新（支持 `ETag` 304 增量缓存）不会被覆盖。

---

## 第二步：Mac 本地启动并让 iPhone 通过局域网安装 PWA

### 2.1 一键启动 Mac 局域网预览服务

确保 **Mac 与 iPhone 连入同一个 Wi-Fi**，然后在终端执行：

```bash
cd /Users/yanshuo/Desktop/syl睡眠项目
./ios-kit/start-iphone-preview.sh
```

脚本会自动完成以下工作：
1. 通过 `ipconfig getifaddr en0`（若为空则回退 `en1` / `ifconfig`）检测你的 Mac 局域网 IP；
2. 在终端打印准确的 `http://<LAN_IP>:3000` 地址、快捷指令 Webhook 地址与日历订阅地址，并输出**可直接用 iPhone 相机扫码的 ASCII 二维码**；
3. 自动绑定 `0.0.0.0:3000` 启动 Next.js 服务（如需生产模式先 `pnpm build` 后加 `--prod` 参数；仅打印二维码加 `--qr-only`）。

> [!TIP]
> **SJTU 校园网 (`SJTU` Wi-Fi) 避坑提示**：部分教学楼或宿舍的 `SJTU` 公共 Wi-Fi 开启了客户端隔离（AP Isolation），会导致 iPhone 无法直连 Mac 局域网 IP。如遇打不开 `http://<LAN_IP>:3000`，请改用以下任一方式：
> 1. 让 Mac 连入 **iPhone 个人热点**（最稳、零配置）；
> 2. 使用同一台宿舍路由器的内网 Wi-Fi；
> 3. 或在本地通过 Tailscale / Cloudflare Tunnel 暴露 HTTPS 地址（同时还能让 iOS 快捷指令跨外网使用）。

### 2.2 在 iPhone Safari 添加到主屏幕（解锁 iOS 16.4+ Web Push）

> [!IMPORTANT]
> **切勿在微信内直接打开内测链接！** 微信内置浏览器（`MicroMessenger` WebView）不支持 iOS Web Push 与「添加到主屏幕」。如果在微信点开链接，请先点击右上角 **`···` →「在默认浏览器中打开」(Safari)**。

1. 用 iPhone **相机扫码**或在 **Safari** 地址栏输入终端输出的 `http://<LAN_IP>:3000`。
2. 点击 Safari 底部工具栏的 **「分享」图标（方框带向上箭头）**。
3. 向下滑动，选择 **「添加到主屏幕 (Add to Home Screen)」**，点击右上角 **「添加」**。
4. **从手机桌面新出现的「夜泊」图标启动 App**（注意：必须从主屏幕图标打开，iOS 16.4+ 才允许申请 Web Push 通知权限）。

---

## 第三步：快捷指令 #1 —— 晨间 Apple 健康睡眠与 HRV 自动同步

通过 iOS 内置「快捷指令 (Shortcuts)」读取 HealthKit 数据并 `POST` 到本地或线上后端，**0 元成本、无需 App Store 审核**。

### 3.1 后端接口契约（务必与个人令牌保持一致）

- **请求 URL**：`POST http://<LAN_IP>:3000/api/health/apple-shortcut`
- **认证请求头**（三选一，推荐第一种）：
  - `x-sleep-token: <你的个人令牌>`（默认开发令牌为 `sjtu-sleep-dev-token`，可在 PWA「个人设置」中查看或重新生成）
  - 或 `Authorization: Bearer <你的个人令牌>`
  - 或查询参数 `?token=<你的个人令牌>`
- **请求头**：`Content-Type: application/json`
- **JSON 请求体字段（`AppleShortcutIngestPayload`）**：

```json
{
  "date": "2026-12-04",
  "timezone": "Asia/Shanghai",
  "sourceDeviceHint": "Apple Watch Series 9",
  "hrvSdnnMs": 48.6,
  "hrvSamples": [
    { "date": "2026-12-04T01:30:00+08:00", "value": 44.2 }
  ],
  "restingHeartRateBpm": 57,
  "heartRateSamples": [
    { "date": "2026-12-04T04:30:00+08:00", "value": 57 }
  ],
  "sleepSamples": [
    {
      "startDate": "2026-12-03T23:48:00+08:00",
      "endDate": "2026-12-04T07:32:00+08:00",
      "value": "InBed",
      "sourceName": "iPhone"
    },
    {
      "startDate": "2026-12-03T23:58:00+08:00",
      "endDate": "2026-12-04T00:38:00+08:00",
      "value": "Core",
      "sourceName": "Apple Watch"
    }
  ]
}
```

> **支持的分期 `value` 枚举**：`Core`（或 `Light` / `asleepCore`）、`Deep`（`asleepDeep`）、`REM`（`asleepREM`）、`Awake`（`awake`）、`InBed`（`inBed`）、`Asleep`（`asleepUnspecified`）。后端会自动通过扫描线算法对重叠时段（如 Apple Watch 精细分期 + iPhone 粗略 `Asleep`）去重，只按最高优先级分期计入一次时长。

### 3.2 设备分级说明：Tier A vs. Tier B

| 分级 | 适用设备 | 写入 Apple 健康的数据 | 后端行为（`web/src/lib/health-merger.ts`） | 示例文件 |
|---|---|---|---|---|
| **Tier A (`tier_a_apple_watch`)** | **Apple Watch** | 完整分期 (`Core`/`Deep`/`REM`/`Awake`) + 夜间 `HRV (SDNN)` + 静息心率 | 自动去重重叠块，计算睡眠效率、`coreMin`/`deepMin`/`remMin`、HRV 均值并预填晨间打卡 | [`sample-apple-health-tier-a.json`](file:///Users/yanshuo/Desktop/syl睡眠项目/ios-kit/sample-apple-health-tier-a.json) |
| **Tier B (`tier_b_apple_health_sync`)** | **小米手环/手表、华为手环/手表、Garmin**（开启了 iOS 伴侣 App 同步到 Apple 健康） | 通常仅写入总睡眠块（`asleepUnspecified` / `InBed`）与部分心率，**厂商 App 通常不开放深睡/REM 与夜间 HRV 给 Apple 健康** | 识别为 Tier B，精准计算入睡/起床时间与总睡眠时长，`deepMin`/`remMin`/`hrvSdnnMs` 置为 `null`，**不报错、不展示焦虑分数**，照常预填 10 秒晨间打卡 | [`sample-apple-health-tier-b.json`](file:///Users/yanshuo/Desktop/syl睡眠项目/ios-kit/sample-apple-health-tier-b.json) |

### 3.3 在 iPhone「快捷指令」中一步步搭建

1. 打开 iPhone **「快捷指令 (Shortcuts)」** → 右上角 **`+`** 新建快捷指令，命名为 **`夜泊·晨间睡眠同步`**。
2. **动作 1 — 查找健康样本 (Find Health Samples)**：
   - 类型设为 **「睡眠分析 (Sleep Analysis)」**；
   - 过滤条件：**开始日期** `在过去 1 天内`；
   - 排序方式：`开始日期` → `最旧的优先`。
3. **动作 2 — 重复每一项 (Repeat with Each)**（输入为上一步的睡眠样本）：
   - 在循环内添加 **「词典 (Dictionary)」**，填入 4 个键值对：
     - `startDate`（文本）：选择「重复项目」→ 点开变量选 **「开始日期」**，日期格式选 **ISO 8601**；
     - `endDate`（文本）：选择「重复项目」→ 点开变量选 **「结束日期」**，日期格式选 **ISO 8601**；
     - `value`（文本）：选择「重复项目」→ **「值」**；
     - `sourceName`（文本）：选择「重复项目」→ **「来源」**。
   - 结束重复后，循环输出即为 `sleepSamples` 数组。
4. **动作 3（仅 Tier A / 可选）— 获取 HRV (SDNN) 与静息心率**：
   - 添加 **「查找健康样本」** → 类型 **「心率变异性 (Heart Rate Variability)」** → 过去 `1` 天，排序 `最新的优先`，限制 `1` 个（或取平均）；
   - 添加 **「查找健康样本」** → 类型 **「静息心率 (Resting Heart Rate)」** → 过去 `1` 天，限制 `1` 个；
   - 若无数据（如小米/华为 Tier B 用户），可跳过此步或保留为空 `null`。
5. **动作 4 — 组装外层 JSON「词典 (Dictionary)」**：
   - `timezone`（文本）：`Asia/Shanghai`
   - `sleepSamples`（数组）：填入动作 2 的「重复结果」
   - `hrvSdnnMs`（数字，可选）：填入动作 3 的 HRV 值
   - `restingHeartRateBpm`（数字，可选）：填入动作 3 的静息心率值
   - `sourceDeviceHint`（文本）：如 `Apple Watch` 或 `Mi Fitness`
6. **动作 5 — 获取 URL 内容 (Get Contents of URL)**：
   - URL：`http://<LAN_IP>:3000/api/health/apple-shortcut`
   - 方法：`POST`
   - 标头 (Headers)：
     - `Content-Type`：`application/json`
     - `x-sleep-token`：`sjtu-sleep-dev-token`（或你在个人设置中生成的 Token）
   - 请求体 (Request Body)：选择 **「文件 (File)」**，变量选动作 4 的「词典」。
7. **配置晨间自动运行（个人自动化）**：
   - 切到「快捷指令」底部 **「自动化 (Automation)」** → **`+`** → **「睡眠 (Sleep)」→「起床时 (Waking Up)」**（或 **「闹钟 (Alarm)」→「睡眠起床闹钟停止时」**）；
   - 选择 **「立即运行 (Run Immediately)」** 并关闭 **「运行时通知」**；
   - 下一屏直接选中刚才建好的 **`夜泊·晨间睡眠同步`**。

> [!WARNING]
> **为什么不要设为凌晨 06:00 定时运行？** iPhone 锁屏期间 HealthKit 数据库处于硬件加密状态，后台定时跑快捷指令会读到空样本并触发 `400 sleepSamples 不能为空`。绑定在**「起床闹钟停止后 / 解锁后」**才能稳定读到完整整夜睡眠！

### 3.4 先在 Mac 本地一键验证接口（推荐）

在动手配置手机前，可在 Mac 新终端运行冒烟脚本，验证后端对 Tier A（含重叠去重）、Tier B 与 Token 鉴权的完整处理：

```bash
cd /Users/yanshuo/Desktop/syl睡眠项目
./ios-kit/test-shortcut-webhook.sh
# 如使用非默认端口或局域网地址：
# BASE_URL=http://10.181.30.124:3000 ./ios-kit/test-shortcut-webhook.sh
```

脚本会依次检验：无效 Token 返回 `401` → 上传 Tier A（`totalSleepMin=444`, `deepMin=90`, `remMin=95`, `hrvSdnnMs=48.6`）→ 上传 Tier B（`totalSleepMin=415`, `deepMin=null`, `hrvSdnnMs=null`）→ `GET /api/health/apple-shortcut` 列表 → `GET /api/calendar/winddown.ics` 格式 → 快捷指令 #3（`POST /api/evening/shutdown?uid=...`）→ 快捷指令 #4（`POST /api/caffeine?uid=...` 美式/奶茶/抹茶）。若本机未启动服务且未传 `BASE_URL`，脚本会自动切换为静态载荷检查并安全退出。

---

## 第四步：快捷指令 #2 —— 23:00 10 秒正念停顿门（Mindful Pause Gate）

> **科学依据**：*PNAS* Grüning et al. (2023) 证明，在无意识点开高刺激 App 时插入一个**短暂停顿 + 显式退出按钮**（而非 Opal 式死锁屏蔽），可将非意愿打开率降低约 **57%** 且不会引发用户的逆反卸载。

### 4.1 创建 23:00 后打开小红书 / B 站 / 抖音的个人自动化

1. 打开 iPhone **「快捷指令」→「自动化」→`+`** → 选择 **「App」**。
2. 勾选容易深夜连刷的应用：**小红书**、**哔哩哔哩 (Bilibili)**、**抖音**（可按个人习惯增减）。
3. 触发条件选 **「打开时 (Is Opened)」**，勾选 **「立即运行 (Run Immediately)」**，点击「下一步」→「新建空白自动化」。
4. 依次添加以下动作：

#### 动作 A：时间门控（仅在 23:00 – 次日 05:00 触发，白天不打扰）
1. **日期 (Date)**：获取「当前日期」。
2. **格式化日期 (Format Date)**：日期格式选「自定义」，格式字符串填 **`HH`**（24 小时制小时，如 `23`、`00`、`01`）。
3. **如果 (If)**：`格式化后的日期`（作为数字）**大于或等于 `23`**，或者**小于 `5`**（iOS 快捷指令可用两个嵌套/并列判断，或将结果转数字判断 `>= 23` 与 `< 5`）。

#### 动作 B：10 秒呼吸与觉察停顿
在 `如果` 分支内部添加：
1. **显示通知 (Show Notification)** 或 **显示提醒 (Show Alert)**：
   - 标题：`🌙 夜泊 · 10 秒停顿`
   - 正文：`先深呼吸两次（约 10 秒）。此刻打开它是真的想放松，还是因为 DDL 没收尾 / 舍不得结束今天？`
2. **等待 (Wait)**：设为 **`10` 秒**（可根据个人节奏微调为 8–12 秒）。

#### 动作 C：显式退出抉择（核心行为设计）
1. **从菜单中选择 (Choose from Menu)**，提示语填 `10 秒过去了，现在你想：`：
   - **菜单项 1（推荐退出）**：`🌙 放下手机，明早再看`
     1. **获取 URL 内容 (Get Contents of URL)** *(可选静默埋点)*：`POST http://<LAN_IP>:3000/api/evening/shutdown`，Body JSON：
        ```json
        {
          "causeTag": "phone",
          "mindfulPauseAbortedCount": 1,
          "breakpointBookmark": "睡前触发 10 秒停顿后主动放下"
        }
        ```
     2. **打开 URL (Open URLs)**：`http://<LAN_IP>:3000/`（直接唤起夜泊（Night Harbor）「今夜泊岸 / 深夜护航」页面，把还没停泊的 DDL 写下明早第一步，或直接进入助眠收尾）。
     3. **前往主屏幕 (Go to Home Screen)**：立即切离小红书/B站/抖音，完成优雅退出。
   - **菜单项 2（自主选择、零羞辱）**：`继续看 10 分钟（先记录断点）`
     - **什么都不锁死**：仅弹出温和提示「记得设个断点书签，10 分钟后给自己留出睡前缓冲」，直接放行进入 App，保持心理安全感。

---

## 第五步（Shortcuts v2）：快捷指令 #3 —— 睡前自动变暗与 Zen 启动 (`Bedtime Auto-Dim & Zen Launch`)

> **适用场景**：到了 `22:45` 或打开 iOS **睡眠专注模式 (Sleep Focus)** 时，自动把屏幕切到「灰度 + 低白点值」降低多巴胺刺激，并直接打开夜泊的极简夜间视图（`/?density=zen`），无需在深夜翻找 App。  
> **多端云端部署提示（Vercel）**：如果使用在线 HTTPS 域名，请在所有 Webhook URL 末尾加上你在「连接同步」页看到的 `?uid=<你的访客ID>`（本机局域网调试可省略），确保数据写入你自己的隔离账号。

### 5.1 双语搭建步骤 / Bilingual Setup Steps

1. **创建个人自动化 / Create Personal Automation**：
   - 打开 iPhone **「快捷指令 (Shortcuts)」→「自动化 (Automation)」→ `+`**。
   - **触发条件二选一 / Choose Trigger**：
     - 方案 A（定时）：**特定时间 (Time of Day)** → 设为 **`22:45`**，重复 **每天 (Daily)**；
     - 方案 B（联动专注）：**睡眠 (Sleep)** → **开启就寝时间 / 开启睡眠专注模式时 (When Bedtime Begins / Sleep Focus Turns On)**。
   - 开启 **「立即运行 (Run Immediately)」**，关闭「运行时通知 (Notify When Run)」，点击「新建空白自动化」。
2. **动作 1 — 降低视觉刺激 / Dim Screen & Remove Color Glare**：
   - 添加 **「设定色彩滤镜 (Set Color Filters)」** → 设为 **打开 (Turn On)**（需提前在 iOS「设置 → 辅助功能 → 显示与文字大小 → 色彩滤镜」勾选**灰度 / Grayscale**）。
   - 添加 **「设定白点值 (Set Reduce White Point)」** → 设为 **打开 (Turn On)**（推荐在辅助功能中预设为 `75%–85%`，比最低亮度更护眼）。
3. **动作 2（可选）— 记录睡前切换时间戳 / Optional Bedtime Proxy Webhook**：
   - 添加 **「日期 (Date)」**（当前日期）→ **「格式化日期 (Format Date)」** → 日期格式选 **ISO 8601**。
   - 添加 **「获取 URL 内容 (Get Contents of URL)」**：
     - **URL**：`http://<LAN_IP>:3000/api/evening/shutdown?uid=<你的访客ID>` *(本机局域网可省略 `?uid=...`)*
     - **方法 (Method)**：`POST`
     - **标头 (Headers)**：
       - `Content-Type`: `application/json`
       - `x-sleep-token`: `<你的个人令牌>`（默认 `sjtu-sleep-dev-token`）
     - **请求体 (Request Body → JSON)**：
       - `bedtimeProxyAt`（文本）：选择上一步的 ISO 8601 日期
4. **动作 3 — 打开极简夜间页面 / Launch Zen Mode in Safari**：
   - 添加 **「打开 URL (Open URLs)」**：`http://<LAN_IP>:3000/?density=zen`（或你的线上 HTTPS 域名 `https://<domain>/?density=zen`）。

---

## 第六步（Shortcuts v2）：快捷指令 #4 —— 2 秒锁屏一键记咖啡因 (`2s 1-Tap Caffeine Quick Log`)

> **适用场景**：午后在教学楼/图书馆买完咖啡或奶茶，**无需解锁打开 PWA**，通过 iPhone **锁屏小组件 (Lock Screen Widget)** 或 **iPhone 15/16 Pro 操作按钮 (Action Button)** 2 秒完成记录，帮助夜泊估算晚间体内剩余咖啡因对入睡的影响。

### 6.1 后端接口契约 / API Contract

- **URL**：`POST http://<LAN_IP>:3000/api/caffeine?uid=<你的访客ID>` *(本机可省略 `?uid=...`)*
- **Headers**：
  - `Content-Type: application/json`
  - `x-sleep-token: <你的个人令牌>`
- **Body (JSON)**：
  - `presetKey`: `"americano"` | `"milk_tea"` | `"matcha"`
  - `mg`: `140` | `65` | `50`
  - `timeHHmm`: 当前时间 `"HH:mm"`（24 小时制）

### 6.2 双语搭建步骤 / Bilingual Setup Steps

1. **新建快捷指令 / Create Shortcut**：
   - 打开 **「快捷指令 (Shortcuts)」→ `+`**，命名为 **`夜泊·一键记咖啡因` (`Night Harbor · Caffeine Log`)**。
2. **动作 1 — 获取当前时间 `HH:mm` / Format Current Time (`HH:mm`)**：
   - 添加 **「日期 (Date)」**（当前日期）。
   - 添加 **「格式化日期 (Format Date)」** → 格式选 **自定义 (Custom)**，格式字符串填 **`HH:mm`**（注意大写 `HH` 为 24 小时制，例如 `14:35`）。
3. **动作 2 — 3 选 1 快捷菜单 / Choose from Menu (3 Presets)**：
   - 添加 **「从菜单中选择 (Choose from Menu)」**，提示语：`这杯饮品大概有多少咖啡因？ / Pick your drink:`
   - 建立以下 3 个菜单项，并在每个分支内添加 **「文本 (Text)」**（填入对应 `presetKey`）或直接发请求：
     - **分支 1**：`☕️ 美式咖啡 (140mg)` → `POST /api/caffeine?uid=<你的访客ID>`
       - JSON：`{ "presetKey": "americano", "mg": 140, "timeHHmm": "<动作1的HH:mm>" }`
     - **分支 2**：`🧋 霸王茶姬 / 奶茶 (65mg)` → `POST /api/caffeine?uid=<你的访客ID>`
       - JSON：`{ "presetKey": "milk_tea", "mg": 65, "timeHHmm": "<动作1的HH:mm>" }`
     - **分支 3**：`🍵 抹茶拿铁 (50mg)` → `POST /api/caffeine?uid=<你的访客ID>`
       - JSON：`{ "presetKey": "matcha", "mg": 50, "timeHHmm": "<动作1的HH:mm>" }`
     - *(以上 3 个 **「获取 URL 内容 (Get Contents of URL)」** 均设方法 `POST`，标头含 `Content-Type: application/json` 与 `x-sleep-token: <你的个人令牌>`)*。
4. **动作 3 — 轻反馈通知 / Confirmation Toast**：
   - 在菜单结束后添加 **「显示通知 (Show Notification)」**：`已记录咖啡因摄入，今晚会自动帮我避开影响窗口 / Caffeine logged cleanly.`
5. **固定到锁屏或操作按钮 / Pin to Lock Screen or Action Button**：
   - **锁屏小组件 (Lock Screen)**：长按锁屏壁纸 → 自定 → 点击时间下方小组件栏 → 添加「快捷指令」→ 选中 **`夜泊·一键记咖啡因`**；
   - **操作按钮 (Action Button, iPhone 15 Pro 及以上)**：系统「设置 → 操作按钮 → 快捷指令」绑定该指令，随时盲操 2 秒记完。

---

## 第七步：Layer-2 兜底 —— 订阅 `/api/calendar/winddown.ics` 获取原生系统睡前提醒

由于 iOS 仅在「主屏幕 PWA」模式下支持 Web Push，订阅本地日历 `.ics` 是最稳妥的**零依赖 OS 原生级兜底通道**（即使不联网、手机开启睡眠专注模式前也能准时弹窗）。

### 7.1 后端日历源特性

访问 `GET http://<LAN_IP>:3000/api/calendar/winddown.ics`（源码见 [`generateWinddownIcs`](file:///Users/yanshuo/Desktop/syl睡眠项目/web/src/lib/ics-parser.ts#L357-L409)）会实时返回：
- 时区锁定 `Asia/Shanghai` 的每日重复事件（`RRULE:FREQ=DAILY`）；
- 事件开始时间自动对齐你的个人设置：**目标入睡时间 (`targetBedtime`) 提前 `meTimeMinutes + 15` 分钟**（例如目标 `23:30`、无愧自我时间 `15 分钟`，则每日 `23:00` 开启 Safe Harbor 缓冲）；
- 内置 `VALARM` (`TRIGGER:-PT10M`)，在缓冲开始前 **10 分钟** 自动触发 iPhone 原生系统横幅与声音提醒。

### 7.2 iPhone 订阅步骤

1. 打开 iPhone **「设置 (Settings)」→「日历 (Calendar)」→「账户 (Accounts)」**。
2. 点击 **「添加账户 (Add Account)」→「其他 (Other)」→「添加已订阅的日历 (Add Subscribed Calendar)」**。
3. 在「服务器 (Server)」输入框填入：
   ```text
   http://<LAN_IP>:3000/api/calendar/winddown.ics
   ```
   *(公网部署后替换为 `https://<你的域名>/api/calendar/winddown.ics`)*
4. 点击右上角 **「下一步」→「存储」**。
5. 建议在「日历」App 中为该订阅开启提醒，即可每天准时收到 `🌙 准备进入 Safe Harbor 睡前缓冲` 的原生系统提醒。

---

## 常见问题排查 (FAQ)

| 现象 | 原因 | 解决方法 |
|---|---|---|
| iPhone Safari 打不开 `http://<LAN_IP>:3000` | `SJTU` 校园网客户端隔离，或 Mac 防火墙拦截 | 改连 iPhone 个人热点；或检查 Mac「系统设置 → 网络 → 防火墙」允许 `node` 入站连接 |
| 快捷指令返回 `401` | `x-sleep-token` 与服务端不一致 | 在 PWA 设置页确认当前 `shortcutToken`（默认 `sjtu-sleep-dev-token`），或请求 `GET /api/profile` 查看 |
| 快捷指令报错 `sleepSamples 不能为空` | 1. 未授权快捷指令读取健康数据；2. 锁屏时自动运行 | 打开 iPhone「设置 → 健康 → 数据访问权限与设备 → 快捷指令」开启睡眠读取；将自动化改为「起床闹钟停止时」触发 |
| 小米/华为手环同步后没有深睡/REM 与 HRV | 厂商 App 仅向 Apple 健康写入基础睡眠时长 | 属于正常 Tier B 行为，后端会自动按时长预填晨间打卡并隐藏缺失指标，无需额外配置 |
| 微信点开链接无法添加到主屏幕 / 收不到推送 | 微信内置 WebView 限制 | 点击微信右上角 `···` →「在 Safari 中打开」→ 再「添加到主屏幕」 |
