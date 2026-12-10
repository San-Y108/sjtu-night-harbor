export const ANDROID_APK_META = {
  appName: "晚安小记",
  packageId: "com.sjtu.wananxiaoji",
  version: "1.7.0",
  versionCode: 110,
  minAndroidVersion: "Android 8.0+",
  apkDirectUrl:
    "https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk",
  cnPackageId: "com.sjtu.wananxiaoji.cn",
  cnApkDirectUrl:
    "https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji-cn.apk",
  cnProxyDownloadPath: "/api/sleep-app/android-apk?edition=cn",
  releasePageUrl:
    "https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest",
  shareInstallUrl: "https://sjtu-sleep-app.vercel.app/sleep?install=android",
} as const;

export const ANDROID_SHARE_COPY = [
  "最近在用交大同学做的极简早睡小工具「晚安小记」v1.7.0，没有断签焦虑也没有红格压力，睡前还有 4-4-7 慢呼吸陪伴。",
  "安卓版国内免翻墙离线可用，支持交大早八课表、考试与场馆预约只读核对、本机定时提醒免打扰、桌面 4x2 日程小部件，以及可选坚果云换机加密同步与小米运动健康睡眠同步：",
  ANDROID_APK_META.shareInstallUrl,
].join("\n");
