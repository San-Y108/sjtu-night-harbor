# 晚安小记 Android 试用版分发与安装指南

本指南面向参与上海交通大学「晚安小记」早睡陪伴试用的安卓同学，以及负责分发安装包的维护同学。

## 1. 一句话了解这个安装包

- **应用名称**：晚安小记
- **应用包名**：`com.sjtu.wananxiaoji`（与旧版保持一致）
- **当前版本**：**`1.5.0` (`versionCode 105`)** —— 国内离线优先统一版（对应主线 `#33 v3.3.0` / Wave 8）
- **安装包文件名**：`wanan-xiaoji.apk`（内置最新 React / Wave 7 离线 SPA 与本地 API 引擎；因完整打包了离线前端，体积高于早期约 25-29 KB 的纯在线壳，具体大小与 `SHA-256` 以 `android-latest` Release 当次自动构建说明为准）
- **系统要求**：**Android 8.0 (API 26) 及以上**（兼容 Android 8 至 Android 15；Android 7.x 老机型可直接用浏览器打开网页版/PWA）
- **离线优先架构**：应用内置离线 SPA（经 `https://appassets.androidplatform.net/` 同源加载）+ 本地 API 引擎，**免翻墙、宿舍夜间断网、飞行模式下也能直接打开并完整使用全部核心功能**，不再受国内 `vercel.app` 网络波动影响（仅坚果云备份、小米云端睡眠同步或 Canvas 订阅刷新时需要联网）。
- **网页备选入口**：`https://sjtu-sleep-app.vercel.app/sleep`（iOS / 电脑通用；一键引导页 `?install=android`）
- **隐私与权限**：**仅申请 `INTERNET`（联网）与 `ACCESS_NETWORK_STATE`（检查网络状态）两项最小权限**。**不申请**通讯录、定位、相机、麦克风、相册、短信、通话记录、`VIBRATE` 或传统外部存储读写权限（导出文件通过系统原生文件选择器 `ACTION_CREATE_DOCUMENT` 完成，只写入你亲手选定的那个文件）。
- **异常兜底**：飞行模式或宿舍断网时**直接正常进入完整应用**，不会被误踢到离线页；仅在极端资源加载异常时才回退内置暖色 `4-4-7` 慢呼吸兜底页。

---

## 2. 如何获取安装包

1. **GitHub Releases 直链下载（推荐）**
   - 公开仓库最新发布页：`https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest`（如从其他镜像或私有仓库分发，请打开对应仓库的 `Releases -> android-latest`）
   - 直链文件：`https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk`
   - 如果所在网络打开 GitHub 较慢，也可以请项目发起同学把同一份 `wanan-xiaoji.apk` 直接发到微信群或 QQ 群（微信传 APK 时文件名后缀可能会变成 `.apk.1`，建议用手机自带「文件管理」重命名回 `.apk` 再点击安装，或直接用 QQ 发送）。
2. **一键引导页与免安装网页备选（PWA）**
   - 推荐分享给同学的一站式安装引导页：`https://sjtu-sleep-app.vercel.app/sleep?install=android`（自动提供 APK 下载入口与桌面快捷方式引导）。
   - 如果所在校园网/移动网络访问 `vercel.app` 较慢，安卓同学（Android 8.0+）**优先直接下载安装 `v1.5.0` 的 `wanan-xiaoji.apk`**（或请组员通过 QQ/微信群发安装包），装好后日常使用完全免翻墙、离线直开。
   - iOS、电脑端或 Android 7.x 老机型可直接用 Safari / Chrome / Edge 打开 `https://sjtu-sleep-app.vercel.app/sleep`，在浏览器菜单选择「添加到主屏幕」，即可零安装使用。
3. **校对文件完整性（可选）**
   - Release 页面会同时公布当次构建的 `SHA-256` 校验值，电脑端可用 `sha256sum wanan-xiaoji.apk`（macOS 用 `shasum -a 256 wanan-xiaoji.apk`）核对一致后再安装。

---

## 3. 各品牌安卓手机安装步骤

由于这是校园内测自签名 APK，**尚未上架国内各大商业应用商店**，系统在安装时提示「未备案 / 未经安全检测 / 未知来源」属于正常现象，请根据手机品牌按下面步骤放行即可：

### 小米 / 红米（MIUI / HyperOS）

1. 在浏览器或文件管理中点击 `wanan-xiaoji.apk`。
2. 如提示「安全守护已拦截」或「不允许安装未知应用」：
   - 首次安装时，按弹窗进入「授权本次安装」或「设置 -> 隐私保护 -> 保护隐私 -> 特殊权限设置 -> 安装未知应用」，打开当前浏览器/文件管理的开关。
   - 若 HyperOS 弹出**增强防护 / 安全守护**，点右上角或弹窗中的「了解风险」或「继续安装」，部分机型需要先在「手机管家 -> 应用管理 / 安装拦截 -> 暂时关闭纯净模式或单次授权」。
3. 安装页如出现「已通过权限核查」，可点开查看权限列表，确认仅有网络权限后点击「继续安装」。

### 华为 / 荣耀（HarmonyOS / EMUI / MagicOS）

1. 点击 `wanan-xiaoji.apk` 后，如提示**纯净模式 / 增强防护**限制外部来源应用：
   - **华为 HarmonyOS**：打开「设置 -> 系统和更新 -> 纯净模式 -> 增强防护」，临时关闭增强防护（或按安装界面提示输入锁屏密码选择「了解风险并继续安装」）。
   - **荣耀 MagicOS**：打开「设置 -> 安全 -> 更多安全设置 -> 外部来源应用下载」，允许当前下载工具安装。
2. 如系统弹出「未在应用市场收录，是否继续」风险卡片，勾选「已了解此应用未经检测，仍继续安装」，输入锁屏密码完成安装。
3. 安装完成后，**建议顺手重新开启纯净模式**，日常使用「晚安小记」不受任何影响。

### OPPO / 一加 / 真我 realme（ColorOS / realme UI）

1. 用系统浏览器或「文件管理」点击 `wanan-xiaoji.apk`（如在微信中打开，建议点右上角选择「在浏览器中打开」下载）。
2. 弹窗提示「安全扫描 / 未知来源风险」时：
   - 点击「继续安装」或先点「授权单次安装」（部分版本需要验证锁屏密码或 OPPO 账号密码）。
   - 若出现「官方推荐替代应用」按钮，**不要点大号下载按钮**，选择下方小字「继续安装原文件 / 仍要安装」。

### vivo / iQOO（OriginOS / Funtouch OS）

1. 在「文件管理 -> 下载」中找到 `wanan-xiaoji.apk` 并点击。
2. 如提示「高风险 / 未知来源」，点击「了解风险」或进入「设置 -> 安全与隐私 -> 更多安全设置 -> 应用安装 -> 安装未知应用」，放行当前浏览器或文件管理。
3. 在安装确认页输入 vivo 账号密码或锁屏密码后，点击「继续安装」。
4. 若安装完成后系统提示移入管控或限制后台联网，请选择「忽略 / 允许正常联网」。

---

## 4. `v1.5.0` 离线优先、云同步与常用功能指南

### 4.1 免翻墙 / 宿舍断网 / 飞行模式离线可用

- `v1.5.0` 已把最新 React / Wave 7 前端完整打入安装包，运行时通过本地 `https://appassets.androidplatform.net/` 与本地 API 引擎直接读写本机数据。
- **全程断网也能用的功能**：4 时段轻陪伴、凌晨 `05:00` 睡眠切日、跨夜「明早小确幸胶囊」、挂心 DDL 暂存明早、20 分钟纯玩留白持久化倒计时、完整 15 秒 `4-4-7` 慢呼吸、零红格三态月历、晨起 1 秒体感与 6 晚对照账本、Stage 1 在线选臂与静默退避、以及匿名科研 JSON 导出。
- 飞行模式或宿舍夜间断网时打开 App，会**直接进入完整应用**，不会被踢到离线报错页。

### 4.2 坚果云 WebDAV 备份与换机步骤（可选）

如果担心卸载重装、清理手机或换新机丢失本地睡眠记录，可以用自己的坚果云账号开启**冲突安全同步**（完全可选，不绑也能正常离线使用）：

1. **在坚果云生成独立「应用密码」**（切勿直接填写坚果云登录主密码）：
   - 登录坚果云网页版（`https://www.jianguoyun.com`），进入「账户信息 -> 安全选项 -> 第三方应用管理」。
   - 点击「添加应用」，备注填 `晚安小记`（或任意易记名称），点击「生成密码」并复制保存这串应用密码。
2. **在「晚安小记」内绑定 WebDAV**：
   - 打开「晚安小记 -> 设置 -> 手机离线保存与同步（安卓端） -> 坚果云同步与换机」。
   - 弹出框仅需填写「**坚果云注册邮箱**」和「**坚果云第三方应用密码**」**2 个输入框**（无需手动填 WebDAV 地址或路径，应用已内置固定加密路径 `/dav/wanan-xiaoji-state-v1.json`，域名固定为 `https://dav.jianguoyun.com`）。
   - 点击「连接并同步」（已连接后为「保存并同步」）；同步采用**冲突安全策略**，不会因为多端同时打开而粗暴覆盖历史记录。
3. **换机 / 卸载重装恢复步骤**：
   - 在**旧手机**（或卸载前）先打开「设置 -> 手机离线保存与同步（安卓端） -> 坚果云同步与换机」点一次「保存并同步」，确认提示同步成功（也可顺手导出一次 JSON 留底）。
   - 在**新手机**（或重装后）安装新版 `wanan-xiaoji.apk`，进入「设置 -> 手机离线保存与同步（安卓端） -> 坚果云同步与换机」，填入同一组「坚果云注册邮箱」与「坚果云第三方应用密码」，点击「连接并同步」即可接回原有日历、胶囊与偏好设置。

### 4.3 小米运动健康云端睡眠自动同步步骤（可选）

戴小米手环 / 小米手表的同学可以按需开启云端睡眠同步（不戴手环或不想绑定也完全不影响日常使用）：

1. 先确认手环/手表数据已正常同步到手机上的「小米运动健康」App，且云端同步处于开启状态。
2. 打开「晚安小记 -> 设置 -> 手机离线保存与同步（安卓端） -> 小米睡眠自动同步」。**本应用不获取也不保存小米账号密码**；阅读弹窗说明后点击「前往小米官方确认」，应用会跳转系统浏览器打开小米官方页面（`account.xiaomi.com`）确认本人登录，确认后切回晚安小记即可自动完成连接与首次同步。
3. 开启后，应用会在**回到 App 或网络恢复时每 15 分钟最多静默同步一次**（不常驻后台轮询；也可随时在「小米睡眠自动同步」弹窗中点击「立即同步」手动触发，或点击「断开连接」清除本机凭据）。
4. **自动对齐凌晨 `05:00` 睡眠周期**：拉取到的睡眠记录会统一按上海时间（`Asia/Shanghai`）凌晨 `05:00` 切日归属——就算 `01:30` 才入睡，也会稳稳记在“昨晚”那一格，不会错位到第二天。

### 4.4 本机硬件加密与隐私安全说明

- **硬件级 `AndroidKeyStore` AES-GCM 加密**：你填写的坚果云第三方应用密码，以及小米官方页面确认后生成的本机续期凭据（**本应用不获取也不保存小米账号密码**），全部由系统 **`AndroidKeyStore`** 硬件托管密钥、采用 **AES-GCM** 认证加密后保存在本机 **`SecureStore`** 中。
- **零明文、零上传项目服务器**：凭据不会明文落盘在普通网页缓存里，不会发送到项目组任何服务器，也**绝不会**出现在匿名科研导出 JSON 文件中。
- **SSRF 防护 `NativeHttp`**：所有外部同步请求均经原生 `NativeHttp` 代理执行，内置严格协议/域名与内网地址段拦截（SSRF 防护），防止任意 URL 探测局域网或本机敏感端口。
- **随时一键撤回**：不需要云同步时，可在设置页随时清除已保存凭据；也可以直接在坚果云后台删掉对应「应用密码」；卸载应用后本机加密存储与密钥会随应用数据一并清理。

### 4.5 一键系统文件选择器导出匿名科研 JSON

参与 7 天校园试用或想自留脱敏轨迹时，全程无需给 App 授予全盘存储权限：

1. 打开「晚安小记」，点右上角 **「设置」**，滑到底部。
2. 点击 **`导出匿名科研试用数据包（不含昵称与待办文字）`**。
3. **安卓端优先调起系统文件保存器保存 JSON；若系统保存不可用则自动回退到剪贴板复制**（离线状态同样可以生成）。调起 Android 原生 **`ACTION_CREATE_DOCUMENT`** 后默认命名为 `wanan-stage2-anon-<userHash>.json`，选一个你方便找到的目录（例如「下载 / Download」或「文档」）点「保存」即可。
4. 导出严格遵循 `wanan-stage2-anon-v1` 白名单，已剥离昵称、推送地址、坚果云/小米凭据、待办标题与一切自由文本。

### 4.6 日常交互与升级小贴士

- **闹钟与外部提醒怎么用？**
  - 在应用内导出 `.ics` 睡前日历闹钟时，可通过系统原生保存器保存或交给日历应用导入。
  - 点击 `bark://`、`ntfy://` 或 `mailto:` 链接时，会自动拉起对应工具；如果手机尚未安装该工具，会弹出温和提示而不会闪退。
- **原生微震触感反馈（零额外权限）**
  - 点击打卡、切换选项或完成睡前小动作时，应用通过系统 `View.performHapticFeedback` 提供轻柔微震反馈，**不新增 `VIBRATE` 或任何额外权限**，并尊重手机系统触感开关（在系统设置中关闭触感震动时会自动静音）。
- **日夜模式状态栏自动联动**
  - 当页面在日间与夜间模式间切换时，顶部状态栏、底部导航栏背景色与图标亮暗会自动同步（日间暖纸白配深色图标，夜间柔黑配浅色图标），关灯睡前使用不刺眼。
- **边缘返回手势与防误触双击退出**
  - 按系统返回键或曲面屏侧滑返回时，会优先关闭当前打开的抽屉/弹窗或退回「今晚」页（并附轻触感提示）；若无弹窗且处于子页面则返回上一页。
  - 回到主页面（或处于异常兜底页）后，首次按返回会提示「再按一次退出晚安小记」，1.8 秒内再次按返回才会退出，避免左右滑页误触直接退出应用。
- **从 `v1.3.0` 升级或提示“签名不一致，无法覆盖安装”**
  - 若旧版使用云端临时试用签名（`ephemeral-trial`），每次新构建的签名证书不同，请先备份/导出记录（`v1.3.0` 的在线壳记录保存在 `vercel.app` 站点下，也可通过浏览器继续访问），卸载旧版「晚安小记」后再安装 `v1.5.0` 的 `wanan-xiaoji.apk`。
  - 后续若配置了固定签名 Secret，即可直接覆盖升级。

---

## 5. 给维护同学：云端自动编译与固定签名配置

仓库已内置统一自动化工作流 `.github/workflows/build-android-apk.yml`，无需在本地电脑安装 Android Studio 或提交任何二进制 APK：

1. **自动触发与统一离线打包**：推送到 `main` 分支且改动涉及 `android-app/**`、`web/**` 或 `.github/workflows/build-android-apk.yml` 时，CI 会自动：
   - 编译最新 React / Wave 7 前端离线 SPA 产物并嵌入 `android-app` 静态资源；
   - 使用 `JDK 17 + Gradle` 构建 Release APK（`v1.5.0`, `versionCode 105`, `minSdk 26`, 包名保持 `com.sjtu.wananxiaoji`）；
   - 执行 `zipalign` 对齐、签名、`apksigner` 校验与 `SHA-256` 计算，并自动更新 `android-latest` Release 下的 `wanan-xiaoji.apk`。
2. **手动触发**：进入 GitHub 仓库的 `Actions -> Build Android APK -> Run workflow`，点击即可随时产出最新 `wanan-xiaoji.apk`（同时上传 30 天有效期的 Workflow Artifact）。
3. **升级为固定签名（推荐给多轮内测）**：
   - 本地生成一次发布密钥（切勿提交到 Git 仓库）：
     ```bash
     keytool -genkeypair -v -keystore wanan-release.keystore -storetype PKCS12 \
       -keyalg RSA -keysize 2048 -validity 10000 -alias wananxiaoji
     base64 -i wanan-release.keystore | pbcopy
     ```
   - 在 GitHub 仓库 `Settings -> Secrets and variables -> Actions` 添加以下 Secret：
     - `ANDROID_KEYSTORE_BASE64`（必填，上面生成的 base64 字符串）
     - `ANDROID_KEYSTORE_PASS`（密钥库密码）
     - `ANDROID_KEY_ALIAS`（默认 `wananxiaoji`）
     - `ANDROID_KEY_PASS`（私钥密码，与密钥库一致可填相同值）
   - 配置完成后，后续所有新版 APK 都使用同一把签名证书，同学可以直接覆盖升级而无需卸载重装。

---

## 6. 转发给微信群的邀请话术模板

```text
大家好！这是我们给交大同学做的早睡陪伴小工具「晚安小记」(v1.5.0 安卓国内离线优先版，需 Android 8.0+)。
免翻墙，宿舍断网或开飞行模式也能直接打开用！没有红格打卡羞辱，凌晨 05:00 才切日，赶 DDL 晚睡也不会清零；没完成睡前小动作只会温和提示“我们又积累了一次经验”。

安装方式：
1. 下载 wanan-xiaoji.apk（仅申请 2 项联网权限，不碰定位/相册/通讯录/全盘存储；可选坚果云备份与小米手环睡眠自动同步，回到 App 或网络恢复时每 15 分钟最多静默同步一次，不保存小米账号密码，凭据本机硬件加密）
   https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest
   （若打开 GitHub 较慢，直接点群文件安装包；微信传文件后缀变 .apk.1 时改回 .apk 即可）
2. 小米/华为/OPPO/vivo 提示「未知来源/未上架」属于校园自签名内测的正常提醒，点「继续安装」即可。
3. 苹果手机或 Android 7.x 老机型可直接浏览器打开免安装使用：
   https://sjtu-sleep-app.vercel.app/sleep
```

---

## 7. 安卓客户端迭代记录（`v1.0.0` -> `v1.5.0`）

> 说明：全周期始终只申请 `INTERNET` 与 `ACCESS_NETWORK_STATE` 两项最小权限，包名始终保持 `com.sjtu.wananxiaoji`。`v1.0.0 - v1.3.0` 为纯在线 WebView 轻量壳（约 25-29 KB，依赖 `vercel.app`）；`v1.5.0` 升级为内置离线 SPA 的国内离线优先统一版（最低系统要求升至 Android 8.0 / API 26），具体包体大小与 `SHA-256` 见每次 `android-latest` Release 自动构建输出。

| 客户端版本 | `versionCode` | 对应主线阶段 | 核心升级点 | 关键代码 / 机制 |
|---|---|---|---|---|
| **`v1.0.0`** | `100` | Wave 4 初始原型 | 建立零第三方依赖 Android Gradle 最小 WebView 壳（`com.sjtu.wananxiaoji`，`minSdk 24` / `targetSdk 34`），锁定 `sjtu-sleep-app.vercel.app/sleep?client=android-apk`，开启 Cookie 与 `localStorage` 持久化及后台 `CookieManager.flush()` 自动落盘，权限严格收口到 `INTERNET` + `ACCESS_NETWORK_STATE`。 | `android-app/app/build.gradle`<br>`android-app/app/src/main/AndroidManifest.xml`<br>`MainActivity.java` |
| **`v1.1.0`** | `101` | Wave 4 图标与断网兜底 | 新增纯 XML 矢量应用图标（同时兼容 Android 7.0 兜底与 Android 8.0+ 自适应圆角图标，仓库零二进制 PNG）；补齐暖米白状态栏安全区、`.ics` / `bark://` / `ntfy://` / `mailto:` 外链安全拉起防闪退；内置暖色离线安抚页与完整 15 秒 `4-4-7` 慢呼吸节拍。 | `ic_launcher_*.xml`<br>`styles.xml`<br>`MainActivity.java`（`OFFLINE_HTML`） |
| **`v1.2.0`** | `102` | Wave 4 双通道分发与 CI | 接入 GitHub Actions 云端自动编译、签名（`ephemeral-trial` 或固定 `ANDROID_KEYSTORE_*` Secrets）、`zipalign` / `apksigner` 校验、`SHA-256` 生成与 `android-latest` 自动发布；打通 Web 端 `/api/sleep-app/android-apk`（`302` 直链 + `?meta=1` 元数据）、`AndroidInstallSheet` 一站式引导页与动态 PNG 图标/`sleep-sw.js`。 | `.github/workflows/build-android-apk.yml`<br>`android-release.ts`<br>`AndroidInstallSheet.tsx`<br>`web/public/sleep-sw.js` |
| **`v1.3.0`** | `103` | Wave 5-6 触感与原生交互 | 注入 `WananNativeBridge`（`window.WananNative`，带域名校验并在 `onDestroy()` 安全移除）：零权限 `hapticTick(kind)` 系统微震（`45ms` 去重）、`setTheme(isNight)` 日夜状态栏联动、智能边缘返回（`__wananHandleBack()` -> `canGoBack()` -> `1800ms` 双击退出）。 | `MainActivity.java`<br>`web/src/lib/sleep-app/haptics.ts`<br>`SleepAppShell.tsx` |
| `1.4.0-cn`（同学实验思路） | - | 同学分支参考（未直接发布） | 率先验证内置离线 SPA（`appassets.androidplatform.net`）+ 本地 API、SSRF 防护 `NativeHttp`、硬件 `AndroidKeyStore` AES-GCM `SecureStore`、坚果云 WebDAV 冲突安全同步、小米运动健康云端睡眠 15 分钟自动同步与 `ACTION_CREATE_DOCUMENT` 保存；但实测存在 3 处缺陷（飞行模式误踢离线页、小米日期未对齐 `05:00` 且缺 Wave 7 导出与 `.json` 保存、缺 Wave 5-6 微震/系统栏/返回键与 1 处 `U+00B7`）。 | 能力吸收并修复合入 `v1.5.0` |
| **`v1.5.0`** | **`105`** | **Wave 8 `#33 v3.3.0` 国内离线优先统一版（当前版）** | 1) **最低系统 Android 8.0 (API 26)+**，包名保持 `com.sjtu.wananxiaoji`，仍仅申请 `INTERNET` + `ACCESS_NETWORK_STATE`；<br>2) **离线优先**：内置最新 React / Wave 7 离线 SPA（`appassets.androidplatform.net`）+ 本地 API 引擎，彻底摆脱国内 `vercel.app` 波动，**修复飞行模式/宿舍断网被误踢到离线页**；<br>3) **安全同步**：SSRF 防护 `NativeHttp` + 硬件 `AndroidKeyStore` AES-GCM `SecureStore` + 坚果云 WebDAV 冲突安全同步（内置固定路径 `/dav/wanan-xiaoji-state-v1.json`）+ 小米运动健康云端睡眠同步（官方浏览器确认、不保存账号密码，**回到 App 或网络恢复时每 15 分钟最多静默同步一次，已对齐 `05:00` `Asia/Shanghai` 周期**）；<br>4) **原生导出与完整手感**：补齐 Wave 7 `wanan-stage2-anon-v1` 匿名科研导出与 **`ACTION_CREATE_DOCUMENT`** 原生 `.json` 保存（系统保存不可用时自动回退剪贴板复制）；合回 Wave 5-6 零权限微震、昼夜系统栏同步、智能返回键并清零 `U+00B7`；<br>5) **统一 CI**：`.github/workflows/build-android-apk.yml` 自动编译离线 SPA 并签发 `wanan-xiaoji.apk`。 | `android-app/`<br>`.github/workflows/build-android-apk.yml`<br>详见 [21 第 8 章](./21-wanan-xiaoji-iteration-chronicle.md) |

> 更多 Web 端同步迭代脉络见 [21-wanan-xiaoji-iteration-chronicle.md](./21-wanan-xiaoji-iteration-chronicle.md) 与 [TEAM_PROGRESS_OVERVIEW.md](./TEAM_PROGRESS_OVERVIEW.md)。
