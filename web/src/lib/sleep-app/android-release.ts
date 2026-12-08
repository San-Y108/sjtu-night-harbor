export const ANDROID_APK_META = {
  appName: "晚安小记",
  packageId: "com.sjtu.wananxiaoji",
  version: "1.3.0",
  apkDirectUrl:
    "https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk",
  releasePageUrl:
    "https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest",
  shareInstallUrl: "https://sjtu-sleep-app.vercel.app/sleep?install=android",
} as const;

export const ANDROID_SHARE_COPY = [
  "最近在用交大同学做的极简早睡小工具「晚安小记」，没有断签焦虑也没有红格压力，能同步 Canvas 待办，睡前还有 4-4-7 慢呼吸陪伴。",
  "安卓直接点下面链接就能下轻量安装包（不到 1MB），或者 3 秒直接装到桌面试试：",
  ANDROID_APK_META.shareInstallUrl,
].join("\n");
