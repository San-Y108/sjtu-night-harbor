# 晚安小记 Android 试用版分发与安装指南（`v1.7.0` 双包版）

本指南面向参与上海交通大学「晚安小记」早睡陪伴试用的安卓同学，以及负责分发与维护安装包的组员。

## 1. 一分钟选对安装包与核心特性（`v1.7.0` 双包发布）

在 **Wave 9（`#34 v3.4.0` / Android `v1.7.0`, `versionCode 110`）** 中，我们将协作同学 `yule-shi` 贡献的 `1.6.3-cn` 交大校园只读接入、本机提醒与 4x2 桌面小部件全面融合、安全加固并统一进主线，同时在 GitHub Releases **`android-latest`** 页面自动发布两份功能完全一致的签名 APK（“两个都有”）：

| 安装包版本 | 文件名 | 应用包名 (`applicationId`) | 桌面应用名 | 谁应该选这一份？ |
|---|---|---|---|---|
| **标准版（推荐）** | `wanan-xiaoji.apk` | `com.sjtu.wananxiaoji` | `晚安小记` | **所有新试用同学**，以及此前装过主线 `v1.0.0 - v1.5.0` 的同学 |
| **国内版（无缝升级）** | `wanan-xiaoji-cn.apk` | `com.sjtu.wananxiaoji.cn` | `晚安小记 国内版` | **此前装过 `yule-shi` `1.6.x-cn` 的老同学**（沿用同包名，避免重复图标并承接原数据路径；功能与标准版完全相同） |

- **系统要求**：**Android 8.0 (API 26) 及以上**（兼容 Android 8 至 Android 15；Android 7.x 老机型可直接用浏览器打开网页版/PWA）
- **离线优先架构**：内置最新离线 SPA（经 `https://appassets.androidplatform.net/` 同源加载）+ 本地 API 引擎，**免翻墙、宿舍夜间断网、飞行模式下也能直接打开并完整使用全部核心功能**，不再受国内 `vercel.app` 网络波动影响（仅校园只读刷新、坚果云备份、小米云端睡眠同步或 Canvas 订阅刷新时需要联网）。
- **网页备选入口**：`https://sjtu-sleep-app.vercel.app/sleep`（iOS / 电脑通用；一键引导页 `?install=android`）
- **5 项最小权限（零启动权限弹窗、无 `VIBRATE`）**：
  - 仅声明 5 项最小权限：
    1. `INTERNET`（联网同步坚果云/小米睡眠/只读校园数据）
    2. `ACCESS_NETWORK_STATE`（检查当前网络是否在线）
    3. `POST_NOTIFICATIONS`（可选本机睡前/DDL 通知提醒）
    4. `SCHEDULE_EXACT_ALARM`（可选精确闹钟提醒，支持夜间防打扰自动前移）
    5. `RECEIVE_BOOT_COMPLETED`（手机重启后自动恢复已开启的本机提醒与 4x2 桌面小部件）
  - **明确不申请 `VIBRATE`**（微震触感仍通过系统零权限 `View.performHapticFeedback` 实现），**不申请**通讯录、定位、相机、麦克风、相册、短信、通话记录或传统外部存储读写权限（导出通过系统原生 `ACTION_CREATE_DOCUMENT` 文件选择器完成）。
  - **零启动权限弹窗**：首次打开 App 不会弹出任何权限请求；只有在你主动到设置页打开本机提醒开关时，才按需引导开启通知或精确闹钟权限。
  - **安全底线**：全局禁用明文 HTTP 流量（`usesCleartextTraffic=false`）与系统云备份（`allowBackup=false`）；`CampusHttp` 内置域名白名单 + DNS 公网 IP SSRF 防护；校园登录 WebView（`CampusLoginActivity`）零 `JavascriptInterface` 注入。
- **异常兜底**：飞行模式或宿舍断网时**直接正常进入完整应用**，不会被误踢到离线页；仅在极端资源加载异常时才回退内置暖色 `4-4-7` 慢呼吸兜底页。

---

## 2. 如何获取安装包

1. **GitHub Releases 直链下载（推荐，含两份 APK 与 `SHA-256`）**
   - 最新发布汇总页：`https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest`
   - **标准版直链（新同学首选）**：`https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk`
     - 网页代理跳转：`https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk`（附 `?meta=1` 查看版本元数据）
   - **国内版直链（`1.6.x-cn` 同学升级）**：`https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji-cn.apk`
     - 网页代理跳转：`https://sjtu-sleep-app.vercel.app/api/sleep-app/android-apk?edition=cn`
   - 如果所在网络打开 GitHub 较慢，也可以请项目发起同学把对应的 `.apk` 直接发到微信群或 QQ 群（微信传 APK 时文件名后缀可能会变成 `.apk.1`，建议用手机自带「文件管理」重命名回 `.apk` 再点击安装，或直接用 QQ 发送）。
2. **一键引导页与免安装网页备选（PWA）**
   - 推荐分享给同学的一站式安装引导页：`https://sjtu-sleep-app.vercel.app/sleep?install=android`（提供双包 APK 下载入口与桌面快捷方式引导）。
   - 如果所在校园网/移动网络访问 `vercel.app` 较慢，安卓同学（Android 8.0+）**优先直接下载安装 `v1.7.0` 离线 APK**，装好后日常使用完全免翻墙、离线直开。
   - iOS、电脑端或 Android 7.x 老机型可直接用 Safari / Chrome / Edge 打开 `https://sjtu-sleep-app.vercel.app/sleep`，在浏览器菜单选择「添加到主屏幕」，即可零安装使用。
3. **校对文件完整性（可选）**
   - Release 页面会同时公布当次构建中 `wanan-xiaoji.apk` 与 `wanan-xiaoji-cn.apk` 的实时字节数与 `SHA-256` 校验值，电脑端可用 `sha256sum <文件名>`（macOS 用 `shasum -a 256 <文件名>`）核对一致后再安装。

---

## 3. 各品牌安卓手机安装步骤

由于这是校园内测自签名 APK，**尚未上架国内各大商业应用商店**，系统在安装时提示「未备案 / 未经安全检测 / 未知来源」属于正常现象，请根据手机品牌按下面步骤放行即可：

### 小米 / 红米（MIUI / HyperOS）

1. 在浏览器或文件管理中点击 `wanan-xiaoji.apk`（或 `wanan-xiaoji-cn.apk`）。
2. 如提示「安全守护已拦截」或「不允许安装未知应用」：
   - 首次安装时，按弹窗进入「授权本次安装」或「设置 -> 隐私保护 -> 保护隐私 -> 特殊权限设置 -> 安装未知应用」，打开当前浏览器/文件管理的开关。
   - 若 HyperOS 弹出**增强防护 / 安全守护**，点右上角或弹窗中的「了解风险」或「继续安装」，部分机型需要先在「手机管家 -> 应用管理 / 安装拦截 -> 暂时关闭纯净模式或单次授权」。
3. 安装页如出现「已通过权限核查」，可点开查看权限列表，确认仅含 5 项最小权限（无定位、相册、通讯录、`VIBRATE` 或全盘存储）后点击「继续安装」。

### 华为 / 荣耀（HarmonyOS / EMUI / MagicOS）

1. 点击安装包后，如提示**纯净模式 / 增强防护**限制外部来源应用：
   - **华为 HarmonyOS**：打开「设置 -> 系统和更新 -> 纯净模式 -> 增强防护」，临时关闭增强防护（或按安装界面提示输入锁屏密码选择「了解风险并继续安装」）。
   - **荣耀 MagicOS**：打开「设置 -> 安全 -> 更多安全设置 -> 外部来源应用下载」，允许当前下载工具安装。
2. 如系统弹出「未在应用市场收录，是否继续」风险卡片，勾选「已了解此应用未经检测，仍继续安装」，输入锁屏密码完成安装。
3. 安装完成后，**建议顺手重新开启纯净模式**，日常使用「晚安小记」不受任何影响。

### OPPO / 一加 / 真我 realme（ColorOS / realme UI）

1. 用系统浏览器或「文件管理」点击安装包（如在微信中打开，建议点右上角选择「在浏览器中打开」下载）。
2. 弹窗提示「安全扫描 / 未知来源风险」时：
   - 点击「继续安装」或先点「授权单次安装」（部分版本需要验证锁屏密码或 OPPO 账号密码）。
   - 若出现「官方推荐替代应用」按钮，**不要点大号下载按钮**，选择下方小字「继续安装原文件 / 仍要安装」。

### vivo / iQOO（OriginOS / Funtouch OS）

1. 在「文件管理 -> 下载」中找到安装包并点击。
2. 如提示「高风险 / 未知来源」，点击「了解风险」或进入「设置 -> 安全与隐私 -> 更多安全设置 -> 应用安装 -> 安装未知应用」，放行当前浏览器或文件管理。
3. 在安装确认页输入 vivo 账号密码或锁屏密码后，点击「继续安装」。
4. 若安装完成后系统提示移入管控或限制后台联网，请选择「忽略 / 允许正常联网」。

---

## 4. `v1.7.0` 核心功能：校园只读同步、防打扰提醒、离线同步与换机指南

### 4.1 免翻墙 / 宿舍断网 / 飞行模式离线可用

- `v1.7.0` 已把最新 React 前端与本地 API 引擎完整打入安装包，运行时通过本地 `https://appassets.androidplatform.net/` 直接读写本机数据。
- **全程断网也能用的功能**：4 时段轻陪伴、凌晨 `05:00` 睡眠切日、跨夜「明早小确幸胶囊」、挂心 DDL 暂存明早、20 分钟纯玩留白持久化倒计时、完整 15 秒 `4-4-7` 慢呼吸、零红格三态月历、晨起 1 秒体感与 6 晚对照账本、Stage 1 在线选臂与静默退避、互斥分区待办查看、以及匿名科研 JSON 导出。
- 飞行模式或宿舍夜间断网时打开 App，会**直接进入完整应用**，不会被踢到离线报错页。

### 4.2 交大只读校园登录与人工核对步骤（Study@SJTU / 体育场馆 / 超星学习通）

来自 `yule-shi` `1.6.3-cn` 的只读校园接入现已整合进统一的日夜暖色触感 **`SettingsSheet`**（告别割裂的原生弹窗），全流程完全可选、**只读不代操作**：

1. **打开统一设置入口**：点击右上角 **「设置」**，进入安卓端校园同步区域，按需选择以下只读数据源：
   - **Study@SJTU**：读取明日 `08:00` 早八课表与近期考试安排；
   - **交大体育场馆预约**：读取已预约场馆时段，避免晚睡错过明早/次日场地；
   - **超星学习通**：读取未完成学习任务与截止时间。
2. **在日夜主题 `CampusLoginActivity` 中完成本人登录**：
   - 点击连接后会打开已适配日夜暖色主题的 `CampusLoginActivity` 官方登录页。
   - 该登录页 WebView **严格零 `JavascriptInterface` 注入**，不劫持账号密码，所有网络抓取均经 **`CampusHttp`** 域名白名单与 DNS 公网 IP 校验（阻断内网/回环 SSRF）。
   - 登录后凭据/会话仅存本机受保护存储，绝不上传项目组服务器。
3. **关键一步：在 `ImportReview` 核对门禁中手动确认**：
   - 新抓取到的课程考试、场馆预约与学习通任务**不会直接塞进待办列表**，而是先停在 **`ImportReview` 导入核对门禁** 中等待你逐条勾选或跳过。
   - **未核对的条目绝不会污染待办视图，也绝不会进入 Stage 1 Bandit 特征**。
   - 经你确认导入后，任务会清晰归类到 **互斥分区待办视图** 中（各区不重复叠加），同时系统仅提取两个零文字结构化信号供睡前路由参考：明日是否有真实 `08:00` 早八（`hasEarlyClassTomorrow`）与未来 7 天经核对的考试数（`verifiedExamDue7dCnt`）。全部课程标题、考场地点、体育场馆位置与学习通任务名称**严格留在手机本机，绝不进入第 7 天匿名科研导出**。
4. **可选添加 4x2 桌面日程小部件**：
   - 在手机桌面长按空白处 -> 「添加小部件 / 卡片」-> 找到「晚安小记」4x2 日程小部件即可把近期核对日程放到桌面；刷新策略同样可在 `SettingsSheet` 中统一管理。

### 4.3 睡眠心理学防打扰本机提醒与各品牌放行设置

与普通待办 App“到点狂震催命”不同，`v1.7.0` 的本机提醒内置 **4 条睡眠心理学防打扰护栏**（在 `SettingsSheet` 中统一开关，默认按需开启，启动零弹窗）：

1. **`05:00` 周期已完成跳过**：当晚在凌晨 `05:00` 睡眠周期内已经完成收尾小动作或记下经验，直接跳过后续睡前提醒。
2. **连续忽略静默退避（`consecutiveIgnoredDays >= 2`）**：连续 2 天没空理会提醒时自动静默退避，绝不连环轰炸制造烦躁。
3. **`park_ddl` 认知卸载跳过**：已经点过「先交给明早清醒的我」暂存到明早的 DDL，当晚不再反复弹闹钟。
4. **`Night Quiet Guard`（夜间免打扰自动前移）**：凡是落在 **`22:30 - 07:29`** 区间的 DDL 截止闹钟（比如交大最常见的 `23:59` 作业截止），系统会自动前移至 **`20:00`** 温和提醒——避免临睡前突然弹出焦虑通知导致皮质醇飙升、越看越清醒。

为确保你在开启可选本机提醒（或 4x2 桌面小部件）后，国产系统不会把定时闹钟静默杀掉，请按手机品牌核对以下 3 项开关（不开启本机提醒则完全不需要改动）：

| 品牌与系统 | 1. 允许通知 (`POST_NOTIFICATIONS`) | 2. 允许精确闹钟 (`SCHEDULE_EXACT_ALARM`) | 3. 重启恢复与后台保活 (`RECEIVE_BOOT_COMPLETED`) |
|---|---|---|---|
| **小米 / 红米（HyperOS / MIUI）** | 「设置 -> 通知与控制中心 -> 应用通知 -> 晚安小记 -> 允许通知」 | 「设置 -> 应用设置 -> 权限管理 -> 特殊权限 -> 闹钟和提醒 -> 晚安小记 -> 允许」 | 「设置 -> 省电与电池 -> 应用智能省电 -> 晚安小记 -> 无限制」；并在「自启动管理」中允许晚安小记 |
| **华为 / 荣耀（HarmonyOS / MagicOS）** | 「设置 -> 通知和状态栏 -> 晚安小记 -> 允许通知」 | 「设置 -> 应用和服务 -> 权限管理 -> 特殊访问权限 -> 闹钟和提醒 -> 晚安小记 -> 允许」 | 「设置 -> 应用和服务 -> 应用启动管理 -> 晚安小记 -> 改为手动管理（勾选允许自启动 + 允许后台活动）」 |
| **OPPO / 一加 / 真我（ColorOS）** | 「设置 -> 通知与状态栏 -> 晚安小记 -> 允许通知」 | 「设置 -> 应用 -> 特殊应用权限 -> 闹钟和提醒 -> 晚安小记 -> 允许」 | 「设置 -> 电池 -> 耗电管理 -> 晚安小记 -> 允许完全后台行为 / 允许自启动」 |
| **vivo / iQOO（OriginOS）** | 「设置 -> 通知与状态栏 -> 应用通知管理 -> 晚安小记 -> 允许通知」 | 「设置 -> 应用与权限 -> 权限管理 -> 特殊应用权限 -> 闹钟和提醒 -> 晚安小记 -> 允许」 | 「设置 -> 电池 -> 后台耗电管理 -> 晚安小记 -> 允许后台高耗电」；并在「自启动」中开启 |

### 4.4 坚果云 WebDAV 备份与换机步骤（可选）

如果担心卸载重装、清理手机或换新机丢失本地睡眠记录，可以用自己的坚果云账号开启**冲突安全同步**（完全可选，不绑也能正常离线使用）：

1. **在坚果云生成独立「应用密码」**（切勿直接填写坚果云登录主密码）：
   - 登录坚果云网页版（`https://www.jianguoyun.com`），进入「账户信息 -> 安全选项 -> 第三方应用管理」。
   - 点击「添加应用」，备注填 `晚安小记`（或任意易记名称），点击「生成密码」并复制保存这串应用密码。
2. **在「晚安小记」内绑定 WebDAV**：
   - 打开「晚安小记 -> 设置 -> 手机离线保存与同步（安卓端） -> 坚果云同步与换机」。
   - 弹出框仅需填写「**坚果云注册邮箱**」和「**坚果云第三方应用密码**」**2 个输入框**（无需手动填 WebDAV 地址或路径，应用已固定使用 HTTPS 路径 `/dav/wanan-xiaoji-state-v1.json`，域名固定为 `https://dav.jianguoyun.com`，凭据由本机 `AndroidKeyStore` 硬件加密）。
   - 点击「连接并同步」（已连接后为「保存并同步」）；同步采用**冲突安全策略**，不会因为多端同时打开而粗暴覆盖历史记录。
3. **换机 / 卸载重装恢复步骤**：
   - 在**旧手机**（或卸载前）先打开「设置 -> 手机离线保存与同步（安卓端） -> 坚果云同步与换机」点一次「保存并同步」，确认提示同步成功（也可顺手导出一次 JSON 留底）。
   - 在**新手机**（或重装后）安装新版 `v1.7.0` 安装包，进入同一设置项填入同一组「坚果云注册邮箱」与「坚果云第三方应用密码」，点击「连接并同步」即可接回原有日历、胶囊与偏好设置。

### 4.5 小米运动健康云端睡眠自动同步步骤（可选）

戴小米手环 / 小米手表的同学可以按需开启云端睡眠同步（不戴手环或不想绑定也完全不影响日常使用）：

1. 先确认手环/手表数据已正常同步到手机上的「小米运动健康」App，且云端同步处于开启状态。
2. 打开「晚安小记 -> 设置 -> 手机离线保存与同步（安卓端） -> 小米睡眠自动同步」。**本应用不获取也不保存小米账号密码**；阅读说明后点击「前往小米官方确认」，应用会跳转系统浏览器打开小米官方页面（`account.xiaomi.com`）确认本人登录，确认后切回晚安小记即可自动完成连接与首次同步。
3. 开启后，应用会在**回到 App 或网络恢复时每 15 分钟最多静默同步一次**（不常驻后台轮询；也可随时在设置中点击「立即同步」手动触发，或点击「断开连接」清除本机凭据）。
4. **自动对齐凌晨 `05:00` 睡眠周期**：拉取到的睡眠记录会统一按上海时间（`Asia/Shanghai`）凌晨 `05:00` 切日归属——就算 `01:30` 才入睡，也会稳稳记在“昨晚”那一格，不会错位到第二天。

### 4.6 本机硬件加密、SSRF 防护与隐私安全说明

- **硬件级 `AndroidKeyStore` AES-GCM 加密**：你填写的坚果云第三方应用密码，以及小米官方页面确认后生成的本机续期凭据（**本应用不获取也不保存小米账号密码**），全部由系统 **`AndroidKeyStore`** 硬件托管密钥、采用 **AES-GCM** 认证加密后保存在本机 **`SecureStore`** 中。
- **校园抓取消毒与 SSRF 纵深防护**：
  - 通用同步请求走 SSRF 防护 `NativeHttp`，交大校园只读请求走 **`CampusHttp`** 域名白名单 + DNS 公网 IP 校验，双重阻断局域网/回环地址探测；
  - `CampusLoginActivity` 登录 WebView 零 `JavascriptInterface` 注入；全局启用 `allowBackup=false` 与 `usesCleartextTraffic=false`。
- **零明文、零上传项目服务器**：凭据及所有校园标题/考场/体育场馆地点绝不会上传项目组任何服务器，也**绝不会**出现在第 7 天匿名科研导出 JSON 文件中。
- **随时一键撤回**：不需要同步时，可在设置页随时断开并清除本机凭据；也可在坚果云后台直接删除对应「应用密码」；卸载应用后本机加密存储与密钥会随应用数据一并清理。

### 4.7 一键系统文件选择器导出匿名科研 JSON

参与 7 天校园试用或想自留脱敏轨迹时，全程无需给 App 授予全盘存储权限：

1. 打开「晚安小记」，点右上角 **「设置」**，滑到底部。
2. 点击 **`导出匿名科研试用数据包（不含昵称与待办文字）`**。
3. **安卓端优先调起系统文件保存器保存 JSON；若系统保存不可用则自动回退到剪贴板复制**（离线状态同样可以生成）。调起 Android 原生 **`ACTION_CREATE_DOCUMENT`** 后默认命名为 `wanan-stage2-anon-<userHash>.json`，选一个你方便找到的目录（例如「下载 / Download」或「文档」）点「保存」即可。
4. 导出严格遵循 `wanan-stage2-anon-v1` 白名单，已剥离昵称、推送地址、坚果云/小米凭据、待办与校园任务标题、考场/体育场馆地点及一切自由文本；仅保留匿名哈希、睡眠节律与纯数值/布尔特征（含经核对后的 `hasEarlyClassTomorrow` 与 `verifiedExamDue7dCnt`）。

### 4.8 日常交互与升级小贴士

- **闹钟与外部提醒**：除了内置防打扰本机提醒，仍保留导出 `.ics` 睡前日历闹钟以及安全拉起 `bark://`、`ntfy://`、`mailto:` 外链（未安装对应工具时温和提示不闪退）。
- **原生微震触感反馈（零 `VIBRATE` 权限）**：点击打卡、切换选项或完成睡前小动作时，应用通过系统 `View.performHapticFeedback` 提供轻柔微震，**不申请 `VIBRATE` 权限**，并尊重手机系统触感开关。
- **日夜模式与登录页自动联动**：页面在日间暖纸白与夜间柔黑间切换时，顶部状态栏、底部导航栏背景色、图标亮暗、统一 `SettingsSheet` 与 `CampusLoginActivity` 均自动同步，关灯睡前使用不刺眼。
- **边缘返回手势与防误触双击退出**：按系统返回键或曲面屏侧滑返回时，优先关闭当前抽屉/弹窗或退回「今晚」页；回到主页后首次按返回提示「再按一次退出晚安小记」，1.8 秒内再次按返回才退出。
- **关于覆盖升级与“签名不一致”提示**：
  - 标准版（`com.sjtu.wananxiaoji`）与国内版（`com.sjtu.wananxiaoji.cn`）因包名不同可以共存；若你此前装的是 `1.6.x-cn`，请直接下载 `wanan-xiaoji-cn.apk`。
  - 若旧版使用不同的签名证书（例如云端临时试用签名 `ephemeral-trial` 或不同开发者的调试证书），系统会提示“签名不一致，无法覆盖安装”。此时请先在旧版内完成坚果云同步或导出 JSON 留底，卸载旧版后再安装新版 `v1.7.0`；一旦配置了固定签名 Secret，后续版本即可直接覆盖升级。

---

## 5. 给维护同学：云端自动编译与双包固定签名配置

仓库已内置统一自动化工作流 `.github/workflows/build-android-apk.yml`，无需在本地电脑安装 Android Studio 或提交任何二进制 APK：

1. **自动触发与双包流水线**：推送到 `main` 分支且改动涉及 `android-app/**`、`web/**` 或 `.github/workflows/build-android-apk.yml` 时，CI 会自动：
   - 编译最新离线 SPA 前端产物并嵌入 `android-app` 静态资源；
   - 运行安卓 JVM 单元测试（`Wave9UnitTest.java`），拦截提醒护栏、周期归属或解析逻辑退化；
   - 使用 `JDK 17 + Gradle` 同时构建两份 Release APK（`v1.7.0`, `versionCode 110`, `minSdk 26`）：
     - 标准版：`wanan-xiaoji.apk`（`com.sjtu.wananxiaoji`）
     - 国内版：`wanan-xiaoji-cn.apk`（`com.sjtu.wananxiaoji.cn`）
   - 分别执行 `zipalign` 对齐、签名、`apksigner` 校验与 `SHA-256` 计算，并自动更新 `android-latest` Release 下的两份 APK 与校验说明。
2. **手动触发**：进入 GitHub 仓库的 `Actions -> Build Android APK -> Run workflow`，点击即可随时产出最新双包 APK（同时上传 30 天有效期的 Workflow Artifact）。
3. **升级为固定签名（标准版与国内版可选独立密钥）**：
   - 本地生成发布密钥（**切勿提交到 Git 仓库**）：
     ```bash
     keytool -genkeypair -v -keystore wanan-release.keystore -storetype PKCS12 \
       -keyalg RSA -keysize 2048 -validity 10000 -alias wananxiaoji
     base64 -i wanan-release.keystore | pbcopy
     ```
   - 在 GitHub 仓库 `Settings -> Secrets and variables -> Actions` 添加以下 Secret：
     - **标准版密钥（`com.sjtu.wananxiaoji`）**：
       - `ANDROID_KEYSTORE_BASE64`（必填，上面生成的 base64 字符串）
       - `ANDROID_KEYSTORE_PASS`（密钥库密码）
       - `ANDROID_KEY_ALIAS`（默认 `wananxiaoji`）
       - `ANDROID_KEY_PASS`（私钥密码，与密钥库一致可填相同值）
     - **国内版可选独立密钥（`com.sjtu.wananxiaoji.cn`）**：
       - `CN_ANDROID_KEYSTORE_BASE64`（可选；若已有 `1.6.x-cn` 历史固定签名证书，填入其 base64 即可让老用户直接无缝覆盖升级到 `v1.7.0` `wanan-xiaoji-cn.apk`，并配好对应的国内版密钥库密码与别名 Secret；未配置独立国内版 Secret 时，CI 会按工作流回退策略完成可用签名）。
   - 配置完成后，后续所有新版 APK 都使用固定签名证书，同学可以直接覆盖升级而无需卸载重装。

---

## 6. 转发给微信群的邀请话术模板

```text
大家好！这是我们给交大同学做的早睡陪伴小工具「晚安小记」(v1.7.0 校园生态统一双包版，需 Android 8.0+)。
免翻墙，宿舍断网或开飞行模式都能直接打开用！没有红格打卡羞辱，凌晨 05:00 才切日，赶 DDL 晚睡也不会清零；没完成睡前小动作只会温和提示“我们又积累了一次经验”。

新版本已统一接入交大只读校园课表/考试/体育场馆/超星学习通（需本人人工核对才导入，标题和地点绝不出手机），并带有睡眠防打扰本机提醒（22:30-07:29 的 DDL 闹钟如 23:59 自动前移到 20:00，睡前不吓人）和 4x2 桌面小部件。

安装方式（两份安装包功能完全一样，按需任选）：
1. 新同学请下标准版 wanan-xiaoji.apk；之前装过 1.6.x-cn 的同学请下国内版 wanan-xiaoji-cn.apk（同包名无缝升级）：
   https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest
   （仅 5 项最小权限、无 VIBRATE、首次打开零权限弹窗；若打开 GitHub 较慢可直接点群文件，微信传文件后缀变 .apk.1 时改回 .apk 即可）
2. 小米/华为/OPPO/vivo 提示「未知来源/未上架」属于校园自签名内测正常提醒，点「继续安装」即可。
3. 苹果手机或 Android 7.x 老机型可直接浏览器打开免安装使用：
   https://sjtu-sleep-app.vercel.app/sleep
```

---

## 7. 安卓客户端迭代记录（`v1.0.0` -> `v1.7.0`）

> 说明：`v1.0.0 - v1.3.0` 为纯在线 WebView 轻量壳（约 25-29 KB，仅 2 项权限，依赖 `vercel.app`）；`v1.5.0` 升级为内置离线 SPA 的国内离线优先统一版（最低系统升至 Android 8.0 / API 26）；`v1.7.0` 融合 `yule-shi` `1.6.3-cn` 校园生态能力，扩展为仅 5 项最小权限（无 `VIBRATE`、零启动权限弹窗）且由 CI 自动输出标准版与国内版双 APK 的统一版。具体包体大小与 `SHA-256` 见每次 `android-latest` Release 自动构建输出。

| 客户端版本 | `versionCode` | 对应主线阶段 | 核心升级点 | 关键代码 / 机制 |
|---|---|---|---|---|
| **`v1.0.0`** | `100` | Wave 4 初始原型 | 建立零第三方依赖 Android Gradle 最小 WebView 壳（`com.sjtu.wananxiaoji`，`minSdk 24` / `targetSdk 34`），锁定 `sjtu-sleep-app.vercel.app/sleep?client=android-apk`，开启 Cookie 与 `localStorage` 持久化及后台 `CookieManager.flush()` 自动落盘，权限严格收口到 `INTERNET` + `ACCESS_NETWORK_STATE`。 | `android-app/app/build.gradle`<br>`AndroidManifest.xml`<br>`MainActivity.java` |
| **`v1.1.0`** | `101` | Wave 4 图标与断网兜底 | 新增纯 XML 矢量应用图标（同时兼容 Android 7.0 兜底与 Android 8.0+ 自适应圆角图标，仓库零二进制 PNG）；补齐暖米白状态栏安全区、`.ics` / `bark://` / `ntfy://` / `mailto:` 外链安全拉起防闪退；内置暖色离线安抚页与完整 15 秒 `4-4-7` 慢呼吸节拍。 | `ic_launcher_*.xml`<br>`styles.xml`<br>`MainActivity.java`（`OFFLINE_HTML`） |
| **`v1.2.0`** | `102` | Wave 4 双通道分发与 CI | 接入 GitHub Actions 云端自动编译、签名（`ephemeral-trial` 或固定 `ANDROID_KEYSTORE_*` Secrets）、`zipalign` / `apksigner` 校验、`SHA-256` 生成与 `android-latest` 自动发布；打通 Web 端 `/api/sleep-app/android-apk`（`302` 直链 + `?meta=1` 元数据）、`AndroidInstallSheet` 一站式引导页与动态 PNG 图标/`sleep-sw.js`。 | `.github/workflows/build-android-apk.yml`<br>`android-release.ts`<br>`AndroidInstallSheet.tsx`<br>`web/public/sleep-sw.js` |
| **`v1.3.0`** | `103` | Wave 5-6 触感与原生交互 | 注入 `WananNativeBridge`（`window.WananNative`，带域名校验并在 `onDestroy()` 安全移除）：零权限 `hapticTick(kind)` 系统微震（`45ms` 去重）、`setTheme(isNight)` 日夜状态栏联动、智能边缘返回（`__wananHandleBack()` -> `canGoBack()` -> `1800ms` 双击退出）。 | `MainActivity.java`<br>`web/src/lib/sleep-app/haptics.ts`<br>`SleepAppShell.tsx` |
| `1.4.0-cn`（实验分支） | - | 同学实验参考 | 率先验证内置离线 SPA（`appassets.androidplatform.net`）+ 本地 API、SSRF 防护 `NativeHttp`、硬件 `AndroidKeyStore` AES-GCM `SecureStore`、坚果云 WebDAV、小米睡眠同步与 `ACTION_CREATE_DOCUMENT` 保存；随后修复 3 处缺陷合入 `v1.5.0`。 | 能力吸收并修复合入 `v1.5.0` |
| **`v1.5.0`** | `105` | Wave 8 `#33 v3.3.0`（Wave 8.1 复审 `96/100 strong`） | **国内离线优先统一版**：升级至 Android 8.0 (API 26)+，内置最新离线 SPA + 本地 API（飞行模式直进不误踢离线页）；接入 SSRF 防护 `NativeHttp`、硬件 `AndroidKeyStore` AES-GCM `SecureStore`、坚果云 WebDAV（固定 HTTPS 路径 `/dav/wanan-xiaoji-state-v1.json`）、小米睡眠 `05:00` 周期 15 分钟节流同步与 `ACTION_CREATE_DOCUMENT` 原生导出；修复无 `Buffer` 中文 `ntfy` 编码并完整保留 Wave 5-6 原生触感与系统栏同步。 | `android-app/`<br>`web/src/sleep-apk/`<br>详见 [21 第 8 章](./21-wanan-xiaoji-iteration-chronicle.md) |
| `1.6.3-cn`（`yule-shi`） | - | 协作贡献（`db5076227b`） | 协作同学 `yule-shi` 在 `android-cn/` 率先实现交大只读校园接入（Study@SJTU 早八课表与考试、体育场馆预约、超星学习通）、本机通知提醒、`ImportReview` 导入核对门禁、互斥分区待办与 4x2 桌面日程小部件。 | 全面融合加固并统一进 `v1.7.0`；见 [android-cn/README.md](../android-cn/README.md) |
| **`v1.7.0`** | **`110`** | **Wave 9 `#34 v3.4.0` 校园生态统一双包版（当前版）** | 1) **双包 CI 自动编译（“两个都有”）**：同步发布标准版 `wanan-xiaoji.apk`（`com.sjtu.wananxiaoji`）与国内版 `wanan-xiaoji-cn.apk`（`com.sjtu.wananxiaoji.cn`，无缝承接 `1.6.x-cn`），Web 代理支持 `?edition=cn`，CI 支持可选 `CN_ANDROID_KEYSTORE_BASE64` 与 JVM 单元测试 `Wave9UnitTest.java`；<br>2) **4 重睡眠心理学防打扰提醒**：`05:00` 周期已完成跳过、`consecutiveIgnoredDays >= 2` 静默退避跳过、`park_ddl` 认知卸载跳过、**`Night Quiet Guard`** 将 `22:30 - 07:29` 的 DDL 闹钟（如 `23:59`）自动前移到 `20:00`；<br>3) **真实校园信号进 Bandit 且 100% 零 PII**：`ImportReview` 核对后仅将 `hasEarlyClassTomorrow` 与 `verifiedExamDue7dCnt` 喂入 Stage 1 Bandit，标题与地点绝不出本机；<br>4) **统一暖色 / 暗夜原生界面**：校园/提醒/4x2 小部件全部收入 `SettingsSheet`（告别割裂原生 `AlertDialog`），`CampusLoginActivity` 适配日夜暖色主题；<br>5) **安全纵深加固与 5 项最小权限**：仅 `INTERNET`、`ACCESS_NETWORK_STATE`、`POST_NOTIFICATIONS`、`SCHEDULE_EXACT_ALARM`、`RECEIVE_BOOT_COMPLETED`（**无 `VIBRATE`、零启动弹窗**），`CampusHttp` 域名白名单 + DNS 公网 IP SSRF 防护、登录页零 `JavascriptInterface`、`allowBackup=false`、`usesCleartextTraffic=false`。 | `android-app/`<br>`.github/workflows/build-android-apk.yml`<br>`android-cn/README.md`<br>详见 [21 第 9 章](./21-wanan-xiaoji-iteration-chronicle.md) |

> 更多 Web 端同步迭代脉络见 [21-wanan-xiaoji-iteration-chronicle.md](./21-wanan-xiaoji-iteration-chronicle.md) 与 [TEAM_PROGRESS_OVERVIEW.md](./TEAM_PROGRESS_OVERVIEW.md)。
