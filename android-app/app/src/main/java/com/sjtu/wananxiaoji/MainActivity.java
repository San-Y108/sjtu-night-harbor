package com.sjtu.wananxiaoji;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.drawable.ClipDrawable;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.LayerDrawable;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.regex.Pattern;

public class MainActivity extends Activity {

    private static final String ALLOWED_HOST = "appassets.androidplatform.net";
    private static final String ENTRY_URL = "https://appassets.androidplatform.net/sleep?client=android-apk";
    private static final String UA_SUFFIX = " WananXiaojiAndroid/1.5.0";

    private static final String STATE_PREFS_NAME = "wanan-state";
    private static final String KEY_RECORDS = "records";
    private static final String STATE_LAST_URL = "last_target_url";
    private static final String STATE_NIGHT_THEME = "night_theme";

    private static final String ALLOWED_ICS_FILENAME = "sleep-bedtime-reminder.ics";
    private static final String MIME_CALENDAR = "text/calendar";
    private static final String MIME_JSON = "application/json";
    private static final Pattern RESEARCH_EXPORT_PATTERN =
            Pattern.compile("^wanan-stage2-anon-[A-Za-z0-9_-]{1,32}\\.json$");
    private static final int REQ_EXPORT_FILE = 4101;
    private static final int MAX_EXPORT_CHARS = 1_000_000;
    private static final int MAX_STATE_CHARS = 4 * 1024 * 1024;

    private static final long BACK_EXIT_WINDOW_MS = 1800L;
    private static final long CLOCK_TICK_DEDUP_MS = 45L;

    private static final int WARM_BG_COLOR = 0xFFFAF9F5;
    private static final int NIGHT_BG_COLOR = 0xFF131519;
    private static final int SAGE_ACCENT_COLOR = 0xFF2F5E40;
    private static final int PROGRESS_TRACK_COLOR = 0xFFE8E4D8;

    private static final Map<String, String> NO_STORE_HEADERS = buildNoStoreHeaders();

    private final Object stateLock = new Object();
    private final Object exportLock = new Object();
    private final ExecutorService ioExecutor = Executors.newFixedThreadPool(4);

    private SharedPreferences statePrefs;
    private SecureStore secureStore;
    private CloudConnection cloud;
    private XiaomiConnection xiaomi;
    private ConnectivityManager connectivityManager;
    private ConnectivityManager.NetworkCallback networkCallback;

    private FrameLayout rootLayout;
    private WebView webView;
    private ProgressBar progressBar;
    private String lastTargetUrl = ENTRY_URL;
    private volatile String currentPageUrl = ENTRY_URL;
    private boolean currentNightTheme = false;
    private boolean systemThemeApplied = false;
    private long lastBackPressAtMs = 0L;
    private long lastClockTickAtMs = 0L;
    private Toast exitToast;

    private String pendingExportContent;
    private boolean pendingExportIsResearch;

    private static Map<String, String> buildNoStoreHeaders() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        headers.put("X-Content-Type-Options", "nosniff");
        return Collections.unmodifiableMap(headers);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        statePrefs = getSharedPreferences(STATE_PREFS_NAME, Context.MODE_PRIVATE);
        secureStore = new SecureStore(this);
        cloud = new CloudConnection(
                this,
                secureStore,
                statePrefs,
                ioExecutor,
                new CloudConnection.Host() {
                    @Override
                    public String readRecords() {
                        return readStoredRecords();
                    }

                    @Override
                    public boolean compareAndSetRecords(String expectedPrev, String nextJson) {
                        return casStoredRecords(expectedPrev, nextJson);
                    }

                    @Override
                    public boolean isNetworkAvailable() {
                        return MainActivity.this.isNetworkAvailable();
                    }

                    @Override
                    public void onRecordsChanged() {
                        notifyWebRecordsChanged();
                    }

                    @Override
                    public void onCloudSummaryChanged() {
                        notifyWebSummaryChanged();
                    }
                });
        xiaomi = new XiaomiConnection(
                this,
                secureStore,
                statePrefs,
                ioExecutor,
                cloud,
                new XiaomiConnection.Host() {
                    @Override
                    public String readRecords() {
                        return readStoredRecords();
                    }

                    @Override
                    public boolean compareAndSetRecords(String expectedPrev, String nextJson) {
                        return casStoredRecords(expectedPrev, nextJson);
                    }

                    @Override
                    public boolean isNetworkAvailable() {
                        return MainActivity.this.isNetworkAvailable();
                    }

                    @Override
                    public void onRecordsChanged() {
                        notifyWebRecordsChanged();
                    }

                    @Override
                    public void onXiaomiSummaryChanged() {
                        notifyWebSummaryChanged();
                    }
                });

        if (savedInstanceState != null) {
            String savedUrl = savedInstanceState.getString(STATE_LAST_URL);
            if (savedUrl != null && isAllowedAppUri(Uri.parse(savedUrl))) {
                lastTargetUrl = savedUrl;
            }
            currentNightTheme = savedInstanceState.getBoolean(STATE_NIGHT_THEME, false);
        }

        int initialBgColor = currentNightTheme ? NIGHT_BG_COLOR : WARM_BG_COLOR;
        rootLayout = new FrameLayout(this);
        rootLayout.setBackgroundColor(initialBgColor);
        rootLayout.setFitsSystemWindows(true);

        webView = new WebView(this);
        webView.setBackgroundColor(initialBgColor);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        rootLayout.addView(
                webView,
                new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT));

        progressBar = buildTopProgressBar();
        int barHeightPx = Math.max(2, Math.round(2.5f * getResources().getDisplayMetrics().density));
        FrameLayout.LayoutParams barParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                barHeightPx);
        barParams.gravity = Gravity.TOP;
        rootLayout.addView(progressBar, barParams);

        setContentView(rootLayout);
        configureSystemBars();
        configureWebView();
        registerNetworkObserver();

        currentPageUrl = lastTargetUrl;
        webView.loadUrl(lastTargetUrl);
    }

    private void registerNetworkObserver() {
        try {
            ConnectivityManager cm =
                    (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) {
                return;
            }
            ConnectivityManager.NetworkCallback callback =
                    new ConnectivityManager.NetworkCallback() {
                        @Override
                        public void onAvailable(Network network) {
                            if (isFinishing() || isDestroyed()) {
                                return;
                            }
                            if (xiaomi != null) {
                                xiaomi.sync(false);
                            }
                            if (cloud != null) {
                                cloud.sync(false);
                            }
                        }
                    };
            cm.registerDefaultNetworkCallback(callback);
            connectivityManager = cm;
            networkCallback = callback;
        } catch (RuntimeException ignored) {
            // Best-effort network observer; offline app still works completely without it
        }
    }

    private void unregisterNetworkObserver() {
        if (connectivityManager != null && networkCallback != null) {
            try {
                connectivityManager.unregisterNetworkCallback(networkCallback);
            } catch (RuntimeException ignored) {
                // Ignore if already unregistered
            }
        }
        networkCallback = null;
        connectivityManager = null;
    }

    private String readStoredRecords() {
        synchronized (stateLock) {
            if (statePrefs == null) {
                return "";
            }
            String stored = statePrefs.getString(KEY_RECORDS, "");
            return stored != null ? stored : "";
        }
    }

    private boolean casStoredRecords(String expectedPrevJson, String nextJson) {
        if (nextJson == null || nextJson.length() > MAX_STATE_CHARS) {
            return false;
        }
        String expected = expectedPrevJson == null ? "" : expectedPrevJson;
        synchronized (stateLock) {
            if (statePrefs == null) {
                return false;
            }
            String current = statePrefs.getString(KEY_RECORDS, "");
            if (current == null) {
                current = "";
            }
            if (!current.equals(expected)) {
                return false;
            }
            statePrefs.edit().putString(KEY_RECORDS, nextJson).apply();
            return true;
        }
    }

    private void notifyWebRecordsChanged() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (isFinishing() || isDestroyed() || webView == null || !isCurrentPageAllowed()) {
                    return;
                }
                webView.evaluateJavascript(
                        "(function(){try{if(typeof window.WananRecordsChanged==='function'){"
                                + "window.WananRecordsChanged();"
                                + "}else{"
                                + "window.dispatchEvent(new Event('wanan-records-changed'));"
                                + "}}catch(e){}})()",
                        null);
            }
        });
    }

    private void notifyWebSummaryChanged() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (isFinishing() || isDestroyed() || webView == null || !isCurrentPageAllowed()) {
                    return;
                }
                webView.evaluateJavascript(
                        "(function(){try{window.dispatchEvent(new Event('wanan-records-changed'));}catch(e){}})()",
                        null);
            }
        });
    }

    private void dispatchWananResult(final String reqId, final String payloadJson) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (isFinishing() || isDestroyed() || webView == null || !isCurrentPageAllowed()) {
                    return;
                }
                String script = "(function(){try{"
                        + "if(typeof window.WananResult==='function'){"
                        + "window.WananResult("
                        + jsStringLiteral(reqId) + ","
                        + jsStringLiteral(payloadJson) + ");"
                        + "}}catch(e){}})()";
                webView.evaluateJavascript(script, null);
            }
        });
    }

    private static String jsStringLiteral(String value) {
        String quoted = JSONObject.quote(value == null ? "" : value);
        return quoted.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
    }

    private ProgressBar buildTopProgressBar() {
        ProgressBar bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        bar.setProgress(0);
        bar.setVisibility(View.GONE);

        Drawable track = new ColorDrawable(PROGRESS_TRACK_COLOR);
        Drawable fill = new ClipDrawable(
                new ColorDrawable(SAGE_ACCENT_COLOR),
                Gravity.START,
                ClipDrawable.HORIZONTAL);
        LayerDrawable layers = new LayerDrawable(new Drawable[] { track, fill });
        layers.setId(0, android.R.id.background);
        layers.setId(1, android.R.id.progress);
        bar.setProgressDrawable(layers);
        return bar;
    }

    private void configureSystemBars() {
        applySystemTheme(currentNightTheme);
    }

    @SuppressWarnings("deprecation")
    private void applySystemTheme(boolean isNight) {
        if (systemThemeApplied && currentNightTheme == isNight) {
            return;
        }
        currentNightTheme = isNight;
        systemThemeApplied = false;

        int bgColor = isNight ? NIGHT_BG_COLOR : WARM_BG_COLOR;
        if (rootLayout != null) {
            rootLayout.setBackgroundColor(bgColor);
        }
        if (webView != null) {
            webView.setBackgroundColor(bgColor);
        }

        Window window = getWindow();
        if (window == null) {
            return;
        }
        window.setBackgroundDrawable(new ColorDrawable(bgColor));
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
        window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
        window.setStatusBarColor(bgColor);
        window.setNavigationBarColor(bgColor);

        boolean appearanceApplied = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                int lightBars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(isNight ? 0 : lightBars, lightBars);
            } else {
                appearanceApplied = false;
            }
        } else {
            View decor = window.getDecorView();
            int flags = decor.getSystemUiVisibility();
            if (isNight) {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                    flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                }
            } else {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                    flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                }
            }
            decor.setSystemUiVisibility(flags);
        }
        systemThemeApplied = appearanceApplied;
    }

    private boolean isCurrentPageAllowed() {
        String url;
        if (Looper.myLooper() == Looper.getMainLooper()) {
            if (webView == null) {
                return false;
            }
            url = webView.getUrl();
            if (url == null) {
                url = currentPageUrl;
            }
        } else {
            url = currentPageUrl;
        }
        return url != null && isAllowedAppUri(Uri.parse(url));
    }

    private int resolveHapticConstant(String kind) {
        if (kind == null) {
            return HapticFeedbackConstants.CLOCK_TICK;
        }
        String normalized = kind.trim().toLowerCase(Locale.US);
        if ("success".equals(normalized)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                return HapticFeedbackConstants.CONFIRM;
            }
            return HapticFeedbackConstants.VIRTUAL_KEY;
        }
        if ("medium".equals(normalized)) {
            return HapticFeedbackConstants.CONTEXT_CLICK;
        }
        if ("light".equals(normalized) || "soft".equals(normalized)) {
            return HapticFeedbackConstants.CLOCK_TICK;
        }
        return HapticFeedbackConstants.CLOCK_TICK;
    }

    public final class WananNativeBridge {

        private WananNativeBridge() {
        }

        @JavascriptInterface
        public void hapticTick(final String kind) {
            if (!isCurrentPageAllowed()) {
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (isFinishing() || isDestroyed() || webView == null || !isCurrentPageAllowed()) {
                        return;
                    }
                    int hapticConstant = resolveHapticConstant(kind);
                    if (hapticConstant == HapticFeedbackConstants.CLOCK_TICK) {
                        long now = SystemClock.elapsedRealtime();
                        if (lastClockTickAtMs > 0L && (now - lastClockTickAtMs) < CLOCK_TICK_DEDUP_MS) {
                            return;
                        }
                        lastClockTickAtMs = now;
                    }
                    webView.performHapticFeedback(hapticConstant, 0);
                }
            });
        }

        @JavascriptInterface
        public void setTheme(final boolean isNight) {
            if (!isCurrentPageAllowed()) {
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (isFinishing() || isDestroyed() || !isCurrentPageAllowed()) {
                        return;
                    }
                    applySystemTheme(isNight);
                }
            });
        }

        @JavascriptInterface
        public String loadState() {
            if (!isCurrentPageAllowed()) {
                return "";
            }
            return readStoredRecords();
        }

        @JavascriptInterface
        public boolean saveState(final String nextJson, final String expectedPrevJson) {
            if (!isCurrentPageAllowed()) {
                return false;
            }
            boolean saved = casStoredRecords(expectedPrevJson, nextJson);
            if (saved && cloud != null) {
                cloud.queue();
            }
            return saved;
        }

        @JavascriptInterface
        public void request(
                final String reqId,
                final String url,
                final String method,
                final String headersJson,
                final String body) {
            if (reqId == null || reqId.isEmpty() || !isCurrentPageAllowed()) {
                return;
            }
            try {
                ioExecutor.execute(new Runnable() {
                    @Override
                    public void run() {
                        if (isFinishing() || isDestroyed() || !isCurrentPageAllowed()) {
                            return;
                        }
                        try {
                            String stateSnapshot = readStoredRecords();
                            JSONObject response = NativeHttp.perform(
                                    stateSnapshot,
                                    url,
                                    method,
                                    headersJson,
                                    body);
                            dispatchWananResult(reqId, response.toString());
                        } catch (IOException | JSONException | RuntimeException e) {
                            dispatchWananResult(reqId, buildErrorPayload(e.getMessage()));
                        }
                    }
                });
            } catch (RejectedExecutionException e) {
                dispatchWananResult(reqId, buildErrorPayload("应用正在关闭"));
            }
        }

        @JavascriptInterface
        public boolean exportFile(
                final String filename,
                final String mimeType,
                final String content) {
            if (!isCurrentPageAllowed()
                    || filename == null
                    || mimeType == null
                    || content == null
                    || content.length() > MAX_EXPORT_CHARS) {
                return false;
            }
            final String trimmedName = filename.trim();
            final String baseMime = extractBaseMime(mimeType);
            final boolean isIcs = ALLOWED_ICS_FILENAME.equals(trimmedName)
                    && MIME_CALENDAR.equals(baseMime);
            final boolean isResearchJson = RESEARCH_EXPORT_PATTERN.matcher(trimmedName).matches()
                    && MIME_JSON.equals(baseMime);
            if (!isIcs && !isResearchJson) {
                return false;
            }
            final String canonicalMime = isIcs ? MIME_CALENDAR : MIME_JSON;

            synchronized (exportLock) {
                pendingExportContent = content;
                pendingExportIsResearch = isResearchJson;
            }

            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (isFinishing() || isDestroyed() || !isCurrentPageAllowed()) {
                        clearPendingExport();
                        return;
                    }
                    launchCreateDocument(trimmedName, canonicalMime);
                }
            });
            return true;
        }

        @JavascriptInterface
        public void openCloud() {
            if (!isCurrentPageAllowed()) {
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (isFinishing() || isDestroyed() || !isCurrentPageAllowed() || cloud == null) {
                        return;
                    }
                    cloud.openDialog();
                }
            });
        }

        @JavascriptInterface
        public String cloudSummary() {
            if (!isCurrentPageAllowed() || cloud == null) {
                return "";
            }
            return cloud.summary();
        }

        @JavascriptInterface
        public void openXiaomi() {
            if (!isCurrentPageAllowed()) {
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (isFinishing() || isDestroyed() || !isCurrentPageAllowed() || xiaomi == null) {
                        return;
                    }
                    xiaomi.openDialog();
                }
            });
        }

        @JavascriptInterface
        public String xiaomiSummary() {
            if (!isCurrentPageAllowed() || xiaomi == null) {
                return "";
            }
            return xiaomi.summary();
        }
    }

    private static String extractBaseMime(String mimeType) {
        int semi = mimeType.indexOf(';');
        String raw = semi >= 0 ? mimeType.substring(0, semi) : mimeType;
        return raw.trim().toLowerCase(Locale.US);
    }

    private static String buildErrorPayload(String message) {
        try {
            JSONObject err = new JSONObject();
            err.put("ok", false);
            err.put("status", 0);
            err.put("error", (message != null && !message.trim().isEmpty())
                    ? message.trim()
                    : "网络请求未成功，请稍后重试");
            return err.toString();
        } catch (JSONException e) {
            return "{\"ok\":false,\"status\":0,\"error\":\"Request failed\"}";
        }
    }

    @SuppressWarnings("deprecation")
    private void launchCreateDocument(String filename, String mimeType) {
        try {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(mimeType);
            intent.putExtra(Intent.EXTRA_TITLE, filename);
            startActivityForResult(intent, REQ_EXPORT_FILE);
        } catch (ActivityNotFoundException | SecurityException e) {
            clearPendingExport();
            Toast.makeText(this, "当前设备未找到可用的系统文件保存器", Toast.LENGTH_SHORT).show();
        }
    }

    private void clearPendingExport() {
        synchronized (exportLock) {
            pendingExportContent = null;
            pendingExportIsResearch = false;
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_EXPORT_FILE) {
            return;
        }
        final String contentToWrite;
        final boolean isResearch;
        synchronized (exportLock) {
            contentToWrite = pendingExportContent;
            isResearch = pendingExportIsResearch;
            pendingExportContent = null;
            pendingExportIsResearch = false;
        }
        if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null
                || contentToWrite == null) {
            return;
        }
        final Uri targetUri = data.getData();
        try {
            ioExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    boolean ok = false;
                    try (OutputStream out = getContentResolver().openOutputStream(targetUri)) {
                        if (out != null) {
                            out.write(contentToWrite.getBytes(StandardCharsets.UTF_8));
                            out.flush();
                            ok = true;
                        }
                    } catch (IOException | RuntimeException e) {
                        ok = false;
                    }
                    final boolean success = ok;
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (isFinishing() || isDestroyed()) {
                                return;
                            }
                            String msg;
                            if (!success) {
                                msg = "保存文件失败，请重试";
                            } else if (isResearch) {
                                msg = "已保存匿名科研试用数据包 (JSON)";
                            } else {
                                msg = "已保存每日闹钟日历文件 (.ics)，可导入系统日历";
                            }
                            Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show();
                        }
                    });
                }
            });
        } catch (RejectedExecutionException ignored) {
            // Activity shutting down
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @SuppressWarnings("deprecation")
    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        String defaultUserAgent = settings.getUserAgentString();
        if (defaultUserAgent == null) {
            defaultUserAgent = "";
        }
        if (!defaultUserAgent.contains(UA_SUFFIX)) {
            settings.setUserAgentString(defaultUserAgent + UA_SUFFIX);
        }

        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, false);

        webView.addJavascriptInterface(new WananNativeBridge(), "WananNative");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress >= 100) {
                    progressBar.setProgress(100);
                    progressBar.setVisibility(View.GONE);
                } else {
                    if (progressBar.getVisibility() != View.VISIBLE) {
                        progressBar.setVisibility(View.VISIBLE);
                    }
                    progressBar.setProgress(Math.max(8, newProgress));
                }
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view,
                    WebResourceRequest request) {
                if (request == null || request.getUrl() == null) {
                    return emptyResponse(403, "Forbidden");
                }
                return serveOfflineAsset(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) {
                    return true;
                }
                return handleUriNavigation(request.getUrl());
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                currentPageUrl = url != null ? url : "";
                if (url != null) {
                    Uri parsed = Uri.parse(url);
                    if (isAllowedAppUri(parsed)) {
                        lastTargetUrl = url;
                    }
                }
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                currentPageUrl = url != null ? url : "";
                progressBar.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                super.doUpdateVisitedHistory(view, url, isReload);
                if (url != null) {
                    currentPageUrl = url;
                    if (isAllowedAppUri(Uri.parse(url))) {
                        lastTargetUrl = url;
                    }
                }
            }

            @Override
            public void onReceivedError(
                    WebView view,
                    WebResourceRequest request,
                    WebResourceError error) {
                // Offline-first shell: never kick the user to an offline error page
                // when airplane mode or weak campus Wi-Fi blocks subresources.
                if (request != null && request.isForMainFrame()) {
                    progressBar.setVisibility(View.GONE);
                }
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(
                    String url,
                    String userAgent,
                    String contentDisposition,
                    String mimeType,
                    long contentLength) {
                if (url == null || url.isEmpty()) {
                    return;
                }
                openExternalUri(Uri.parse(url));
            }
        });
    }

    private WebResourceResponse serveOfflineAsset(Uri uri) {
        if (!isAllowedAppUri(uri)) {
            return emptyResponse(403, "Forbidden");
        }
        String path = uri.getPath();
        if (path == null || path.isEmpty()) {
            path = "/";
        }
        String assetName;
        String mimeType;
        if ("/".equals(path) || "/sleep".equals(path) || "/sleep/".equals(path)) {
            assetName = "app/index.html";
            mimeType = "text/html";
        } else if ("/app.js".equals(path)) {
            assetName = "app/app.js";
            mimeType = "application/javascript";
        } else if ("/app.css".equals(path)) {
            assetName = "app/app.css";
            mimeType = "text/css";
        } else {
            return emptyResponse(404, "Not Found");
        }

        try {
            InputStream stream = getAssets().open(assetName);
            return new WebResourceResponse(
                    mimeType,
                    "UTF-8",
                    200,
                    "OK",
                    NO_STORE_HEADERS,
                    stream);
        } catch (IOException e) {
            return emptyResponse(404, "Not Found");
        }
    }

    private static WebResourceResponse emptyResponse(int statusCode, String reasonPhrase) {
        return new WebResourceResponse(
                "text/plain",
                "UTF-8",
                statusCode,
                reasonPhrase,
                NO_STORE_HEADERS,
                new ByteArrayInputStream(new byte[0]));
    }

    private boolean handleUriNavigation(Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null) {
            return true;
        }
        String lowerScheme = scheme.toLowerCase(Locale.US);

        if ("bark".equals(lowerScheme)
                || "ntfy".equals(lowerScheme)
                || "mailto".equals(lowerScheme)
                || "tel".equals(lowerScheme)
                || "sms".equals(lowerScheme)) {
            openExternalUri(uri);
            return true;
        }

        if ("http".equals(lowerScheme) || "https".equals(lowerScheme)) {
            if (isAllowedAppUri(uri)) {
                lastTargetUrl = uri.toString();
                return false;
            }
            openExternalUri(uri);
            return true;
        }

        if ("file".equals(lowerScheme)
                || "content".equals(lowerScheme)
                || "javascript".equals(lowerScheme)
                || "data".equals(lowerScheme)
                || "blob".equals(lowerScheme)) {
            return true;
        }

        openExternalUri(uri);
        return true;
    }

    private boolean isAllowedAppUri(Uri uri) {
        if (uri == null) {
            return false;
        }
        String scheme = uri.getScheme();
        String host = uri.getHost();
        int port = uri.getPort();
        return "https".equalsIgnoreCase(scheme)
                && ALLOWED_HOST.equalsIgnoreCase(host)
                && uri.getEncodedUserInfo() == null
                && (port == -1 || port == 443);
    }

    private void openExternalUri(Uri uri) {
        if (uri == null || uri.getScheme() == null) {
            return;
        }
        String lowerScheme = uri.getScheme().toLowerCase(Locale.US);
        if ("blob".equals(lowerScheme)) {
            Toast.makeText(this, "请直接点击页面内导出按钮保存到手机文件", Toast.LENGTH_SHORT).show();
            return;
        }
        if ("file".equals(lowerScheme)
                || "content".equals(lowerScheme)
                || "javascript".equals(lowerScheme)
                || "data".equals(lowerScheme)) {
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(this, buildMissingAppMessage(lowerScheme), Toast.LENGTH_SHORT).show();
        }
    }

    private String buildMissingAppMessage(String scheme) {
        if ("bark".equals(scheme)) {
            return "未检测到 Bark 应用，可改用 ntfy 或日历闹钟提醒";
        }
        if ("ntfy".equals(scheme)) {
            return "未检测到 ntfy 应用，请先安装后再打开提醒链接";
        }
        if ("mailto".equals(scheme)) {
            return "未检测到系统邮件应用";
        }
        return "未找到可打开此链接的系统应用";
    }

    private boolean isNetworkAvailable() {
        try {
            ConnectivityManager cm =
                    (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) {
                return false;
            }
            Network active = cm.getActiveNetwork();
            if (active == null) {
                return false;
            }
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (RuntimeException e) {
            return false;
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
        if (isNetworkAvailable()) {
            if (xiaomi != null) {
                xiaomi.sync(false);
            }
            if (cloud != null) {
                cloud.sync(false);
            }
        }
    }

    @Override
    protected void onPause() {
        lastBackPressAtMs = 0L;
        CookieManager.getInstance().flush();
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onStop() {
        CookieManager.getInstance().flush();
        super.onStop();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (lastTargetUrl != null) {
            outState.putString(STATE_LAST_URL, lastTargetUrl);
        }
        outState.putBoolean(STATE_NIGHT_THEME, currentNightTheme);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null) {
            try {
                webView.evaluateJavascript(
                        "(function(){try{return !!(window.__wananHandleBack&&window.__wananHandleBack());}catch(e){return false;}})()",
                        new ValueCallback<String>() {
                            @Override
                            public void onReceiveValue(String value) {
                                if (isFinishing() || isDestroyed()) {
                                    return;
                                }
                                if ("true".equals(value)) {
                                    lastBackPressAtMs = 0L;
                                    if (webView != null) {
                                        long now = SystemClock.elapsedRealtime();
                                        if (lastClockTickAtMs == 0L
                                                || (now - lastClockTickAtMs) >= CLOCK_TICK_DEDUP_MS) {
                                            lastClockTickAtMs = now;
                                            webView.performHapticFeedback(
                                                    HapticFeedbackConstants.CLOCK_TICK, 0);
                                        }
                                    }
                                    return;
                                }
                                handleFallbackBackNavigation();
                            }
                        });
                return;
            } catch (RuntimeException e) {
                handleFallbackBackNavigation();
                return;
            }
        }
        handleFallbackBackNavigation();
    }

    private void handleFallbackBackNavigation() {
        if (webView != null && webView.canGoBack()) {
            lastBackPressAtMs = 0L;
            webView.goBack();
            return;
        }
        long now = SystemClock.elapsedRealtime();
        if (lastBackPressAtMs > 0L && (now - lastBackPressAtMs) <= BACK_EXIT_WINDOW_MS) {
            lastBackPressAtMs = 0L;
            if (exitToast != null) {
                exitToast.cancel();
                exitToast = null;
            }
            finish();
            return;
        }
        lastBackPressAtMs = now;
        if (exitToast != null) {
            exitToast.cancel();
        }
        exitToast = Toast.makeText(this, "再按一次退出晚安小记", Toast.LENGTH_SHORT);
        exitToast.show();
    }

    @Override
    protected void onDestroy() {
        unregisterNetworkObserver();
        clearPendingExport();
        if (xiaomi != null) {
            xiaomi.destroy();
            xiaomi = null;
        }
        if (cloud != null) {
            cloud.destroy();
            cloud = null;
        }
        ioExecutor.shutdownNow();
        if (exitToast != null) {
            exitToast.cancel();
            exitToast = null;
        }
        if (webView != null) {
            if (rootLayout != null) {
                rootLayout.removeView(webView);
            }
            webView.stopLoading();
            webView.removeJavascriptInterface("WananNative");
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.setDownloadListener(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
