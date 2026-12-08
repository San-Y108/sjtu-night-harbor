package com.sjtu.wananxiaoji;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

import javax.net.ssl.HttpsURLConnection;

/**
 * Manages optional Xiaomi Mi Fitness (miothealth) sleep synchronization.
 * Uses official Xiaomi browser confirmation; renewal tokens are hardware-encrypted
 * locally via Android Keystore and never uploaded to Jianguoyun or research exports.
 */
final class XiaomiConnection {

    interface Host {
        String readRecords();
        boolean compareAndSetRecords(String expectedPrev, String nextJson);
        boolean isNetworkAvailable();
        void onRecordsChanged();
        void onXiaomiSummaryChanged();
    }

    private static final String SECRET_KEY = "xiaomi";
    private static final String KEY_LAST_SYNC = "xiaomi-last-sync";
    private static final long AUTO_THROTTLE_MS = 15L * 60L * 1000L;
    private static final long INITIAL_LOOKBACK_DAYS = 30L;
    private static final long INCREMENTAL_LOOKBACK_DAYS = 14L;
    private static final int MAX_CAS_RETRIES = 6;

    private static final ZoneId SHANGHAI = ZoneId.of("Asia/Shanghai");
    private static final DateTimeFormatter TIME_FMT =
            DateTimeFormatter.ofPattern("MM-dd HH:mm", Locale.US);

    private final Activity activity;
    private final SecureStore secrets;
    private final SharedPreferences prefs;
    private final ExecutorService executor;
    private final CloudConnection cloud;
    private final Host host;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private final AtomicBoolean syncing = new AtomicBoolean(false);
    private final AtomicBoolean destroyed = new AtomicBoolean(false);
    private final AtomicReference<AtomicBoolean> loginCancelRef = new AtomicReference<>(null);
    private final AtomicReference<HttpsURLConnection> activePollConn = new AtomicReference<>(null);

    private volatile String activeLoginUrl = "";
    private volatile long lastAutoAttemptElapsedMs = 0L;
    private AlertDialog activeDialog;

    XiaomiConnection(
            Activity activity,
            SecureStore secrets,
            SharedPreferences prefs,
            ExecutorService executor,
            CloudConnection cloud,
            Host host) {
        this.activity = activity;
        this.secrets = secrets;
        this.prefs = prefs;
        this.executor = executor;
        this.cloud = cloud;
        this.host = host;
    }

    String summary() {
        return loadSession() != null
                ? "已连接小米睡眠自动同步"
                : "尚未连接小米运动健康";
    }

    void openDialog() {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                if (isActivityGone()) {
                    return;
                }
                dismissActiveDialog();

                if (loginCancelRef.get() != null) {
                    showWaitingDialog(activeLoginUrl);
                    return;
                }

                XiaomiWire.Session session = loadSession();
                if (session != null) {
                    showConnectedDialog(session);
                } else {
                    showConsentDialog();
                }
            }
        });
    }

    void startLogin() {
        if (destroyed.get()) {
            return;
        }
        if (!host.isNetworkAvailable()) {
            showToast("当前无网络，联网后再连接小米运动健康");
            return;
        }
        cancelLogin();

        final AtomicBoolean cancelled = new AtomicBoolean(false);
        loginCancelRef.set(cancelled);
        activeLoginUrl = "";
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                if (!cancelled.get() && !isActivityGone()) {
                    showWaitingDialog("");
                }
            }
        });

        Thread pollThread = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    XiaomiWire.LoginTicket ticket = XiaomiWire.startLogin();
                    if (cancelled.get() || destroyed.get()) {
                        return;
                    }
                    activeLoginUrl = ticket.loginUrl;
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            if (cancelled.get() || isActivityGone()) {
                                return;
                            }
                            showWaitingDialog(activeLoginUrl);
                            openBrowserForLogin(activeLoginUrl, cancelled);
                        }
                    });

                    XiaomiWire.Session session =
                            XiaomiWire.pollLogin(ticket, cancelled, activePollConn);
                    if (cancelled.get() || destroyed.get() || session == null) {
                        return;
                    }
                    if (!saveSession(session)) {
                        showToast("本机安全存储写入失败，请重试");
                        return;
                    }
                    loginCancelRef.compareAndSet(cancelled, null);
                    activeLoginUrl = "";
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            dismissActiveDialog();
                        }
                    });
                    host.onXiaomiSummaryChanged();
                    showToast("已连接小米运动健康，正在同步近期睡眠");
                    sync(true);
                } catch (IOException e) {
                    if (!cancelled.get() && !destroyed.get()) {
                        mainHandler.post(new Runnable() {
                            @Override
                            public void run() {
                                dismissActiveDialog();
                            }
                        });
                        showToast("小米账号确认未完成，请稍后重试");
                    }
                } catch (RuntimeException e) {
                    if (!cancelled.get() && !destroyed.get()) {
                        mainHandler.post(new Runnable() {
                            @Override
                            public void run() {
                                dismissActiveDialog();
                            }
                        });
                        showToast("小米连接过程遇到异常，请重试");
                    }
                } finally {
                    loginCancelRef.compareAndSet(cancelled, null);
                    activeLoginUrl = "";
                }
            }
        }, "wanan-xiaomi-login");
        pollThread.setDaemon(true);
        pollThread.start();
    }

    void cancelLogin() {
        AtomicBoolean prev = loginCancelRef.getAndSet(null);
        if (prev != null) {
            prev.set(true);
        }
        activeLoginUrl = "";
        final HttpsURLConnection conn = activePollConn.getAndSet(null);
        if (conn != null) {
            try {
                executor.execute(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            conn.disconnect();
                        } catch (RuntimeException ignored) {
                            // Ignore disconnect races
                        }
                    }
                });
            } catch (RuntimeException ignored) {
                // Executor may already be shutting down
            }
        }
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                dismissActiveDialog();
            }
        });
    }

    void sync(final boolean manual) {
        if (destroyed.get()) {
            return;
        }
        final XiaomiWire.Session session = loadSession();
        if (session == null) {
            if (manual) {
                showToast("尚未连接小米运动健康");
            }
            return;
        }
        if (!host.isNetworkAvailable()) {
            if (manual) {
                showToast("当前无网络，联网后将自动同步小米睡眠");
            }
            return;
        }
        if (!manual) {
            long nowElapsed = SystemClock.elapsedRealtime();
            if (lastAutoAttemptElapsedMs > 0L
                    && (nowElapsed - lastAutoAttemptElapsedMs) < AUTO_THROTTLE_MS) {
                return;
            }
            long nowWall = System.currentTimeMillis();
            long lastSyncWall = prefs.getLong(KEY_LAST_SYNC, 0L);
            if (lastSyncWall > 0L && nowWall >= lastSyncWall
                    && (nowWall - lastSyncWall) < AUTO_THROTTLE_MS) {
                return;
            }
            lastAutoAttemptElapsedMs = nowElapsed;
        }
        if (!syncing.compareAndSet(false, true)) {
            return;
        }
        try {
            executor.execute(new Runnable() {
                @Override
                public void run() {
                    try {
                        performSync(session, manual);
                    } catch (XiaomiWire.LoginExpired expired) {
                        secrets.remove(SECRET_KEY);
                        host.onXiaomiSummaryChanged();
                        if (manual) {
                            showToast("小米授权已过期，请重新前往官方页面确认");
                        }
                    } catch (IOException e) {
                        if (manual) {
                            showToast("小米睡眠同步失败，请稍后检查网络重试");
                        }
                    } catch (JSONException | RuntimeException e) {
                        if (manual) {
                            showToast("解析小米睡眠记录时出现异常，本机数据未受影响");
                        }
                    } finally {
                        syncing.set(false);
                    }
                }
            });
        } catch (RejectedExecutionException ignored) {
            syncing.set(false);
        }
    }

    void disconnect() {
        cancelLogin();
        secrets.remove(SECRET_KEY);
        prefs.edit().remove(KEY_LAST_SYNC).apply();
        lastAutoAttemptElapsedMs = 0L;
        host.onXiaomiSummaryChanged();
        showToast("已断开小米运动健康，已同步的本机睡眠记录已保留");
    }

    void destroy() {
        destroyed.set(true);
        cancelLogin();
        if (Looper.myLooper() == Looper.getMainLooper()) {
            dismissActiveDialog();
        }
    }

    private void performSync(XiaomiWire.Session initialSession, boolean manual)
            throws IOException, JSONException {
        long nowSec = System.currentTimeMillis() / 1000L;
        long lastSync = prefs.getLong(KEY_LAST_SYNC, 0L);
        long lookbackDays = lastSync > 0L ? INCREMENTAL_LOOKBACK_DAYS : INITIAL_LOOKBACK_DAYS;
        long startSec = nowSec - lookbackDays * 86_400L;
        long endSec = nowSec + 3600L;

        XiaomiWire.Session activeSession = initialSession;
        JSONArray rows;
        try {
            if (activeSession.serviceToken.isEmpty()) {
                throw new XiaomiWire.LoginExpired("No active serviceToken");
            }
            rows = XiaomiWire.fetchSleepDailyReport(activeSession, startSec, endSec);
        } catch (XiaomiWire.LoginExpired firstExpired) {
            XiaomiWire.Session renewed = XiaomiWire.renew(activeSession);
            if (!saveSession(renewed)) {
                throw new IOException("Unable to persist renewed Xiaomi session");
            }
            rows = XiaomiWire.fetchSleepDailyReport(renewed, startSec, endSec);
        }

        Map<String, JSONObject> nights = XiaomiSleep.normalize(rows);

        boolean updated = false;
        boolean syncCommitted = nights.isEmpty();
        if (!nights.isEmpty()) {
            for (int attempt = 0; attempt < MAX_CAS_RETRIES; attempt++) {
                String current = host.readRecords();
                if (current == null || current.trim().isEmpty()) {
                    break;
                }
                String merged = XiaomiSleep.merge(current, nights);
                if (merged.equals(current)) {
                    syncCommitted = true;
                    break;
                }
                if (host.compareAndSetRecords(current, merged)) {
                    updated = true;
                    syncCommitted = true;
                    break;
                }
            }
        }

        if (syncCommitted) {
            prefs.edit().putLong(KEY_LAST_SYNC, System.currentTimeMillis()).apply();
        }

        if (updated) {
            host.onRecordsChanged();
            cloud.queue();
        }

        if (manual) {
            if (nights.isEmpty()) {
                showToast("已连接小米运动健康，近期暂无新的夜间睡眠记录");
            } else if (updated) {
                showToast("已同步 " + nights.size() + " 晚小米夜间睡眠记录");
            } else if (syncCommitted) {
                showToast("小米睡眠已是最新（近期共 " + nights.size() + " 晚）");
            } else {
                showToast("本地记录正在更新，请稍后再试一次同步");
            }
        }
    }

    private void showConsentDialog() {
        String message = "连接后会跳转至小米官方浏览器确认页面 (account.xiaomi.com)，本应用不会获取或保存你的小米账号密码。\n\n"
                + "隐私与安全承诺：\n"
                + "1. 仅读取夜间睡眠起止时间与时长（中国大陆区 daily_report），按凌晨 05:00 睡眠周期归属，保留你填过的小动作与晨起体感。\n"
                + "2. 续期凭据仅通过 Android Keystore 硬件加密保存在本机，绝不上传坚果云，也不会包含在匿名科研导出 JSON 中。\n"
                + "3. 本功能为校园项目独立适配，可随时在此断开并清除本机凭据。";

        AlertDialog.Builder builder = new AlertDialog.Builder(activity)
                .setTitle("连接小米运动健康睡眠同步")
                .setMessage(message)
                .setPositiveButton("前往小米官方确认", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        startLogin();
                    }
                })
                .setNegativeButton("取消", null)
                .setOnDismissListener(dismissListener());

        activeDialog = builder.create();
        activeDialog.show();
    }

    private void showConnectedDialog(XiaomiWire.Session session) {
        long lastSync = prefs.getLong(KEY_LAST_SYNC, 0L);
        String lastLabel = lastSync > 0L
                ? Instant.ofEpochMilli(lastSync).atZone(SHANGHAI).format(TIME_FMT)
                : "尚未同步";
        String message = "状态：已连接小米睡眠自动同步\n"
                + "账号 ID：" + maskUserId(session.userId) + "\n"
                + "上次同步：" + lastLabel + "\n\n"
                + "回到 App 时每 15 分钟最多静默同步一次，按凌晨 05:00 切日合并，绝不覆盖你已记下的睡前动作与晨起体感。\n"
                + "续期凭据仅硬件加密存于本机，绝不上传坚果云或科研导出。";

        AlertDialog.Builder builder = new AlertDialog.Builder(activity)
                .setTitle("小米运动健康睡眠同步")
                .setMessage(message)
                .setPositiveButton("立即同步", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        sync(true);
                    }
                })
                .setNeutralButton("取消", null)
                .setNegativeButton("断开连接", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        disconnect();
                    }
                })
                .setOnDismissListener(dismissListener());

        activeDialog = builder.create();
        activeDialog.show();
    }

    private void showWaitingDialog(final String loginUrl) {
        if (isActivityGone()) {
            return;
        }
        dismissActiveDialog();
        String msg = loginUrl.isEmpty()
                ? "正在向小米官方申请浏览器确认链接，请稍候..."
                : "请在系统浏览器的小米官方页面完成登录确认，确认后切回晚安小记即可自动完成同步。";

        AlertDialog.Builder builder = new AlertDialog.Builder(activity)
                .setTitle("等待小米官方确认")
                .setMessage(msg)
                .setCancelable(false)
                .setNegativeButton("取消登录", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        cancelLogin();
                    }
                })
                .setOnDismissListener(dismissListener());

        if (!loginUrl.isEmpty()) {
            builder.setPositiveButton("重新打开确认页", new DialogInterface.OnClickListener() {
                @Override
                public void onClick(DialogInterface dialog, int which) {
                    AtomicBoolean current = loginCancelRef.get();
                    if (current != null && !current.get()) {
                        openBrowserForLogin(loginUrl, current);
                        if (!current.get()) {
                            showWaitingDialog(loginUrl);
                        }
                    }
                }
            });
        }

        activeDialog = builder.create();
        activeDialog.show();
    }

    private void openBrowserForLogin(String loginUrl, AtomicBoolean cancelled) {
        if (loginUrl == null || loginUrl.isEmpty()) {
            return;
        }
        Uri uri = Uri.parse(loginUrl);
        String hostName = NativeHttp.normalizeHost(uri.getHost());
        if (!"https".equalsIgnoreCase(uri.getScheme())
                || !XiaomiWire.isAllowedAccountHost(hostName)) {
            cancelled.set(true);
            cancelLogin();
            showToast("小米确认链接域名校验未通过");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            activity.startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException e) {
            cancelled.set(true);
            cancelLogin();
            showToast("未检测到可用的系统浏览器，无法完成小米确认");
        }
    }

    private XiaomiWire.Session loadSession() {
        String raw = secrets.get(SECRET_KEY);
        if (raw.isEmpty()) {
            return null;
        }
        XiaomiWire.Session session = XiaomiWire.Session.fromJson(raw);
        if (session == null) {
            secrets.remove(SECRET_KEY);
        }
        return session;
    }

    private boolean saveSession(XiaomiWire.Session session) {
        try {
            secrets.put(SECRET_KEY, session.toJson().toString());
            return true;
        } catch (JSONException | RuntimeException e) {
            return false;
        }
    }

    private static String maskUserId(String userId) {
        if (userId == null || userId.isEmpty()) {
            return "***";
        }
        int len = userId.length();
        if (len <= 4) {
            return userId.substring(0, 1) + "***";
        }
        return userId.substring(0, 2) + "***" + userId.substring(len - 2);
    }

    private DialogInterface.OnDismissListener dismissListener() {
        return new DialogInterface.OnDismissListener() {
            @Override
            public void onDismiss(DialogInterface dialog) {
                if (activeDialog == dialog) {
                    activeDialog = null;
                }
            }
        };
    }

    private boolean isActivityGone() {
        return destroyed.get() || activity.isFinishing() || activity.isDestroyed();
    }

    private void dismissActiveDialog() {
        if (activeDialog != null) {
            try {
                activeDialog.dismiss();
            } catch (RuntimeException ignored) {
                // Ignore window detach race
            }
            activeDialog = null;
        }
    }

    private void showToast(final String message) {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                if (!isActivityGone()) {
                    Toast.makeText(activity, message, Toast.LENGTH_SHORT).show();
                }
            }
        });
    }
}
