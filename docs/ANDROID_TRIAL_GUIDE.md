# 晚安小记 Android 试用版分发与安装指南

本指南面向参与上海交通大学「晚安小记」早睡陪伴试用的安卓同学，以及负责分发安装包的维护同学。

## 1. 一句话了解这个安装包

- **应用名称**：晚安小记
- **应用包名**：`com.sjtu.wananxiaoji`
- **当前版本**：`1.3.0` (`versionCode 103`)
- **安装包文件名**：`wanan-xiaoji.apk`（零外部第三方库，体积通常在 500 KB 以内）
- **系统要求**：Android 7.0 (API 24) 及以上（兼容 Android 7 至 Android 15）
- **在线入口**：`https://sjtu-sleep-app.vercel.app/sleep?client=android-apk`
- **隐私与权限**：仅申请 `INTERNET`（联网）与 `ACCESS_NETWORK_STATE`（检查断网状态）两项最小权限。**不申请**通讯录、定位、相机、麦克风、相册、短信、通话记录或本地存储权限。
- **断网兜底**：宿舍断网或飞行模式下打开，不会出现黑屏报错，会自动显示暖色离线安抚页，内置完整 15 秒 `4-4-7` 慢呼吸节拍与重试按钮。

---

## 2. 如何获取安装包

1. **GitHub Releases 直链下载（推荐）**
   - 公开仓库最新发布页：`https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest`（如从其他镜像或私有仓库分发，请打开对应仓库的 `Releases -> android-latest`）
   - 直链文件：`https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk`
   - 如果所在网络打开 GitHub 较慢，也可以请项目发起同学把同一份 `wanan-xiaoji.apk` 直接发到微信群或 QQ 群（微信传 APK 时文件名后缀可能会变成 `.apk.1`，建议用手机自带「文件管理」重命名回 `.apk` 再点击安装，或直接用 QQ 发送）。
2. **一键引导页与免安装网页备选（PWA）**
   - 推荐直接分享给同学的一站式安装引导页：`https://sjtu-sleep-app.vercel.app/sleep?install=android`（自动提供 APK 下载入口与桌面快捷方式引导）。
   - 任何时候也可以直接用 Chrome / Edge / 系统浏览器打开 `https://sjtu-sleep-app.vercel.app/sleep`，在浏览器菜单选择「添加到主屏幕」，即可零安装使用全部核心功能。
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

## 4. 常用功能小贴士

- **数据存档会丢吗？**
  - 应用开启了 Cookie、LocalStorage 与本地缓存持久化，切到后台会自动调用系统 `CookieManager.flush()` 落盘保存你的记录。
  - 如果你卸载了 App 或清除了应用数据，本地浏览器存档会一并清空；建议需要换机或重装前，在网页内做好记录备份。
- **闹钟与外部提醒怎么用？**
  - 在应用内点击 `.ics` 睡前日历闹钟下载（例如 `/api/sleep-app/push/alarm.ics`）时，会自动交给系统浏览器或日历应用导入。
  - 点击 `bark://`、`ntfy://` 或 `mailto:` 链接时，会自动拉起对应工具；如果手机尚未安装该工具，会弹出温和提示而不会闪退。
- **原生微震触感反馈（零额外权限）**
  - 点击打卡、切换选项或完成睡前小动作时，应用通过系统 `View.performHapticFeedback` 提供轻柔微震反馈，**不新增 `VIBRATE` 或任何额外权限**，并尊重手机系统触感开关（在系统设置中关闭触感震动时会自动静音）。
- **日夜模式状态栏自动联动**
  - 当页面在日间与夜间模式间切换时，顶部状态栏、底部导航栏背景色与图标亮暗会自动同步（日间暖纸白配深色图标，夜间柔黑配浅色图标），关灯睡前使用不刺眼。
- **边缘返回手势与防误触双击退出**
  - 按系统返回键或曲面屏侧滑返回时，会优先关闭当前打开的抽屉/弹窗或退回「今晚」页（并附轻触感提示）；若无弹窗且处于子页面则返回上一页。
  - 回到主页面（或处于离线慢呼吸页）后，首次按返回会提示「再按一次退出晚安小记」，1.8 秒内再次按返回才会退出，避免左右滑页误触直接退出应用。
- **如果提示“签名不一致，无法覆盖安装”**
  - 当云端构建使用临时试用签名（`ephemeral-trial`）时，每次新构建的签名证书不同。请先卸载手机上的旧版「晚安小记」，再安装新版 `wanan-xiaoji.apk`。

---

## 5. 给维护同学：云端自动编译与固定签名配置

仓库已内置 `.github/workflows/build-android-apk.yml`，无需在本地电脑安装 Android Studio 或提交任何二进制文件：

1. **自动触发**：推送到 `main` 分支且改动涉及 `android-app/**`、`web/**` 或 `.github/workflows/build-android-apk.yml` 时自动打包并更新 `android-latest` Release。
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
大家好！这是我们给交大同学做的早睡陪伴小工具「晚安小记」(v1.3.0 安卓试用版)。
没有红格打卡羞辱，凌晨 05:00 才切日，哪怕赶 DDL 晚睡也不会清零；如果没完成睡前小动作，也只会温和陪你复盘。

安装方式：
1. 下载 wanan-xiaoji.apk (不到 500KB，只有联网权限，不碰定位/相册/通讯录)
   https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest
2. 小米/华为/OPPO/vivo 提示「未知来源/未上架」属于校园自签名内测的正常提醒，点「继续安装」即可。
3. 不想装 APK 也可以直接浏览器打开免登录使用：
   https://sjtu-sleep-app.vercel.app/sleep
```

---

## 7. 安卓客户端迭代记录（`v1.0.0` -> `v1.3.0`）

> 说明：原生安卓工程（`android-app/`）采用零第三方 Maven 依赖设计（15 个纯 UTF-8 文本文件，云端实编译签名后的 `wanan-xiaoji.apk` 体积约 **25 KB**，远低于 500 KB 上限），全周期始终只申请 `INTERNET` 与 `ACCESS_NETWORK_STATE` 两项最小权限。下方 `v1.0.0` - `v1.2.0` 记录 Wave 4 内部成型与云端首发阶段的连续升级，当前统一对外版本为 `v1.3.0`（`versionCode 103`）。

| 客户端版本 | `versionCode` | 对应主线阶段 | 核心升级点 | 关键代码文件 |
|---|---|---|---|---|
| **`v1.0.0`** | `100` | Wave 4 初始原型 | 建立零第三方依赖 Android Gradle 最小 WebView 壳（`com.sjtu.wananxiaoji`，`minSdk 24` / `targetSdk 34`），锁定 `sjtu-sleep-app.vercel.app/sleep?client=android-apk`，开启 Cookie 与 `localStorage` 持久化及后台 `CookieManager.flush()` 自动落盘，权限严格收口到 `INTERNET` + `ACCESS_NETWORK_STATE`。 | `android-app/app/build.gradle`<br>`android-app/app/src/main/AndroidManifest.xml`<br>`android-app/app/src/main/java/com/sjtu/wananxiaoji/MainActivity.java` |
| **`v1.1.0`** | `101` | Wave 4 图标与断网兜底 | 新增纯 XML 矢量应用图标（同时兼容 Android 7.0 兜底与 Android 8.0+ 自适应圆角图标，仓库零二进制 PNG）；补齐暖米白状态栏安全区、`.ics` / `bark://` / `ntfy://` / `mailto:` 外链安全拉起防闪退；内置暖色离线安抚页与完整 15 秒 `4-4-7` 慢呼吸节拍。 | `android-app/app/src/main/res/drawable/ic_launcher_*.xml`<br>`android-app/app/src/main/res/mipmap-anydpi*/ic_launcher*.xml`<br>`android-app/app/src/main/res/values/styles.xml`<br>`MainActivity.java`（`OFFLINE_HTML`） |
| **`v1.2.0`** | `102` | Wave 4 双通道分发与 CI | 接入 GitHub Actions 云端自动编译、签名（`ephemeral-trial` 或固定 `ANDROID_KEYSTORE_*` Secrets）、`zipalign` / `apksigner` 校验、`SHA-256` 生成与 `android-latest` 自动发布；打通 Web 端 `/api/sleep-app/android-apk`（`302` 直链 + `?meta=1` 元数据）、`AndroidInstallSheet` 一站式引导页与动态 PNG 图标/`sleep-sw.js`。 | `.github/workflows/build-android-apk.yml`<br>`web/src/lib/sleep-app/android-release.ts`<br>`web/src/app/api/sleep-app/android-apk/route.ts`<br>`web/src/components/sleep-app/AndroidInstallSheet.tsx`<br>`web/public/sleep-sw.js` |
| **`v1.3.0`** | `103` | Wave 5-6 触感与原生交互（当前发布版） | 在 `MainActivity.java` 注入 `WananNativeBridge`（挂载为 `window.WananNative`，带域名白名单校验并在 `onDestroy()` 安全移除）：<br>1) **零权限系统微震** `hapticTick(kind)`：调用 `View.performHapticFeedback(..., 0)`（不新增 `VIBRATE` 权限，含 `45ms` `CLOCK_TICK` 去重防双震）；<br>2) **日夜状态栏联动** `setTheme(isNight)`：日间暖纸白 `0xFFFAF9F5` 配深色图标、夜间柔黑 `0xFF131519` 配浅色图标，兼容 API 24-35；<br>3) **智能边缘返回与防误触退出**：优先调 `window.__wananHandleBack()` 关闭抽屉或回「今晚」页，次选 `webView.canGoBack()`，首页与离线页 `1800ms` 双击提示退出；离线页按钮同步补齐 `:active scale(0.97)` 回弹与轻触感。 | `android-app/app/src/main/java/com/sjtu/wananxiaoji/MainActivity.java`<br>`android-app/app/build.gradle`<br>`web/src/lib/sleep-app/haptics.ts`<br>`web/src/components/sleep-app/SleepAppShell.tsx` |

> 更多 Web 端同步迭代脉络见 [21-wanan-xiaoji-iteration-chronicle.md](./21-wanan-xiaoji-iteration-chronicle.md) 与 [TEAM_PROGRESS_OVERVIEW.md](./TEAM_PROGRESS_OVERVIEW.md)。
