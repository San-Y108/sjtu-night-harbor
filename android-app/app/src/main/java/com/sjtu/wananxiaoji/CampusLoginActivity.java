package com.sjtu.wananxiaoji;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import org.json.JSONObject;
import org.json.JSONTokener;

import java.net.URI;
import java.util.ArrayList;

/**
 * Isolated official campus login WebView.
 * Strictly zero JS-to-native bridge exposed; harmonizes with app night_theme preference.
 */
public final class CampusLoginActivity extends Activity {

    private static final int WARM_BG = 0xFFFAF9F5;
    private static final int WARM_TEXT = 0xFF252320;
    private static final int WARM_SURFACE = 0xFFEFECE3;
    private static final int NIGHT_BG = 0xFF131519;
    private static final int NIGHT_TEXT = 0xFFE7E2D8;
    private static final int NIGHT_SURFACE = 0xFF1F232A;

    private static final String EXTRA_OPEN_PAGE = "open_page";

    private WebView web;
    private TextView status;
    private Button read;
    private String source;
    private boolean waitingForApp;
    private boolean isNight;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ArrayList<WebView> popups = new ArrayList<>();

    private boolean isAcademic() {
        return CampusData.SOURCE_COURSES.equals(source) || CampusData.SOURCE_EXAMS.equals(source);
    }

    private String safeLabel(String value) {
        try {
            URI uri = URI.create(value);
            return uri.getScheme() + "://" + (uri.getHost() == null ? "" : uri.getHost());
        } catch (Exception invalid) {
            return "无法识别的地址";
        }
    }

    private void returnToApp() {
        String targetPage = CampusData.SOURCE_COURSES.equals(source) ? "tonight" : "campus";
        setResult(Activity.RESULT_OK, new Intent().putExtra(EXTRA_OPEN_PAGE, targetPage));
        Intent intent = new Intent(this, MainActivity.class)
                .putExtra(EXTRA_OPEN_PAGE, targetPage)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        startActivity(intent);
        finish();
    }

    private void setStatus(String message) {
        if (!isDestroyed() && !isFinishing() && status != null) {
            status.setText(message);
        }
    }

    private JSONObject captureCookies() {
        String currentUrl = web != null && web.getUrl() != null ? web.getUrl() : "";
        JSONObject value = CampusSync.capture(source, currentUrl);
        try {
            if (web != null) {
                value.put("_userAgent", web.getSettings().getUserAgentString());
            }
        } catch (Exception ignored) {
            // Best-effort UA copy
        }
        return value;
    }

    private void onReadResult(String message) {
        if (isDestroyed() || isFinishing()) {
            return;
        }
        read.setEnabled(true);
        setStatus(message);
        if (message != null && message.startsWith("读取成功")) {
            setResult(Activity.RESULT_OK, new Intent().putExtra(
                    EXTRA_OPEN_PAGE,
                    CampusData.SOURCE_COURSES.equals(source) ? "tonight" : "campus"));
            new AlertDialog.Builder(this)
                    .setTitle("读取结果")
                    .setMessage(message)
                    .setPositiveButton(
                            CampusData.SOURCE_COURSES.equals(source) ? "返回今晚" : "返回核对校园日程",
                            (d, w) -> returnToApp())
                    .setNegativeButton("留在这里", null)
                    .show();
        }
    }

    private boolean navigate(WebView view, String url) {
        String parent = web != null && web.getUrl() != null ? web.getUrl() : "";
        if (CampusNavigation.appLogin(parent, url)) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))
                        .addCategory(Intent.CATEGORY_BROWSABLE));
                waitingForApp = true;
                setStatus("请在交我办确认登录，完成后返回此页。网页会继续完成登录。");
            } catch (ActivityNotFoundException unavailable) {
                setStatus("暂未找到可接收登录的交我办。可以在官方页面切换为 jAccount 密码或短信登录。");
            }
            return true;
        }
        String safe = CampusNavigation.https(url);
        if (safe.isEmpty()) {
            setStatus("没有打开这次跳转(" + safeLabel(url) + ")。仅支持学校/学习通官方网页，以及官方页面发起的交我办登录确认。");
            return true;
        }
        if (view != web || !safe.equals(url)) {
            web.loadUrl(safe);
            return true;
        }
        return false;
    }

    private WebViewClient buildClient() {
        return new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return request == null || request.getUrl() == null
                        || navigate(view, request.getUrl().toString());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return navigate(view, url);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame() && error != null) {
                    setStatus("网页暂未打开(" + error.getErrorCode() + "): "
                            + error.getDescription() + "。可换入口或重试。");
                }
            }

            @Override
            public void onReceivedHttpError(
                    WebView view,
                    WebResourceRequest request,
                    WebResourceResponse response) {
                if (request != null && request.isForMainFrame() && response != null) {
                    setStatus("官方页面暂时返回 " + response.getStatusCode() + "。可换入口或重试。");
                }
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler sslHandler, SslError error) {
                sslHandler.cancel();
                setStatus("此页面的安全连接未通过验证，已停止加载。请检查手机时间或网络后重试。");
            }
        };
    }

    @SuppressWarnings("deprecation")
    private void applyChromeTheme(int bgColor) {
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

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                int lightBars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(isNight ? 0 : lightBars, lightBars);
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
    }

    private void styleButton(Button btn, int surfaceColor, int textColor) {
        btn.setAllCaps(false);
        btn.setTextColor(textColor);
        btn.setBackgroundColor(surfaceColor);
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        source = CampusData.canonicalSourceId(getIntent().getStringExtra("source"));
        if (source.isEmpty()) {
            finish();
            return;
        }

        isNight = getSharedPreferences("wanan-state", Context.MODE_PRIVATE)
                .getBoolean(CampusSync.KEY_NIGHT_THEME, false);
        int bgColor = isNight ? NIGHT_BG : WARM_BG;
        int textColor = isNight ? NIGHT_TEXT : WARM_TEXT;
        int surfaceColor = isNight ? NIGHT_SURFACE : WARM_SURFACE;
        applyChromeTheme(bgColor);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(bgColor);
        root.setFitsSystemWindows(true);

        LinearLayout bar = new LinearLayout(this);
        bar.setBackgroundColor(bgColor);
        bar.setPadding(12, 10, 12, 6);

        Button back = new Button(this);
        back.setText("返回");
        styleButton(back, surfaceColor, textColor);
        back.setOnClickListener(v -> finish());
        bar.addView(back);

        read = new Button(this);
        read.setText("登录后读取并导入");
        styleButton(read, surfaceColor, textColor);
        LinearLayout.LayoutParams readParams = new LinearLayout.LayoutParams(
                0,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                1f);
        readParams.setMargins(10, 0, 0, 0);
        bar.addView(read, readParams);
        root.addView(bar);

        status = new TextView(this);
        status.setTextSize(12);
        status.setTextColor(textColor);
        status.setBackgroundColor(bgColor);
        status.setPadding(16, 4, 16, 8);
        status.setText("在官方页面完成本人登录，再点击上方读取。仅以只读方式导入课表、考试、预约或作业信息。");

        if (isAcademic()) {
            LinearLayout entries = new LinearLayout(this);
            entries.setBackgroundColor(bgColor);
            entries.setPadding(12, 0, 12, 4);
            Button portal = new Button(this);
            portal.setText("学在交大");
            styleButton(portal, surfaceColor, textColor);
            entries.addView(portal, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            Button legacy = new Button(this);
            legacy.setText("教学信息服务网");
            styleButton(legacy, surfaceColor, textColor);
            LinearLayout.LayoutParams legacyParams = new LinearLayout.LayoutParams(
                    0,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    1f);
            legacyParams.setMargins(10, 0, 0, 0);
            entries.addView(legacy, legacyParams);
            root.addView(entries);

            portal.setOnClickListener(v -> {
                setStatus("请在学在交大官方页面完成登录。");
                web.loadUrl(CampusData.SOURCE_COURSES.equals(source)
                        ? "https://j.sjtu.edu.cn/app/ui/timetable"
                        : "https://j.sjtu.edu.cn/app/ui/exam");
            });
            legacy.setOnClickListener(v -> web.loadUrl("https://i.sjtu.edu.cn/jaccountlogin"));
        }

        if (CampusData.SOURCE_CHAOXING.equals(source)) {
            LinearLayout entries = new LinearLayout(this);
            entries.setBackgroundColor(bgColor);
            entries.setPadding(12, 0, 12, 4);
            Button courses = new Button(this);
            courses.setText("我的课程");
            styleButton(courses, surfaceColor, textColor);
            entries.addView(courses, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            Button tasks = new Button(this);
            tasks.setText("我的作业");
            styleButton(tasks, surfaceColor, textColor);
            LinearLayout.LayoutParams tasksParams = new LinearLayout.LayoutParams(
                    0,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    1f);
            tasksParams.setMargins(10, 0, 0, 0);
            entries.addView(tasks, tasksParams);
            root.addView(entries);

            courses.setOnClickListener(v -> {
                setStatus("在官方页面看到本人课程后，点击上方读取。");
                web.loadUrl("https://i.chaoxing.com/base?t=" + System.currentTimeMillis());
            });
            tasks.setOnClickListener(v -> {
                setStatus("等待官方作业列表加载完成，再点击上方读取。这里只导入当前列表，未显示的记录保留。");
                web.loadUrl("https://mooc1-api.chaoxing.com/mooc-ans/mooc2/work/all-task");
            });
        }

        root.addView(status);

        final ProgressBar progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        root.addView(progress, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 5));

        web = new WebView(this);
        web.setBackgroundColor(bgColor);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(true);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView v, int p) {
                progress.setProgress(p);
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean dialog, boolean gesture, Message message) {
                if (!gesture || popups.size() >= 8) {
                    return false;
                }
                WebView popup = new WebView(CampusLoginActivity.this);
                popup.getSettings().setAllowFileAccess(false);
                popup.getSettings().setAllowContentAccess(false);
                popups.add(popup);
                popup.setWebViewClient(buildClient());
                WebView.WebViewTransport transport = (WebView.WebViewTransport) message.obj;
                transport.setWebView(popup);
                message.sendToTarget();
                return true;
            }
        });
        web.setWebViewClient(buildClient());
        web.setDownloadListener((url, ua, cd, mime, size) -> setStatus("这里用于登录和读取；资料下载请使用官方应用。"));
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(root);

        read.setOnClickListener(v -> triggerRead());

        String startUrl;
        if (CampusData.SOURCE_CHAOXING.equals(source)) {
            startUrl = "https://passport2.chaoxing.com/login?loginType=1&newversion=true&fid=-1";
        } else if (CampusData.SOURCE_VENUE.equals(source)) {
            startUrl = "https://sports.sjtu.edu.cn/pc/";
        } else if (CampusData.SOURCE_COURSES.equals(source)) {
            startUrl = "https://j.sjtu.edu.cn/app/ui/timetable";
        } else {
            startUrl = "https://j.sjtu.edu.cn/app/ui/exam";
        }
        web.loadUrl(startUrl);
    }

    private void triggerRead() {
        if (isAcademic()) {
            String current = web.getUrl() == null ? "" : web.getUrl();
            if (!current.startsWith("https://i.sjtu.edu.cn/")
                    && !current.startsWith("https://j.sjtu.edu.cn/")) {
                setStatus("还停在登录页，请先在官方页面完成登录，看到自己的课表/考试后再读取。");
                return;
            }
        }
        CookieManager.getInstance().flush();
        read.setEnabled(false);
        setStatus("正在验证登录和读取数据，请稍候...");

        final String page = web.getUrl() == null ? "" : web.getUrl();
        if (CampusData.SOURCE_CHAOXING.equals(source) && ChaoxingPageScript.listUrl(page)) {
            web.evaluateJavascript(ChaoxingPageScript.build(), new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String value) {
                    if (isDestroyed() || isFinishing()) {
                        return;
                    }
                    if (!page.equals(web.getUrl())) {
                        onReadResult("读取时页面发生跳转，请先完成官方登录。");
                        return;
                    }
                    try {
                        Object decoded = new JSONTokener(value == null ? "null" : value).nextValue();
                        JSONObject payload = new JSONObject((String) decoded);
                        if (payload.has("error")) {
                            onReadResult(payload.getString("error"));
                            return;
                        }
                        onReadResult(CampusSync.fromChaoxingPage(
                                CampusLoginActivity.this,
                                payload.getString("html"),
                                captureCookies()));
                    } catch (Exception error) {
                        onReadResult("当前作业列表未读取成功，请等待官方页面加载完成后再试。");
                    }
                }
            });
            return;
        }

        if (isAcademic()) {
            final JSONObject term = CampusSync.term(this);
            CampusPageReader.read(this, web, source, term, new CampusPageReader.Done() {
                @Override
                public void done(JSONObject payload, String error) {
                    if (isDestroyed() || isFinishing()) {
                        return;
                    }
                    if (payload == null) {
                        read.setEnabled(true);
                        setStatus(error);
                        return;
                    }
                    String message = CampusSync.fromPage(
                            CampusLoginActivity.this,
                            source,
                            payload,
                            captureCookies(),
                            term);
                    onReadResult(message);
                }
            });
            return;
        }

        CampusSync.sync(this, source, captureCookies(), message -> runOnUiThread(() -> onReadResult(message)));
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (isDestroyed() || isFinishing() || read.isEnabled()) {
                    return;
                }
                JSONObject info = CampusSync.rawStatusMap(CampusLoginActivity.this).optJSONObject(source);
                if (info != null) {
                    String msg = CampusData.safeStr(info, "message");
                    if (!msg.isEmpty()) {
                        setStatus(msg);
                    }
                }
                handler.postDelayed(this, 500L);
            }
        }, 500L);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
            if (waitingForApp) {
                waitingForApp = false;
                setStatus("已返回。请等待官方网页完成登录；若还停在确认页，可按页面提示重试。");
            }
        }
    }

    @Override
    protected void onPause() {
        if (web != null) {
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        for (WebView popup : popups) {
            popup.stopLoading();
            popup.destroy();
        }
        popups.clear();
        if (web != null) {
            web.stopLoading();
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
