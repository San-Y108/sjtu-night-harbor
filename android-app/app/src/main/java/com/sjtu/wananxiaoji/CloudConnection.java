package com.sjtu.wananxiaoji;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.util.Base64;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;

import javax.net.ssl.HttpsURLConnection;

/**
 * Optional Jianguoyun (Nutstore) WebDAV three-way state synchronization.
 * Credentials are stored exclusively in Android Keystore via SecureStore.
 */
final class CloudConnection {

    interface Host {
        String readRecords();
        boolean compareAndSetRecords(String expectedPrev, String nextJson);
        boolean isNetworkAvailable();
        void onRecordsChanged();
        void onCloudSummaryChanged();
    }

    private static final String WEBDAV_URL =
            "https://dav.jianguoyun.com/dav/wanan-xiaoji-state-v1.json";
    private static final String WEBDAV_HOST = "dav.jianguoyun.com";
    private static final String SECRET_KEY = "cloud";
    private static final String KEY_BASE = "cloud-base";
    private static final String KEY_ETAG = "cloud-etag";
    private static final String KEY_LAST_SYNC = "cloud-last-sync";
    private static final String KEY_LOCAL_BACKUP = "cloud-local-backup";
    private static final String KEY_REMOTE_BACKUP = "cloud-remote-backup";

    private static final long DEBOUNCE_MS = 2500L;
    private static final long AUTO_THROTTLE_MS = 15L * 60L * 1000L;
    private static final int MAX_STATE_BYTES = 2 * 1024 * 1024;

    private static final ZoneId SHANGHAI = ZoneId.of("Asia/Shanghai");
    private static final DateTimeFormatter TIME_FMT =
            DateTimeFormatter.ofPattern("MM-dd HH:mm", Locale.US);
    private static final char[] HEX_CHARS = "0123456789abcdef".toCharArray();

    private final Activity activity;
    private final SecureStore secrets;
    private final SharedPreferences prefs;
    private final ExecutorService executor;
    private final Host host;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final AtomicBoolean syncing = new AtomicBoolean(false);
    private final AtomicBoolean pendingResync = new AtomicBoolean(false);
    private final AtomicBoolean destroyed = new AtomicBoolean(false);

    private volatile long lastAutoAttemptMs = 0L;
    private volatile String deferredConflictKey = "";
    private AlertDialog activeDialog;
    private boolean conflictDialogShowing = false;

    private final Runnable debouncedSyncRunnable = new Runnable() {
        @Override
        public void run() {
            if (!destroyed.get()) {
                startSync(false, true);
            }
        }
    };

    private static final class Credentials {
        final String account;
        final String password;

        Credentials(String account, String password) {
            this.account = account;
            this.password = password;
        }

        String basicAuthHeader() {
            String pair = account + ":" + password;
            String encoded = Base64.encodeToString(
                    pair.getBytes(StandardCharsets.UTF_8),
                    Base64.NO_WRAP);
            return "Basic " + encoded;
        }
    }

    private static final class WebDavResponse {
        final int status;
        final String etag;
        final String body;

        WebDavResponse(int status, String etag, String body) {
            this.status = status;
            this.etag = etag;
            this.body = body;
        }
    }

    CloudConnection(
            Activity activity,
            SecureStore secrets,
            SharedPreferences prefs,
            ExecutorService executor,
            Host host) {
        this.activity = activity;
        this.secrets = secrets;
        this.prefs = prefs;
        this.executor = executor;
        this.host = host;
    }

    String summary() {
        return loadCredentials() != null
                ? "本机离线保存 - 已连接坚果云"
                : "本机离线保存 - 云端未连接";
    }

    void queue() {
        if (destroyed.get() || loadCredentials() == null) {
            return;
        }
        mainHandler.removeCallbacks(debouncedSyncRunnable);
        mainHandler.postDelayed(debouncedSyncRunnable, DEBOUNCE_MS);
    }

    void sync(boolean manual) {
        startSync(manual, manual);
    }

    private void startSync(final boolean manual, final boolean bypassThrottle) {
        if (destroyed.get()) {
            return;
        }
        final Credentials creds = loadCredentials();
        if (creds == null) {
            if (manual) {
                showToast("尚未连接坚果云");
            }
            return;
        }
        if (!host.isNetworkAvailable()) {
            if (manual) {
                showToast("当前无网络，记录已保存在本机");
            }
            return;
        }
        if (!bypassThrottle) {
            long now = System.currentTimeMillis();
            if (lastAutoAttemptMs > 0L && now >= lastAutoAttemptMs
                    && (now - lastAutoAttemptMs) < AUTO_THROTTLE_MS) {
                return;
            }
            long lastSuccess = prefs.getLong(KEY_LAST_SYNC, 0L);
            if (lastSuccess > 0L && now >= lastSuccess
                    && (now - lastSuccess) < AUTO_THROTTLE_MS) {
                return;
            }
            lastAutoAttemptMs = now;
        }
        if (!syncing.compareAndSet(false, true)) {
            if (bypassThrottle && !manual) {
                pendingResync.set(true);
            }
            return;
        }
        try {
            executor.execute(new Runnable() {
                @Override
                public void run() {
                    try {
                        performSync(creds, manual);
                    } catch (IOException e) {
                        if (manual) {
                            showToast("坚果云同步失败，请稍后检查网络或应用密码");
                        }
                    } catch (RuntimeException e) {
                        if (manual) {
                            showToast("坚果云同步遇到异常，本机记录未受影响");
                        }
                    } finally {
                        syncing.set(false);
                        if (pendingResync.getAndSet(false) && !destroyed.get()) {
                            queue();
                        }
                    }
                }
            });
        } catch (RejectedExecutionException ignored) {
            syncing.set(false);
        }
    }

    void openDialog() {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                if (isActivityGone()) {
                    return;
                }
                dismissActiveDialog();

                final Credentials existing = loadCredentials();
                final boolean connected = existing != null;

                int padH = dp(20);
                int padV = dp(12);
                LinearLayout layout = new LinearLayout(activity);
                layout.setOrientation(LinearLayout.VERTICAL);
                layout.setPadding(padH, padV, padH, dp(4));

                TextView info = new TextView(activity);
                StringBuilder desc = new StringBuilder();
                desc.append("通过坚果云 WebDAV (dav.jianguoyun.com) 备份与同步你的睡眠记录和待办。");
                desc.append("请在坚果云网页版「账户信息 - 安全选项」生成专用应用密码，勿填写登录主密码。");
                desc.append("密码由 Android Keystore 硬件加密存在本机，绝不上传小米登录凭据。");
                if (connected) {
                    long lastSync = prefs.getLong(KEY_LAST_SYNC, 0L);
                    if (lastSync > 0L) {
                        String ts = Instant.ofEpochMilli(lastSync).atZone(SHANGHAI).format(TIME_FMT);
                        desc.append("\n\n当前状态：已连接（上次同步 ").append(ts).append("）");
                    } else {
                        desc.append("\n\n当前状态：已连接");
                    }
                }
                info.setText(desc.toString());
                info.setTextSize(13f);
                info.setPadding(0, 0, 0, dp(12));
                layout.addView(info);

                final EditText accountInput = new EditText(activity);
                accountInput.setHint("坚果云注册邮箱");
                accountInput.setInputType(
                        InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
                accountInput.setSingleLine(true);
                if (connected) {
                    accountInput.setText(existing.account);
                }
                layout.addView(accountInput);

                final EditText passwordInput = new EditText(activity);
                passwordInput.setHint(connected ? "应用密码（留空则保持当前密码）" : "坚果云第三方应用密码");
                passwordInput.setInputType(
                        InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
                passwordInput.setSingleLine(true);
                layout.addView(passwordInput);

                AlertDialog.Builder builder = new AlertDialog.Builder(activity)
                        .setTitle(connected ? "坚果云同步设置" : "连接坚果云 WebDAV")
                        .setView(layout)
                        .setPositiveButton(
                                connected ? "保存并同步" : "连接并同步",
                                new DialogInterface.OnClickListener() {
                                    @Override
                                    public void onClick(DialogInterface dialog, int which) {
                                        String acct = accountInput.getText().toString().trim();
                                        String pwd = passwordInput.getText().toString().trim();
                                        if (pwd.isEmpty() && existing != null) {
                                            pwd = existing.password;
                                        }
                                        if (acct.isEmpty() || pwd.isEmpty()) {
                                            showToast("请填写坚果云邮箱和应用密码");
                                            return;
                                        }
                                        if (hasHeaderBreak(acct) || hasHeaderBreak(pwd)) {
                                            showToast("账号或密码包含无效换行字符");
                                            return;
                                        }
                                        if (!saveCredentials(acct, pwd)) {
                                            showToast("本机安全存储写入失败，请重试");
                                            return;
                                        }
                                        host.onCloudSummaryChanged();
                                        sync(true);
                                    }
                                });

                if (connected) {
                    builder.setNeutralButton("取消", null);
                    builder.setNegativeButton("断开连接", new DialogInterface.OnClickListener() {
                        @Override
                        public void onClick(DialogInterface dialog, int which) {
                            disconnect();
                        }
                    });
                } else {
                    builder.setNegativeButton("取消", null);
                }

                builder.setOnDismissListener(new DialogInterface.OnDismissListener() {
                    @Override
                    public void onDismiss(DialogInterface dialog) {
                        if (activeDialog == dialog) {
                            activeDialog = null;
                        }
                    }
                });

                activeDialog = builder.create();
                activeDialog.show();
            }
        });
    }

    void disconnect() {
        mainHandler.removeCallbacks(debouncedSyncRunnable);
        pendingResync.set(false);
        secrets.remove(SECRET_KEY);
        prefs.edit()
                .remove(KEY_BASE)
                .remove(KEY_ETAG)
                .remove(KEY_LAST_SYNC)
                .apply();
        lastAutoAttemptMs = 0L;
        deferredConflictKey = "";
        host.onCloudSummaryChanged();
        showToast("已断开坚果云同步，本机记录已保留");
    }

    void destroy() {
        destroyed.set(true);
        mainHandler.removeCallbacks(debouncedSyncRunnable);
        dismissActiveDialog();
    }

    private void performSync(Credentials creds, boolean manual) throws IOException {
        String localRaw = nonNull(host.readRecords());
        String localHash = localRaw.isEmpty() ? "" : sha256Hex(localRaw);
        String baseHash = nonNull(prefs.getString(KEY_BASE, ""));
        String savedEtag = nonNull(prefs.getString(KEY_ETAG, ""));

        WebDavResponse getResp = davGet(creds, savedEtag);

        if (getResp.status == 401 || getResp.status == 403) {
            if (manual) {
                showToast("坚果云账号或应用密码校验失败，请检查设置");
            }
            return;
        }

        if (getResp.status == 304) {
            if (!localRaw.isEmpty() && !localHash.equals(baseHash)) {
                WebDavResponse putResp = davPut(creds, localRaw, savedEtag);
                if (putResp.status == 412) {
                    // Remote updated concurrently; re-fetch full file without If-None-Match
                    WebDavResponse freshResp = davGet(creds, "");
                    if (freshResp.status == 200) {
                        reconcileWithRemote(creds, localRaw, localHash, baseHash, freshResp, manual);
                        return;
                    }
                    if (manual) {
                        showToast("云端文件刚刚发生变化，请再试一次同步");
                    }
                    return;
                }
                handlePutOutcome(creds, putResp, localHash, manual, "已同步到坚果云");
            } else {
                markSyncTime();
                if (manual) {
                    showToast("坚果云已是最新记录");
                }
            }
            return;
        }

        if (getResp.status == 404) {
            if (localRaw.isEmpty()) {
                markSyncTime();
                if (manual) {
                    showToast("已连接坚果云，当前暂无需要上传的记录");
                }
                return;
            }
            WebDavResponse putResp = davPut(creds, localRaw, "");
            handlePutOutcome(creds, putResp, localHash, manual, "已首次备份到坚果云");
            return;
        }

        if (getResp.status == 200) {
            reconcileWithRemote(creds, localRaw, localHash, baseHash, getResp, manual);
            return;
        }

        if (manual) {
            showToast("坚果云返回状态 " + getResp.status + "，请稍后重试");
        }
    }

    private void reconcileWithRemote(
            Credentials creds,
            String localRaw,
            String localHash,
            String baseHash,
            WebDavResponse remoteResp,
            boolean manual) throws IOException {
        String remoteRaw = nonNull(remoteResp.body);
        if (!isValidStateJson(remoteRaw)) {
            if (manual) {
                showToast("云端文件格式异常，已保留本机记录");
            }
            return;
        }
        String remoteHash = sha256Hex(remoteRaw);
        String remoteEtag = remoteResp.etag;

        if (remoteHash.equals(localHash)) {
            saveSyncAnchor(localHash, remoteEtag);
            if (manual) {
                showToast("坚果云已是最新记录");
            }
            return;
        }

        if (localRaw.isEmpty() || (!baseHash.isEmpty() && localHash.equals(baseHash))) {
            if (!localRaw.isEmpty()) {
                prefs.edit().putString(KEY_LOCAL_BACKUP, localRaw).apply();
            }
            if (host.compareAndSetRecords(localRaw, remoteRaw)) {
                saveSyncAnchor(remoteHash, remoteEtag);
                host.onRecordsChanged();
                if (manual) {
                    showToast("已从坚果云拉取最新记录");
                }
            } else {
                pendingResync.set(true);
            }
            return;
        }

        if (!baseHash.isEmpty() && remoteHash.equals(baseHash)) {
            WebDavResponse putResp = davPut(creds, localRaw, remoteEtag);
            if (putResp.status == 412) {
                if (manual) {
                    showToast("云端记录同时发生了更新，请再次点击同步");
                }
                return;
            }
            handlePutOutcome(creds, putResp, localHash, manual, "已同步到坚果云");
            return;
        }

        // Three-way conflict: both local and remote differ from base (or initial merge)
        String conflictKey = localHash + ":" + remoteHash;
        if (!manual && conflictKey.equals(deferredConflictKey)) {
            return;
        }
        showConflictDialog(creds, localRaw, remoteRaw, remoteHash, remoteEtag, conflictKey);
    }

    private void handlePutOutcome(
            Credentials creds,
            WebDavResponse putResp,
            String uploadedHash,
            boolean manual,
            String successMsg) {
        if (putResp.status == 200 || putResp.status == 201 || putResp.status == 204) {
            String etag = putResp.etag;
            if (etag.isEmpty()) {
                etag = fetchHeadEtagQuietly(creds);
            }
            saveSyncAnchor(uploadedHash, etag);
            if (manual) {
                showToast(successMsg);
            }
        } else if (putResp.status == 401 || putResp.status == 403) {
            if (manual) {
                showToast("坚果云写入权限校验失败，请检查应用密码");
            }
        } else if (manual) {
            showToast("坚果云上传返回状态 " + putResp.status + "，请稍后重试");
        }
    }

    private void showConflictDialog(
            final Credentials creds,
            final String localSnapshot,
            final String remoteRaw,
            final String remoteHash,
            final String remoteEtag,
            final String conflictKey) {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                if (isActivityGone() || conflictDialogShowing) {
                    return;
                }
                dismissActiveDialog();
                conflictDialogShowing = true;

                String localDesc = describeState(localSnapshot);
                String remoteDesc = describeState(remoteRaw);
                String msg = "云端与本机记录存在差异，请选择要保留的版本。\n\n"
                        + "手机记录：" + localDesc + "\n"
                        + "云端记录：" + remoteDesc + "\n\n"
                        + "覆盖前会自动在手机本地保存另一份备份，避免数据丢失。";

                AlertDialog.Builder builder = new AlertDialog.Builder(activity)
                        .setTitle("发现云端与手机记录不一致")
                        .setMessage(msg)
                        .setCancelable(true)
                        .setPositiveButton("使用云端记录", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                deferredConflictKey = "";
                                applyRemoteChoice(remoteRaw, remoteHash, remoteEtag);
                            }
                        })
                        .setNegativeButton("使用手机记录", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                deferredConflictKey = "";
                                applyLocalChoice(creds, localSnapshot, remoteRaw, remoteEtag);
                            }
                        })
                        .setNeutralButton("稍后决定", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                deferredConflictKey = conflictKey;
                                prefs.edit()
                                        .putString(KEY_LOCAL_BACKUP, localSnapshot)
                                        .putString(KEY_REMOTE_BACKUP, remoteRaw)
                                        .apply();
                                showToast("已暂缓合并，可在设置中随时再次同步");
                            }
                        })
                        .setOnDismissListener(new DialogInterface.OnDismissListener() {
                            @Override
                            public void onDismiss(DialogInterface dialog) {
                                conflictDialogShowing = false;
                                if (activeDialog == dialog) {
                                    activeDialog = null;
                                }
                            }
                        });

                activeDialog = builder.create();
                activeDialog.show();
            }
        });
    }

    private void applyRemoteChoice(
            final String remoteRaw,
            final String remoteHash,
            final String remoteEtag) {
        try {
            executor.execute(new Runnable() {
                @Override
                public void run() {
                    for (int attempt = 0; attempt < 4; attempt++) {
                        String latestLocal = nonNull(host.readRecords());
                        prefs.edit()
                                .putString(KEY_LOCAL_BACKUP, latestLocal)
                                .putString(KEY_REMOTE_BACKUP, remoteRaw)
                                .apply();
                        if (host.compareAndSetRecords(latestLocal, remoteRaw)) {
                            saveSyncAnchor(remoteHash, remoteEtag);
                            host.onRecordsChanged();
                            showToast("已使用云端记录（已备份手机原记录）");
                            return;
                        }
                    }
                    showToast("本地记录正在更新，请再试一次同步");
                }
            });
        } catch (RejectedExecutionException ignored) {
            // Activity shutting down
        }
    }

    private void applyLocalChoice(
            final Credentials creds,
            final String localSnapshot,
            final String remoteRaw,
            final String remoteEtag) {
        try {
            executor.execute(new Runnable() {
                @Override
                public void run() {
                    String latestLocal = nonNull(host.readRecords());
                    if (latestLocal.isEmpty()) {
                        latestLocal = localSnapshot;
                    }
                    prefs.edit()
                            .putString(KEY_LOCAL_BACKUP, latestLocal)
                            .putString(KEY_REMOTE_BACKUP, remoteRaw)
                            .apply();
                    try {
                        String latestHash = sha256Hex(latestLocal);
                        WebDavResponse putResp = davPut(creds, latestLocal, remoteEtag);
                        if (putResp.status == 412) {
                            showToast("云端记录刚刚又被修改，请再次点击同步确认");
                            return;
                        }
                        handlePutOutcome(
                                creds,
                                putResp,
                                latestHash,
                                true,
                                "已使用手机记录更新云端（已备份云端原记录）");
                    } catch (IOException e) {
                        showToast("上传手机记录失败，请检查网络后重试");
                    }
                }
            });
        } catch (RejectedExecutionException ignored) {
            // Activity shutting down
        }
    }

    private WebDavResponse davGet(Credentials creds, String ifNoneMatch) throws IOException {
        URI uri = NativeHttp.publicHttps(WEBDAV_URL);
        if (!WEBDAV_HOST.equals(NativeHttp.normalizeHost(uri.getHost()))) {
            throw new IOException("Unexpected WebDAV host");
        }
        HttpsURLConnection conn = NativeHttp.openHttps(uri);
        try {
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Authorization", creds.basicAuthHeader());
            conn.setRequestProperty("Accept", "application/json");
            if (ifNoneMatch != null && !ifNoneMatch.isEmpty() && !hasHeaderBreak(ifNoneMatch)) {
                conn.setRequestProperty("If-None-Match", ifNoneMatch);
            }
            int status = conn.getResponseCode();
            String etag = sanitizeEtag(conn.getHeaderField("ETag"));
            if (status == 304 || status == 404) {
                closeQuietly(status >= 400 ? conn.getErrorStream() : conn.getInputStream());
                return new WebDavResponse(status, etag, "");
            }
            InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
            String body = NativeHttp.read(stream, MAX_STATE_BYTES);
            return new WebDavResponse(status, etag, body);
        } finally {
            conn.disconnect();
        }
    }

    private WebDavResponse davPut(Credentials creds, String content, String ifMatch)
            throws IOException {
        byte[] payload = content.getBytes(StandardCharsets.UTF_8);
        if (payload.length > MAX_STATE_BYTES) {
            throw new IOException("State JSON exceeds WebDAV size limit");
        }
        URI uri = NativeHttp.publicHttps(WEBDAV_URL);
        if (!WEBDAV_HOST.equals(NativeHttp.normalizeHost(uri.getHost()))) {
            throw new IOException("Unexpected WebDAV host");
        }
        HttpsURLConnection conn = NativeHttp.openHttps(uri);
        try {
            conn.setRequestMethod("PUT");
            conn.setRequestProperty("Authorization", creds.basicAuthHeader());
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            if (isStrongEtag(ifMatch)) {
                conn.setRequestProperty("If-Match", ifMatch);
            }
            conn.setDoOutput(true);
            conn.setFixedLengthStreamingMode(payload.length);
            try (OutputStream out = conn.getOutputStream()) {
                out.write(payload);
            }
            int status = conn.getResponseCode();
            String etag = sanitizeEtag(conn.getHeaderField("ETag"));
            InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
            String body = NativeHttp.read(stream, 64 * 1024);
            return new WebDavResponse(status, etag, body);
        } finally {
            conn.disconnect();
        }
    }

    private String fetchHeadEtagQuietly(Credentials creds) {
        try {
            URI uri = NativeHttp.publicHttps(WEBDAV_URL);
            if (!WEBDAV_HOST.equals(NativeHttp.normalizeHost(uri.getHost()))) {
                return "";
            }
            HttpsURLConnection conn = NativeHttp.openHttps(uri);
            try {
                conn.setRequestMethod("HEAD");
                conn.setRequestProperty("Authorization", creds.basicAuthHeader());
                int status = conn.getResponseCode();
                closeQuietly(status >= 400 ? conn.getErrorStream() : conn.getInputStream());
                if (status >= 200 && status < 300) {
                    return sanitizeEtag(conn.getHeaderField("ETag"));
                }
                return "";
            } finally {
                conn.disconnect();
            }
        } catch (IOException | RuntimeException e) {
            return "";
        }
    }

    private Credentials loadCredentials() {
        String raw = secrets.get(SECRET_KEY);
        if (raw.isEmpty()) {
            return null;
        }
        try {
            JSONObject obj = new JSONObject(raw);
            String account = obj.optString("account", "").trim();
            String password = obj.optString("password", "").trim();
            if (account.isEmpty() || password.isEmpty()) {
                return null;
            }
            return new Credentials(account, password);
        } catch (JSONException e) {
            secrets.remove(SECRET_KEY);
            return null;
        }
    }

    private boolean saveCredentials(String account, String password) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("account", account);
            obj.put("password", password);
            secrets.put(SECRET_KEY, obj.toString());
            return true;
        } catch (JSONException | RuntimeException e) {
            return false;
        }
    }

    private void saveSyncAnchor(String baseHash, String etag) {
        prefs.edit()
                .putString(KEY_BASE, nonNull(baseHash))
                .putString(KEY_ETAG, nonNull(etag))
                .putLong(KEY_LAST_SYNC, System.currentTimeMillis())
                .apply();
    }

    private void markSyncTime() {
        prefs.edit().putLong(KEY_LAST_SYNC, System.currentTimeMillis()).apply();
    }

    private static boolean isValidStateJson(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return false;
        }
        try {
            JSONObject obj = new JSONObject(raw);
            return obj.optJSONObject("profile") != null
                    && obj.optJSONObject("tonightPlan") != null
                    && obj.optJSONArray("calendarDays") != null
                    && obj.optJSONArray("ddlItems") != null;
        } catch (JSONException e) {
            return false;
        }
    }

    private static String describeState(String raw) {
        try {
            JSONObject obj = new JSONObject(raw);
            JSONArray days = obj.optJSONArray("calendarDays");
            JSONArray ddls = obj.optJSONArray("ddlItems");
            int dayCount = days != null ? days.length() : 0;
            int ddlCount = ddls != null ? ddls.length() : 0;
            String updatedAt = obj.optString("updatedAt", "").trim();
            String timeLabel = formatIsoTimestamp(updatedAt);
            return dayCount + " 晚睡眠 / " + ddlCount + " 条待办"
                    + (timeLabel.isEmpty() ? "" : "（更新于 " + timeLabel + "）");
        } catch (JSONException e) {
            return "已有记录";
        }
    }

    private static String formatIsoTimestamp(String iso) {
        if (iso == null || iso.isEmpty()) {
            return "";
        }
        try {
            return Instant.parse(iso).atZone(SHANGHAI).format(TIME_FMT);
        } catch (RuntimeException e) {
            return "";
        }
    }

    private static String sha256Hex(String text) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(text.getBytes(StandardCharsets.UTF_8));
            char[] out = new char[digest.length * 2];
            for (int i = 0; i < digest.length; i++) {
                int v = digest[i] & 0xFF;
                out[i * 2] = HEX_CHARS[v >>> 4];
                out[i * 2 + 1] = HEX_CHARS[v & 0x0F];
            }
            return new String(out);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private static String sanitizeEtag(String raw) {
        if (raw == null) {
            return "";
        }
        String trimmed = raw.trim();
        return hasHeaderBreak(trimmed) ? "" : trimmed;
    }

    private static boolean isStrongEtag(String etag) {
        return etag != null
                && !etag.isEmpty()
                && !etag.startsWith("W/")
                && !hasHeaderBreak(etag);
    }

    private static boolean hasHeaderBreak(String s) {
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '\r' || c == '\n' || c == '\0') {
                return true;
            }
        }
        return false;
    }

    private static void closeQuietly(InputStream in) {
        if (in != null) {
            try {
                in.close();
            } catch (IOException ignored) {
                // Best-effort close
            }
        }
    }

    private static String nonNull(String s) {
        return s == null ? "" : s;
    }

    private int dp(int value) {
        return Math.round(value * activity.getResources().getDisplayMetrics().density);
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
        conflictDialogShowing = false;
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
