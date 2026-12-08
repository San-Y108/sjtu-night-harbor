package com.sjtu.wananxiaoji;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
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
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import java.util.Locale;

public class MainActivity extends Activity {

    private static final String ALLOWED_HOST = "sjtu-sleep-app.vercel.app";
    private static final String ENTRY_URL = "https://sjtu-sleep-app.vercel.app/sleep?client=android-apk";
    private static final String UA_SUFFIX = " WananXiaojiAndroid/1.3.0";
    private static final String OFFLINE_BASE_URL = "https://offline.wananxiaoji.local/";
    private static final String OFFLINE_SCHEME = "wanan-offline";
    private static final String STATE_LAST_URL = "last_target_url";
    private static final String STATE_NIGHT_THEME = "night_theme";
    private static final long BACK_EXIT_WINDOW_MS = 1800L;
    private static final long CLOCK_TICK_DEDUP_MS = 45L;

    private static final int WARM_BG_COLOR = 0xFFFAF9F5;
    private static final int NIGHT_BG_COLOR = 0xFF131519;
    private static final int SAGE_ACCENT_COLOR = 0xFF2F5E40;
    private static final int PROGRESS_TRACK_COLOR = 0xFFE8E4D8;

    private FrameLayout rootLayout;
    private WebView webView;
    private ProgressBar progressBar;
    private String lastTargetUrl = ENTRY_URL;
    private boolean showingOfflinePage = false;
    private boolean pendingMainFrameError = false;
    private int offlineRetryTapCount = 0;
    private boolean currentNightTheme = false;
    private boolean systemThemeApplied = false;
    private long lastBackPressAtMs = 0L;
    private long lastClockTickAtMs = 0L;
    private Toast exitToast;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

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

        webView.loadUrl(lastTargetUrl);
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
        if (webView == null) {
            return false;
        }
        String curUrl = webView.getUrl();
        if (showingOfflinePage) {
            return curUrl == null
                    || curUrl.startsWith(OFFLINE_BASE_URL)
                    || isAllowedAppUri(Uri.parse(curUrl));
        }
        return curUrl != null && isAllowedAppUri(Uri.parse(curUrl));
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
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (isFinishing() || isDestroyed() || !isCurrentPageAllowed()) {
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
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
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
        cookieManager.setAcceptThirdPartyCookies(webView, true);

        webView.addJavascriptInterface(new WananNativeBridge(), "WananNative");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (showingOfflinePage) {
                    progressBar.setVisibility(View.GONE);
                    return;
                }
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
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) {
                    return false;
                }
                return handleUriNavigation(request.getUrl());
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (url != null && (url.startsWith(OFFLINE_BASE_URL) || "about:blank".equals(url))) {
                    progressBar.setVisibility(View.GONE);
                    return;
                }
                pendingMainFrameError = false;
                if (url != null) {
                    Uri parsed = Uri.parse(url);
                    if (isAllowedAppUri(parsed) && !isIcsDownloadUri(parsed)) {
                        lastTargetUrl = url;
                    }
                }
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
                if (url != null && (url.startsWith(OFFLINE_BASE_URL) || "about:blank".equals(url))) {
                    if (pendingMainFrameError) {
                        showingOfflinePage = true;
                        pendingMainFrameError = false;
                    }
                    return;
                }
                if (url != null && !pendingMainFrameError) {
                    showingOfflinePage = false;
                    offlineRetryTapCount = 0;
                    CookieManager.getInstance().flush();
                }
            }

            @Override
            public void onReceivedError(
                    WebView view,
                    WebResourceRequest request,
                    WebResourceError error) {
                if (request == null || !request.isForMainFrame()) {
                    return;
                }
                Uri failedUri = request.getUrl();
                if (failedUri != null) {
                    String failedUrl = failedUri.toString();
                    if (failedUrl.startsWith(OFFLINE_BASE_URL) || "about:blank".equals(failedUrl)) {
                        return;
                    }
                    if (isAllowedAppUri(failedUri) && !isIcsDownloadUri(failedUri)) {
                        lastTargetUrl = failedUrl;
                    }
                }
                if (error != null && error.getDescription() != null) {
                    String desc = error.getDescription().toString();
                    if (desc.contains("ERR_ABORTED")) {
                        return;
                    }
                }
                showOfflinePage();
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

    private boolean handleUriNavigation(Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null) {
            return false;
        }
        String lowerScheme = scheme.toLowerCase(Locale.US);

        if (OFFLINE_SCHEME.equals(lowerScheme)) {
            if ("retry".equalsIgnoreCase(uri.getHost())) {
                retryLastPage();
            }
            return true;
        }

        if ("bark".equals(lowerScheme)
                || "ntfy".equals(lowerScheme)
                || "mailto".equals(lowerScheme)
                || "tel".equals(lowerScheme)
                || "sms".equals(lowerScheme)) {
            openExternalUri(uri);
            return true;
        }

        if ("http".equals(lowerScheme) || "https".equals(lowerScheme)) {
            if (isIcsDownloadUri(uri)) {
                openExternalUri(uri);
                return true;
            }
            if (isAllowedAppUri(uri)) {
                showingOfflinePage = false;
                offlineRetryTapCount = 0;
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
        return "https".equalsIgnoreCase(scheme)
                && ALLOWED_HOST.equalsIgnoreCase(host);
    }

    private boolean isIcsDownloadUri(Uri uri) {
        if (uri == null) {
            return false;
        }
        String path = uri.getPath();
        if (path == null) {
            return false;
        }
        String lowerPath = path.toLowerCase(Locale.US);
        return lowerPath.endsWith(".ics")
                || lowerPath.contains("/api/sleep-app/push/alarm.ics")
                || lowerPath.contains("/api/calendar/winddown.ics");
    }

    private void openExternalUri(Uri uri) {
        if (uri == null || uri.getScheme() == null) {
            return;
        }
        String lowerScheme = uri.getScheme().toLowerCase(Locale.US);
        if ("blob".equals(lowerScheme)) {
            Toast.makeText(this, "此类本地导出文件请用系统浏览器打开网页版保存", Toast.LENGTH_SHORT).show();
            return;
        }
        if ("file".equals(lowerScheme)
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

    private void retryLastPage() {
        if (webView == null) {
            return;
        }
        webView.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK, 0);
        if (!isNetworkAvailable() && offlineRetryTapCount == 0) {
            offlineRetryTapCount++;
            webView.evaluateJavascript("window.showRetryNotice && window.showRetryNotice();", null);
            return;
        }
        offlineRetryTapCount = 0;
        showingOfflinePage = false;
        progressBar.setVisibility(View.VISIBLE);
        webView.loadUrl(lastTargetUrl != null ? lastTargetUrl : ENTRY_URL);
    }

    private boolean isNetworkAvailable() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) {
                return true;
            }
            Network active = cm.getActiveNetwork();
            if (active == null) {
                return false;
            }
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (RuntimeException e) {
            return true;
        }
    }

    private void showOfflinePage() {
        pendingMainFrameError = true;
        showingOfflinePage = true;
        offlineRetryTapCount = 0;
        applySystemTheme(false);
        progressBar.setVisibility(View.GONE);
        webView.stopLoading();
        webView.loadDataWithBaseURL(
                OFFLINE_BASE_URL,
                OFFLINE_HTML,
                "text/html",
                "UTF-8",
                OFFLINE_BASE_URL);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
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
        if (!showingOfflinePage && webView != null) {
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
                                        if (lastClockTickAtMs == 0L || (now - lastClockTickAtMs) >= CLOCK_TICK_DEDUP_MS) {
                                            lastClockTickAtMs = now;
                                            webView.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK, 0);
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
        if (webView != null && !showingOfflinePage && webView.canGoBack()) {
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

    private static final String OFFLINE_HTML = """
            <!doctype html>
            <html lang="zh-CN">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
              <title>晚安小记 离线安抚</title>
              <style>
                * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
                html, body {
                  margin: 0;
                  padding: 0;
                  min-height: 100%;
                  background: #FAF9F5;
                  color: #242925;
                  font-family: -apple-system, BlinkMacSystemFont, "Noto Sans SC", "PingFang SC", sans-serif;
                }
                body {
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  padding: 24px 18px 32px;
                }
                .card {
                  width: 100%;
                  max-width: 390px;
                  background: #FFFFFF;
                  border: 1px solid #E7E3D7;
                  border-radius: 26px;
                  padding: 28px 22px 24px;
                  box-shadow: 0 10px 30px rgba(47, 94, 64, 0.06);
                  text-align: center;
                }
                .badge {
                  display: inline-block;
                  padding: 5px 12px;
                  border-radius: 999px;
                  background: #EEF3EF;
                  color: #2F5E40;
                  font-size: 12px;
                  font-weight: 600;
                  letter-spacing: 0.04em;
                }
                h1 {
                  margin: 14px 0 8px;
                  font-size: 21px;
                  line-height: 1.35;
                  font-weight: 700;
                  color: #1F2621;
                }
                .subtitle {
                  margin: 0;
                  font-size: 14px;
                  line-height: 1.65;
                  color: #5C675F;
                }
                .stage {
                  margin: 26px auto 14px;
                  width: 196px;
                  height: 196px;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  position: relative;
                }
                .ring-outer {
                  position: absolute;
                  width: 184px;
                  height: 184px;
                  border-radius: 50%;
                  background: #E7EFE9;
                  opacity: 0.72;
                  transform: scale(0.76);
                  will-change: transform, opacity;
                }
                .ring-inner {
                  position: relative;
                  width: 136px;
                  height: 136px;
                  border-radius: 50%;
                  background: #2F5E40;
                  color: #FAF9F5;
                  display: flex;
                  flex-direction: column;
                  align-items: center;
                  justify-content: center;
                  transform: scale(0.84);
                  will-change: transform;
                  box-shadow: 0 8px 22px rgba(47, 94, 64, 0.22);
                }
                .phase {
                  font-size: 16px;
                  font-weight: 600;
                  letter-spacing: 0.05em;
                }
                .count {
                  margin-top: 4px;
                  font-size: 28px;
                  font-weight: 700;
                  font-variant-numeric: tabular-nums;
                }
                .rhythm {
                  margin: 4px 0 0;
                  font-size: 13px;
                  color: #46574C;
                }
                .bar-wrap {
                  margin: 14px auto 8px;
                  width: 100%;
                  height: 6px;
                  border-radius: 999px;
                  background: #EFECE3;
                  overflow: hidden;
                }
                .bar-fill {
                  height: 100%;
                  width: 0%;
                  border-radius: 999px;
                  background: #2F5E40;
                }
                .meta {
                  font-size: 12px;
                  color: #6B756E;
                  min-height: 18px;
                }
                .note {
                  margin: 16px 0 18px;
                  padding: 11px 13px;
                  border-radius: 14px;
                  background: #F6F4EC;
                  color: #4B554E;
                  font-size: 13px;
                  line-height: 1.55;
                }
                .notice {
                  display: none;
                  margin: 0 0 12px;
                  padding: 9px 12px;
                  border-radius: 12px;
                  background: #EEF3EF;
                  color: #2F5E40;
                  font-size: 12.5px;
                  line-height: 1.5;
                }
                .actions {
                  display: flex;
                  gap: 10px;
                }
                .btn {
                  flex: 1;
                  display: inline-flex;
                  align-items: center;
                  justify-content: center;
                  min-height: 46px;
                  border-radius: 14px;
                  font-size: 15px;
                  font-weight: 600;
                  text-decoration: none;
                  border: 0;
                  cursor: pointer;
                  user-select: none;
                  -webkit-user-select: none;
                  transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.14s ease, background-color 0.14s ease;
                  will-change: transform;
                }
                .btn:active {
                  transform: scale(0.97);
                  opacity: 0.92;
                }
                .btn-primary {
                  background: #2F5E40;
                  color: #FAF9F5;
                }
                .btn-secondary {
                  background: #EEF3EF;
                  color: #2F5E40;
                  max-width: 120px;
                }
              </style>
            </head>
            <body>
              <main class="card">
                <span class="badge">晚安小记 离线模式</span>
                <h1>暂时没有连上网络</h1>
                <p class="subtitle">你的记录不会丢失。先跟着做一轮 15 秒 4-4-7 慢呼吸，网络恢复后随时回到主页面。</p>

                <div class="stage" aria-live="polite">
                  <div class="ring-outer" id="ringOuter"></div>
                  <div class="ring-inner" id="ringInner">
                    <div class="phase" id="phaseText">慢慢吸气</div>
                    <div class="count" id="countText">4s</div>
                  </div>
                </div>

                <p class="rhythm" id="hintText">用鼻子轻柔吸气 4 秒 (4-4-7 共 15 秒)</p>
                <div class="bar-wrap"><div class="bar-fill" id="barFill"></div></div>
                <div class="meta" id="roundMeta">第 1 轮进行中，随时可暂停或重连</div>

                <div class="note">如果今晚没完成睡前小动作，我们又积累了一次经验。先让身体慢下来就好。</div>
                <div class="notice" id="retryNotice">目前还没检测到 Wi-Fi 或流量连接，呼吸节拍为你保留着；再点一次可强制尝试连接。</div>

                <div class="actions">
                  <button class="btn btn-secondary" type="button" id="toggleBtn">暂停</button>
                  <a class="btn btn-primary" href="wanan-offline://retry">重新连接</a>
                </div>
              </main>

              <script>
                (function () {
                  var CYCLE_MS = 15000;
                  var INHALE_MS = 4000;
                  var HOLD_MS = 4000;
                  var EXHALE_MS = 7000;

                  var ringOuter = document.getElementById("ringOuter");
                  var ringInner = document.getElementById("ringInner");
                  var phaseText = document.getElementById("phaseText");
                  var countText = document.getElementById("countText");
                  var hintText = document.getElementById("hintText");
                  var barFill = document.getElementById("barFill");
                  var roundMeta = document.getElementById("roundMeta");
                  var toggleBtn = document.getElementById("toggleBtn");
                  var retryNotice = document.getElementById("retryNotice");

                  function triggerHaptic(kind) {
                    try {
                      if (window.WananNative && typeof window.WananNative.hapticTick === "function") {
                        window.WananNative.hapticTick(kind);
                      }
                    } catch (e) {
                    }
                  }

                  var running = true;
                  var totalElapsed = 0;
                  var lastTick = Date.now();

                  function easeInOut(t) {
                    return 0.5 - 0.5 * Math.cos(Math.PI * t);
                  }

                  function render(ms) {
                    var completed = Math.floor(ms / CYCLE_MS);
                    var pos = ms % CYCLE_MS;
                    var progressPct = (pos / CYCLE_MS) * 100;
                    barFill.style.width = progressPct.toFixed(1) + "%";

                    var scaleInner = 0.84;
                    var scaleOuter = 0.76;
                    var outerOpacity = 0.58;

                    if (pos < INHALE_MS) {
                      var tIn = easeInOut(pos / INHALE_MS);
                      var remIn = Math.ceil((INHALE_MS - pos) / 1000);
                      phaseText.textContent = "慢慢吸气";
                      countText.textContent = remIn + "s";
                      hintText.textContent = "用鼻子轻柔吸气 4 秒 (4-4-7 共 15 秒)";
                      scaleInner = 0.84 + 0.20 * tIn;
                      scaleOuter = 0.76 + 0.28 * tIn;
                      outerOpacity = 0.58 + 0.30 * tIn;
                    } else if (pos < INHALE_MS + HOLD_MS) {
                      var remHold = Math.ceil((INHALE_MS + HOLD_MS - pos) / 1000);
                      phaseText.textContent = "轻柔停住";
                      countText.textContent = remHold + "s";
                      hintText.textContent = "放松肩膀与下巴，轻停 4 秒";
                      scaleInner = 1.04;
                      scaleOuter = 1.04;
                      outerOpacity = 0.88;
                    } else {
                      var exPos = pos - INHALE_MS - HOLD_MS;
                      var tEx = easeInOut(exPos / EXHALE_MS);
                      var remEx = Math.ceil((EXHALE_MS - exPos) / 1000);
                      phaseText.textContent = "缓缓呼气";
                      countText.textContent = remEx + "s";
                      hintText.textContent = "像吹凉热茶一样慢慢呼气 7 秒";
                      scaleInner = 1.04 - 0.20 * tEx;
                      scaleOuter = 1.04 - 0.28 * tEx;
                      outerOpacity = 0.88 - 0.30 * tEx;
                    }

                    ringInner.style.transform = "scale(" + scaleInner.toFixed(3) + ")";
                    ringOuter.style.transform = "scale(" + scaleOuter.toFixed(3) + ")";
                    ringOuter.style.opacity = outerOpacity.toFixed(3);

                    if (!running) {
                      roundMeta.textContent = "已暂停 (已完成 " + completed + " 轮)";
                    } else if (completed > 0) {
                      roundMeta.textContent = "已完成 " + completed + " 轮 15 秒慢呼吸，继续第 " + (completed + 1) + " 轮";
                    } else {
                      roundMeta.textContent = "第 1 轮进行中，随时可暂停或重连";
                    }
                  }

                  toggleBtn.addEventListener("click", function () {
                    triggerHaptic("light");
                    running = !running;
                    lastTick = Date.now();
                    toggleBtn.textContent = running ? "暂停" : "继续";
                    render(totalElapsed);
                  });

                  window.showRetryNotice = function () {
                    retryNotice.style.display = "block";
                  };

                  render(0);
                  setInterval(function () {
                    var now = Date.now();
                    if (running) {
                      totalElapsed += Math.max(0, Math.min(250, now - lastTick));
                      render(totalElapsed);
                    }
                    lastTick = now;
                  }, 50);
                })();
              </script>
            </body>
            </html>
            """;
}
