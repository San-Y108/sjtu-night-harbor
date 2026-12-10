package com.sjtu.wananxiaoji;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.webkit.CookieManager;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.FutureTask;

/**
 * Coordinates encrypted campus sessions, read-only scraping, clean state mirroring,
 * background JobScheduler checks, and WebView patch/status emission.
 */
final class CampusSync {

    static final String ACTION = "com.sjtu.wananxiaoji.CAMPUS_CHANGED";
    static final String KEY_APP_STATE = "app_state_json";
    static final String KEY_RECORDS = "records";
    static final String KEY_NIGHT_THEME = "night_theme";
    private static final String KEY_CAMPUS_MIRROR = "campus_mirror_json";
    private static final int JOB_ID = 16001;

    static final Object MIRROR_LOCK = new Object();
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    private static boolean busy = false;

    interface Done {
        void done(String message);
    }

    private CampusSync() {
    }

    static boolean valid(String id) {
        return !CampusData.canonicalSourceId(id).isEmpty();
    }

    static String label(String id) {
        return CampusData.sourceLabel(id);
    }

    static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences("wanan-campus", Context.MODE_PRIVATE);
    }

    static void saveAppStateMirror(Context c, String rawJson) {
        if (c == null || rawJson == null || rawJson.trim().isEmpty()) {
            return;
        }
        synchronized (MIRROR_LOCK) {
            try {
                JSONObject parsed = new JSONObject(rawJson);
                SharedPreferences statePrefs = ReminderScheduler.data(c);
                SharedPreferences.Editor stateEdit = statePrefs.edit().putString(KEY_APP_STATE, rawJson);
                JSONObject profile = parsed.optJSONObject("profile");
                if (profile != null) {
                    String theme = CampusData.safeStr(profile, "theme");
                    if ("night".equals(theme) || "warm".equals(theme)) {
                        stateEdit.putBoolean(KEY_NIGHT_THEME, "night".equals(theme));
                    }
                }
                stateEdit.apply();

                // If web updated reviewed flags on campusEvents or campusTerm, mirror them back
                JSONArray webEvents = parsed.optJSONArray("campusEvents");
                JSONObject webTerm = parsed.optJSONObject("campusTerm");
                String webCampusUpdated = CampusData.safeStr(parsed, "campusUpdatedAt");
                if (webEvents != null || webTerm != null) {
                    JSONObject existingMirror = readCampusMirrorLocked(c);
                    String mirrorUpdated = CampusData.safeStr(existingMirror, "campusUpdatedAt");
                    boolean acceptWebEvents = webEvents != null
                            && (webEvents.length() > 0
                                    || existingMirror.optJSONArray("campusEvents") == null
                                    || (!webCampusUpdated.isEmpty() && webCampusUpdated.compareTo(mirrorUpdated) >= 0));
                    if (acceptWebEvents) {
                        existingMirror.put("campusEvents", webEvents);
                    }
                    if (webTerm != null) {
                        existingMirror.put(
                                "campusTerm",
                                CampusData.normalizeTerm(webTerm, System.currentTimeMillis()));
                    }
                    if (!webCampusUpdated.isEmpty() && webCampusUpdated.compareTo(mirrorUpdated) >= 0) {
                        existingMirror.put("campusUpdatedAt", webCampusUpdated);
                    }
                    prefs(c).edit().putString(KEY_CAMPUS_MIRROR, existingMirror.toString()).apply();
                }
            } catch (Exception ignored) {
                // Ignore invalid state JSON
            }
        }
    }

    private static JSONObject readCampusMirrorLocked(Context c) {
        try {
            String raw = prefs(c).getString(KEY_CAMPUS_MIRROR, "");
            if (raw != null && !raw.trim().isEmpty()) {
                return new JSONObject(raw);
            }
        } catch (Exception ignored) {
            // Fall through to empty object
        }
        return new JSONObject();
    }

    static JSONObject readStateObject(Context c) {
        synchronized (MIRROR_LOCK) {
            SharedPreferences statePrefs = ReminderScheduler.data(c);
            String raw = statePrefs.getString(KEY_APP_STATE, "");
            if (raw == null || raw.trim().isEmpty()) {
                raw = statePrefs.getString(KEY_RECORDS, "");
            }
            JSONObject root;
            try {
                root = (raw != null && !raw.trim().isEmpty()) ? new JSONObject(raw) : new JSONObject();
            } catch (Exception ignored) {
                root = new JSONObject();
            }

            JSONObject mirror = readCampusMirrorLocked(c);
            String mirrorUpdated = CampusData.safeStr(mirror, "campusUpdatedAt");
            String rootUpdated = CampusData.safeStr(root, "campusUpdatedAt");
            try {
                if (mirror.has("campusCoursePatterns") && !root.has("campusCoursePatterns")) {
                    root.put("campusCoursePatterns", mirror.optJSONArray("campusCoursePatterns"));
                }
                boolean overlayMirror = (!mirrorUpdated.isEmpty() && mirrorUpdated.compareTo(rootUpdated) > 0)
                        || (!root.has("campusEvents") && mirror.has("campusEvents"));
                if (overlayMirror) {
                    if (mirror.has("campusEvents")) {
                        root.put("campusEvents", mirror.optJSONArray("campusEvents"));
                    }
                    if (mirror.has("campusCoursePatterns")) {
                        root.put("campusCoursePatterns", mirror.optJSONArray("campusCoursePatterns"));
                    }
                    if (mirror.has("campusTerm")) {
                        root.put("campusTerm", mirror.optJSONObject("campusTerm"));
                    }
                    if (!mirrorUpdated.isEmpty()) {
                        root.put("campusUpdatedAt", mirrorUpdated);
                    }
                } else if (!root.has("campusTerm") && mirror.has("campusTerm")) {
                    root.put("campusTerm", mirror.optJSONObject("campusTerm"));
                }
            } catch (JSONException ignored) {
                // Keep best-effort state
            }
            return root;
        }
    }

    static String readStateJson(Context c) {
        return readStateObject(c).toString();
    }

    static String campusPatchJson(Context c) {
        try {
            return CampusData.campusPatchJson(readStateObject(c));
        } catch (Exception ignored) {
            return "";
        }
    }

    static JSONObject term(Context c) {
        try {
            JSONObject root = readStateObject(c);
            JSONObject t = root.optJSONObject("campusTerm");
            return CampusData.normalizeTerm(t, System.currentTimeMillis());
        } catch (Exception ignored) {
            return new JSONObject();
        }
    }

    static String statusJson(Context c) {
        try {
            JSONObject root = readStateObject(c);
            JSONObject meta = new JSONObject();
            SharedPreferences p = prefs(c);
            for (String id : CampusData.SOURCES) {
                JSONObject s = readSourceStatus(p, id);
                boolean connected = p.getBoolean("enabled-" + id, false)
                        || s.optBoolean("authenticated", false);
                String statusText = CampusData.safeStr(s, "message");
                long lastSuccessMs = s.optLong("lastSuccess", 0L);
                String lastSyncAt = lastSuccessMs > 0L ? Instant.ofEpochMilli(lastSuccessMs).toString() : "";
                meta.put(id, new JSONObject()
                        .put("connected", connected)
                        .put("statusText", statusText)
                        .put("lastSyncAt", lastSyncAt));
            }
            boolean bg = p.getBoolean("background", false);
            return CampusData.statusJson(root, meta, bg, System.currentTimeMillis()).toString();
        } catch (Exception ignored) {
            return "{\"backgroundSyncEnabled\":false,\"campusUpdatedAt\":\"\",\"term\":{\"termStartDate\":\"\",\"schoolYear\":\"\",\"semester\":\"1\"},\"sources\":[]}";
        }
    }

    static JSONObject rawStatusMap(Context c) {
        JSONObject all = new JSONObject();
        SharedPreferences p = prefs(c);
        for (String source : CampusData.SOURCES) {
            try {
                all.put(source, readSourceStatus(p, source));
            } catch (Exception ignored) {
                // Skip invalid entry
            }
        }
        return all;
    }

    private static JSONObject readSourceStatus(SharedPreferences p, String canonicalId) {
        try {
            String raw = p.getString("status-" + canonicalId, "");
            if (raw != null && !raw.trim().isEmpty()) {
                return new JSONObject(raw);
            }
        } catch (Exception ignored) {
            // Fall through
        }
        return new JSONObject();
    }

    private static void saveSourceStatus(
            Context c,
            String source,
            String state,
            String message,
            int count,
            boolean success) {
        String id = CampusData.canonicalSourceId(source);
        if (id.isEmpty()) {
            return;
        }
        try {
            SharedPreferences p = prefs(c);
            JSONObject s = readSourceStatus(p, id)
                    .put("state", state)
                    .put("message", message)
                    .put("items", count);
            if (success) {
                s.put("lastSuccess", System.currentTimeMillis()).put("authenticated", true);
            } else if ("stopped".equals(state)) {
                s.put("authenticated", false);
            }
            p.edit().putString("status-" + id, s.toString()).apply();
            broadcast(c);
        } catch (Exception ignored) {
            // Ignore storage errors
        }
    }

    static JSONObject capture(String source, String currentUrl) {
        String id = CampusData.canonicalSourceId(source);
        boolean study = currentUrl != null && currentUrl.startsWith("https://j.sjtu.edu.cn/");
        JSONObject out = new JSONObject();
        JSONObject paths = new JSONObject();
        for (String host : CampusHttp.HOSTS) {
            try {
                boolean relevant;
                if (CampusData.SOURCE_CHAOXING.equals(id)) {
                    relevant = host.endsWith(".chaoxing.com");
                } else if (CampusData.SOURCE_VENUE.equals(id)) {
                    relevant = "sports.sjtu.edu.cn".equals(host);
                } else {
                    relevant = host.equals(study ? "j.sjtu.edu.cn" : "i.sjtu.edu.cn");
                }
                if (!relevant) {
                    continue;
                }
                JSONObject scoped = new JSONObject();
                for (String path : CampusCookies.PATHS) {
                    String value = CookieManager.getInstance().getCookie("https://" + host + path);
                    scoped.put(path, value == null ? "" : value);
                }
                paths.put(host, scoped);
                out.put(host, CampusData.safeStr(scoped, "j.sjtu.edu.cn".equals(host) ? "/app/" : "/"));
            } catch (Exception ignored) {
                // Skip unreadable host cookies
            }
        }
        try {
            out.put("_pathCookies", paths);
            if (CampusData.SOURCE_COURSES.equals(id) || CampusData.SOURCE_EXAMS.equals(id)) {
                out.put("_academicRoute", study ? "study" : "legacy");
            }
        } catch (Exception ignored) {
            // Ignore metadata failure
        }
        return out;
    }

    private static void applyBatchToStore(Context c, CampusData.Batch batch, JSONObject term)
            throws JSONException {
        long now = System.currentTimeMillis();
        synchronized (MIRROR_LOCK) {
            JSONObject current = readStateObject(c);
            JSONObject merged = CampusData.merge(current, batch, term, now);
            persistCampusFieldsLocked(c, merged);
        }
    }

    private static void persistCampusFieldsLocked(Context c, JSONObject merged) throws JSONException {
        JSONObject mirror = new JSONObject();
        if (merged.has("campusEvents")) {
            mirror.put("campusEvents", merged.optJSONArray("campusEvents"));
        }
        if (merged.has("campusCoursePatterns")) {
            mirror.put("campusCoursePatterns", merged.optJSONArray("campusCoursePatterns"));
        }
        if (merged.has("campusTerm")) {
            mirror.put("campusTerm", merged.optJSONObject("campusTerm"));
        }
        mirror.put("campusUpdatedAt", CampusData.safeStr(merged, "campusUpdatedAt"));
        if (!prefs(c).edit().putString(KEY_CAMPUS_MIRROR, mirror.toString()).commit()) {
            throw new IllegalStateException("这次未保存成功，原有数据已保留。");
        }

        // Also update app_state_json and records with ONLY the campus fields if they already exist
        SharedPreferences statePrefs = ReminderScheduler.data(c);
        SharedPreferences.Editor editor = statePrefs.edit();
        updateCampusOverlayInKey(statePrefs, editor, KEY_APP_STATE, mirror);
        updateCampusOverlayInKey(statePrefs, editor, KEY_RECORDS, mirror);
        editor.apply();
    }

    private static void updateCampusOverlayInKey(
            SharedPreferences prefs,
            SharedPreferences.Editor editor,
            String key,
            JSONObject mirror) {
        String existing = prefs.getString(key, "");
        if (existing == null || existing.trim().isEmpty()) {
            return;
        }
        try {
            JSONObject obj = new JSONObject(existing);
            if (mirror.has("campusEvents")) {
                obj.put("campusEvents", mirror.optJSONArray("campusEvents"));
            }
            if (mirror.has("campusCoursePatterns")) {
                obj.put("campusCoursePatterns", mirror.optJSONArray("campusCoursePatterns"));
            }
            if (mirror.has("campusTerm")) {
                obj.put("campusTerm", mirror.optJSONObject("campusTerm"));
            }
            String updatedAt = CampusData.safeStr(mirror, "campusUpdatedAt");
            if (!updatedAt.isEmpty()) {
                obj.put("campusUpdatedAt", updatedAt);
                obj.put("updatedAt", updatedAt);
            }
            editor.putString(key, obj.toString());
        } catch (Exception ignored) {
            // Preserve existing state untouched if unparseable
        }
    }

    static String saveTermConfig(Context c, String termJson) {
        long now = System.currentTimeMillis();
        synchronized (MIRROR_LOCK) {
            try {
                JSONObject incoming = (termJson != null && !termJson.trim().isEmpty())
                        ? new JSONObject(termJson)
                        : new JSONObject();
                JSONObject current = readStateObject(c);
                JSONObject existingTerm = current.optJSONObject("campusTerm");
                if (existingTerm != null) {
                    if (!incoming.has("periodTimes") && existingTerm.optJSONObject("periodTimes") != null) {
                        incoming.put("periodTimes", existingTerm.optJSONObject("periodTimes"));
                    }
                    if (!incoming.has("dateOverrides") && existingTerm.optJSONObject("dateOverrides") != null) {
                        incoming.put("dateOverrides", existingTerm.optJSONObject("dateOverrides"));
                    }
                }
                JSONObject normalizedTerm = CampusData.normalizeTerm(incoming, now);
                current.put("campusTerm", normalizedTerm);

                CampusData.Batch batch = new CampusData.Batch(CampusData.SOURCE_COURSES);
                batch.termKey = CampusData.termKey(normalizedTerm);
                batch.term = normalizedTerm;
                JSONArray patterns = current.optJSONArray("campusCoursePatterns");
                if (patterns != null) {
                    for (int i = 0; i < patterns.length(); i++) {
                        JSONObject p = patterns.optJSONObject(i);
                        if (p != null) {
                            batch.patterns.put(new JSONObject(p.toString()));
                        }
                    }
                }
                JSONArray expanded = CampusData.expand(batch.patterns, normalizedTerm);
                if (expanded.length() > 0) {
                    for (int i = 0; i < expanded.length(); i++) {
                        batch.events.put(expanded.getJSONObject(i));
                    }
                } else {
                    for (int i = 0; i < batch.patterns.length(); i++) {
                        batch.events.put(new JSONObject(batch.patterns.getJSONObject(i).toString()));
                    }
                }
                JSONObject merged = CampusData.merge(current, batch, normalizedTerm, now);
                persistCampusFieldsLocked(c, merged);
            } catch (Exception ignored) {
                // Keep existing term if invalid input
            }
        }
        changed(c);
        return statusJson(c);
    }

    static synchronized Future<?> sync(
            Context context,
            final String source,
            final JSONObject captured,
            final Done done) {
        final Context c = context.getApplicationContext();
        if (busy) {
            if (done != null) {
                done.done("已有同步在进行，请稍后查看状态。");
            }
            return null;
        }
        final String canonical = source == null ? null : CampusData.canonicalSourceId(source);
        if (source != null && (canonical == null || canonical.isEmpty())) {
            if (done != null) {
                done.done("未知校园来源。");
            }
            return null;
        }
        busy = true;
        final String[] message = { "本轮检查已完成。" };
        FutureTask<Void> task = new FutureTask<Void>(() -> {
            try {
                if (canonical != null) {
                    message[0] = readSource(c, canonical, captured);
                } else {
                    int ran = 0;
                    for (String s : CampusData.SOURCES) {
                        if (Thread.currentThread().isInterrupted()) {
                            break;
                        }
                        if (prefs(c).getBoolean("enabled-" + s, false)) {
                            ran++;
                            message[0] = readSource(c, s, null);
                        }
                    }
                    if (ran == 0) {
                        message[0] = "尚未连接任何校园来源，请先选择一个来源登录。";
                    }
                }
            } catch (Exception ignored) {
                message[0] = "这次检查未完成，原有记录已保留。";
            }
            return null;
        }) {
            @Override
            protected void done() {
                synchronized (CampusSync.class) {
                    busy = false;
                }
                if (done != null) {
                    done.done(isCancelled() ? "本轮同步已停止。" : message[0]);
                }
            }
        };
        WORKER.execute(task);
        return task;
    }

    private static String readSource(Context c, String sourceId, JSONObject captured) {
        long generation = prefs(c).getLong("generation-" + sourceId, 0L);
        saveSourceStatus(c, sourceId, "reading", "正在核对登录与读取数据...", 0, false);
        prefs(c).edit().putLong("attempt-" + sourceId, System.currentTimeMillis()).apply();
        try {
            SecureStore secure = new SecureStore(c);
            String stored = captured == null ? secure.get("campus-" + sourceId) : captured.toString();
            if (stored.isEmpty()) {
                throw new IllegalStateException("请先打开对应的官方页面登录。");
            }
            JSONObject settings = term(c);
            CampusHttp client = new CampusHttp(
                    new JSONObject(stored),
                    msg -> saveSourceStatus(c, sourceId, "reading", msg, 0, false));
            CampusData.Batch batch = client.read(sourceId, settings);

            synchronized (CampusSync.class) {
                if (Thread.currentThread().isInterrupted()
                        || generation != prefs(c).getLong("generation-" + sourceId, 0L)) {
                    return "已停止这次读取，原有记录已保留。";
                }
                applyBatchToStore(c, batch, settings);
                secure.put("campus-" + sourceId, client.session().toString());
                prefs(c).edit().putBoolean("enabled-" + sourceId, true).apply();
            }

            String note = buildSuccessNote(sourceId, batch, settings);
            synchronized (CampusSync.class) {
                if (generation != prefs(c).getLong("generation-" + sourceId, 0L)) {
                    return "已停止同步，导入记录保留。";
                }
                saveSourceStatus(
                        c,
                        sourceId,
                        batch.partial ? "partial" : "ready",
                        note,
                        batch.count(),
                        true);
            }
            changed(c);
            scheduleJob(c);
            return note;
        } catch (Exception error) {
            String detail = error.getMessage();
            String msg = (detail != null && detail.matches("(?s).*[\\u4e00-\\u9fff].*"))
                    ? detail
                    : "连接暂未完成，请检查网络并在官方页面重新登录。原有数据已保留。";
            if (generation == prefs(c).getLong("generation-" + sourceId, 0L)) {
                saveSourceStatus(c, sourceId, "error", msg, 0, false);
            }
            return msg;
        }
    }

    static String fromPage(
            Context c,
            String source,
            JSONObject payload,
            JSONObject captured,
            JSONObject settings) {
        String sourceId = CampusData.canonicalSourceId(source);
        try {
            JSONObject verified = CampusData.object(payload.toString());
            CampusData.Batch batch;
            if (verified.optBoolean("_study", false)) {
                batch = StudyAtSjtu.parse(sourceId, verified, settings);
            } else if (CampusData.SOURCE_COURSES.equals(sourceId)) {
                batch = CampusData.courses(verified, settings);
            } else {
                batch = CampusData.exams(verified.getJSONArray("items"), settings);
            }
            batch.partial |= verified.optBoolean("partial", false);

            synchronized (CampusSync.class) {
                applyBatchToStore(c, batch, settings);
                new SecureStore(c).put("campus-" + sourceId, captured.toString());
                prefs(c).edit()
                        .putBoolean("enabled-" + sourceId, true)
                        .putLong("attempt-" + sourceId, System.currentTimeMillis())
                        .apply();
                String note = buildSuccessNote(sourceId, batch, settings);
                saveSourceStatus(
                        c,
                        sourceId,
                        batch.partial ? "partial" : "ready",
                        note,
                        batch.count(),
                        true);
                changed(c);
                scheduleJob(c);
                return note;
            }
        } catch (Exception failure) {
            String msg = failure.getMessage();
            String note = (msg != null && msg.matches("(?s).*[\\u4e00-\\u9fff].*"))
                    ? msg
                    : "本次导入没有完成，已有记录保留。";
            saveSourceStatus(c, sourceId, "error", note, 0, false);
            return note;
        }
    }

    static String fromChaoxingPage(Context c, String html, JSONObject captured) {
        try {
            CampusData.Batch batch = ChaoxingData.fromListHtml(html);
            synchronized (CampusSync.class) {
                applyBatchToStore(c, batch, term(c));
                new SecureStore(c).put("campus-" + CampusData.SOURCE_CHAOXING, captured.toString());
                prefs(c).edit()
                        .putBoolean("enabled-" + CampusData.SOURCE_CHAOXING, true)
                        .putLong("attempt-" + CampusData.SOURCE_CHAOXING, System.currentTimeMillis())
                        .apply();
                String note = "读取成功，已导入当前作业列表 " + batch.events.length()
                        + " 项。未显示的旧记录保留；请先核对名称和完整截止时间。";
                saveSourceStatus(c, CampusData.SOURCE_CHAOXING, "partial", note, batch.events.length(), true);
                changed(c);
                scheduleJob(c);
                return note;
            }
        } catch (Exception error) {
            String msg = error.getMessage();
            String note = (msg != null && msg.matches("(?s).*[\\u4e00-\\u9fff].*"))
                    ? msg
                    : "当前作业列表无法识别，原有记录保留。";
            saveSourceStatus(c, CampusData.SOURCE_CHAOXING, "error", note, 0, false);
            return note;
        }
    }

    private static String buildSuccessNote(String sourceId, CampusData.Batch batch, JSONObject settings) {
        String note;
        if (CampusData.SOURCE_COURSES.equals(sourceId)) {
            note = "读取成功，已保留 " + batch.count() + " 条早八记录，仅用于今晚提醒，不放入待办。";
            JSONObject effectiveTerm = batch.term != null ? batch.term : settings;
            if (!effectiveTerm.optBoolean("confirmed", false)) {
                note += "请确认教学第1周周一以补全具体日期。";
            }
        } else {
            note = "读取成功，返回 " + batch.count() + " 项。";
            if (batch.count() == 0) {
                note += "已有记录暂保留。";
            }
            if (CampusData.SOURCE_VENUE.equals(sourceId)) {
                note += "已过滤取消与历史订单，请核对预约名称和起止时间。";
            } else if (CampusData.SOURCE_EXAMS.equals(sourceId)) {
                note += "请核对考试名称和起止时间，核对后将提前一周 09:00 提醒。";
            } else if (CampusData.SOURCE_CHAOXING.equals(sourceId)) {
                note += "请核对作业名称和完整截止时间。";
            }
        }
        if (!batch.warnings.isEmpty()) {
            int limit = Math.min(3, batch.warnings.size());
            note += " " + String.join("；", batch.warnings.subList(0, limit));
        }
        return note;
    }

    static synchronized String stop(Context c, String source) {
        String id = CampusData.canonicalSourceId(source);
        if (!id.isEmpty()) {
            SharedPreferences p = prefs(c);
            p.edit()
                    .putLong("generation-" + id, p.getLong("generation-" + id, 0L) + 1L)
                    .putBoolean("enabled-" + id, false)
                    .apply();
            new SecureStore(c).remove("campus-" + id);
            saveSourceStatus(c, id, "stopped", "已停止自动同步，已导入记录保留。", 0, false);
        }
        return statusJson(c);
    }

    static String setBackgroundSync(Context c, boolean enabled) {
        prefs(c).edit().putBoolean("background", enabled).apply();
        scheduleJob(c);
        broadcast(c);
        return statusJson(c);
    }

    static void auto(Context c) {
        long now = System.currentTimeMillis();
        boolean due = false;
        SharedPreferences p = prefs(c);
        for (String s : CampusData.SOURCES) {
            if (p.getBoolean("enabled-" + s, false)
                    && now - p.getLong("attempt-" + s, 0L) > 15L * 60_000L) {
                due = true;
            }
        }
        if (due) {
            sync(c, null, null, null);
        }
        scheduleJob(c);
    }

    static void changed(Context c) {
        ReminderScheduler.reschedule(c);
        AgendaWidget.updateAll(c);
        broadcast(c);
    }

    private static void broadcast(Context c) {
        c.getApplicationContext().sendBroadcast(
                new Intent(ACTION).setPackage(c.getPackageName()));
    }

    static void scheduleJob(Context c) {
        JobScheduler jobs = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (jobs == null) {
            return;
        }
        if (!prefs(c).getBoolean("background", false)) {
            jobs.cancel(JOB_ID);
            return;
        }
        if (jobs.getPendingJob(JOB_ID) != null) {
            return;
        }
        jobs.schedule(new JobInfo.Builder(JOB_ID, new ComponentName(c, CampusSyncJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .setRequiresBatteryNotLow(true)
                .setPeriodic(60L * 60_000L, 15L * 60_000L)
                .build());
    }
}
