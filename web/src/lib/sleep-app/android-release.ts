export const ANDROID_APK_META = {
  appName: "晚安小记",
  packageId: "com.sjtu.wananxiaoji",
  version: "1.5.0",
  apkDirectUrl:
    "https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk",
  releasePageUrl:
    "https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest",
  shareInstallUrl: "https://sjtu-sleep-app.vercel.app/sleep?install=android",
} as const;

export const ANDROID_SHARE_COPY = [
  "最近在用交大同学做的极简早睡小工具「晚安小记」v1.5.0，没有断签焦虑也没有红格压力，睡前还有 4-4-7 慢呼吸陪伴。",
  "安卓版国内免翻墙、宿舍断网或飞行模式都能照常离线记录，仅需 2 项基础网络权限，可选坚果云换机加密同步与小米运动健康云端睡眠自动同步：",
  ANDROID_APK_META.shareInstallUrl,
].join("\n");
