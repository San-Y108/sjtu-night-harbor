package com.sjtu.wananxiaoji;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.webkit.ValueCallback;
import android.webkit.WebView;

import org.json.JSONObject;
import org.json.JSONTokener;

import java.util.UUID;

/**
 * Owner-initiated page reader for CampusLoginActivity (zero JavascriptInterface exposed).
 */
final class CampusPageReader {

    interface Done {
        void done(JSONObject payload, String error);
    }

    private CampusPageReader() {
    }

    static void read(
            final Activity activity,
            final WebView web,
            final String source,
            final JSONObject term,
            final Done done) {
        final String key = "__wanan_read_" + UUID.randomUUID().toString().replace("-", "");
        final Handler handler = new Handler(Looper.getMainLooper());
        final long until = System.currentTimeMillis() + 200_000L;
        web.evaluateJavascript(CampusPageScript.build(key, source, term), null);

        final Runnable poll = new Runnable() {
            @Override
            public void run() {
                if (activity.isDestroyed() || activity.isFinishing()) {
                    return;
                }
                String current = web.getUrl();
                if (current == null
                        || !(current.startsWith("https://i.sjtu.edu.cn/")
                                || current.startsWith("https://j.sjtu.edu.cn/"))) {
                    done.done(null, "读取过程中页面发生跳转，请先完成官方登录再读取。");
                    return;
                }
                if (System.currentTimeMillis() > until) {
                    web.evaluateJavascript("delete window[" + JSONObject.quote(key) + "]", null);
                    done.done(null, "这次读取超时，原有记录保留。请稍后重试。");
                    return;
                }
                final Runnable self = this;
                web.evaluateJavascript(
                        "JSON.stringify(window[" + JSONObject.quote(key) + "]||null)",
                        new ValueCallback<String>() {
                            @Override
                            public void onReceiveValue(String value) {
                                if (activity.isDestroyed() || activity.isFinishing()) {
                                    return;
                                }
                                try {
                                    Object decoded = new JSONTokener(value == null ? "null" : value).nextValue();
                                    JSONObject result = (decoded instanceof String && !"null".equals(decoded))
                                            ? new JSONObject((String) decoded)
                                            : null;
                                    if (result == null || "reading".equals(result.optString("state"))) {
                                        handler.postDelayed(self, 350L);
                                        return;
                                    }
                                    web.evaluateJavascript("delete window[" + JSONObject.quote(key) + "]", null);
                                    if ("ready".equals(result.optString("state"))) {
                                        done.done(result.getJSONObject("data"), "");
                                    } else {
                                        done.done(
                                                null,
                                                result.optString("message", "当前页面未返回有效数据，原有记录保留。"));
                                    }
                                } catch (Exception invalid) {
                                    done.done(null, "当前页面返回的数据无法识别，原有记录保留。");
                                }
                            }
                        });
            }
        };
        handler.postDelayed(poll, 350L);
    }
}
